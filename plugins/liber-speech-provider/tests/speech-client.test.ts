import { afterEach, describe, expect, it, vi } from "vitest";
import { LiberSpeechClient } from "../src/client/speech-client.js";
import { parseLiberSpeechConfig } from "../src/config/schema.js";
import { isLiberSpeechError, redactSensitive } from "../src/client/errors.js";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function binaryResponse(buf: Buffer, contentType = "audio/ogg"): Response {
  return new Response(buf, {
    status: 200,
    headers: { "content-type": contentType },
  });
}

afterEach(() => {
  LiberSpeechClient.clearVersionCache();
  vi.restoreAllMocks();
});

describe("speech-client", () => {
  it("auto 探测 v2 / 回退 v1", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (String(url).includes("/api/v2/help")) return jsonResponse({ ok: true });
      return jsonResponse({ error: "no" }, 404);
    }) as unknown as typeof fetch;

    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "http://127.0.0.1:5555",
        apiKey: "secret-key-value",
        apiVersion: "auto",
        allowPrivateNetwork: true,
      }),
      { fetchImpl },
    );
    expect(await client.resolveApiVersion()).toBe("v2");

    LiberSpeechClient.clearVersionCache();
    const fetchV1 = vi.fn(async () => jsonResponse({ detail: "no" }, 404)) as unknown as typeof fetch;
    const client2 = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "http://127.0.0.1:5555",
        apiVersion: "auto",
        allowPrivateNetwork: true,
      }),
      { fetchImpl: fetchV1 },
    );
    expect(await client2.resolveApiVersion()).toBe("v1");
  });

  it("v1 ASR multipart 成功", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (String(url).includes("/asr/transcribe")) {
        return jsonResponse({ text: " 你好世界 ", model: "large-v3" });
      }
      return jsonResponse({}, 404);
    }) as unknown as typeof fetch;

    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "http://127.0.0.1:5555",
        apiVersion: "v1",
        allowPrivateNetwork: true,
      }),
      { fetchImpl },
    );
    const result = await client.transcribeAudio({
      buffer: Buffer.from("RIFF"),
      fileName: "dictation.wav",
      mode: "v1-single-rtt",
    });
    expect(result.text).toBe("你好世界");
    expect(result.model).toBe("large-v3");
  });

  it("v2 ASR 上传+转写+清理 file_id", async () => {
    const calls: string[] = [];
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      const u = String(url);
      const method = (init?.method ?? "GET").toUpperCase();
      calls.push(`${method} ${u}`);
      if (u.endsWith("/api/v2/files") && method === "POST") {
        return jsonResponse({ file_id: "f_abc", expires_at: "2099-01-01T00:00:00Z" });
      }
      if (u.includes("/api/v2/asr/transcribe")) {
        return jsonResponse({ text: "转写结果", model: "large-v3-turbo" });
      }
      if (u.includes("/api/v2/files/f_abc") && method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return jsonResponse({}, 404);
    }) as unknown as typeof fetch;

    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "http://127.0.0.1:5555",
        apiVersion: "v2",
        allowPrivateNetwork: true,
      }),
      { fetchImpl },
    );
    const result = await client.transcribeAudio({
      buffer: Buffer.alloc(100),
      fileName: "clip.ogg",
      mode: "v2",
    });
    expect(result.text).toBe("转写结果");
    expect(calls.some((c) => c.startsWith("POST") && c.includes("/files"))).toBe(true);
    expect(calls.some((c) => c.includes("/asr/transcribe"))).toBe(true);
    // 异步 DELETE：稍等
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.some((c) => c.startsWith("DELETE"))).toBe(true);
  });

  it("v2 TTS + 同源下载", async () => {
    const ogg = Buffer.from([0x4f, 0x67, 0x67, 0x53, 0x00, 0x01]);
    const fetchImpl = vi.fn(async (url: string) => {
      const u = String(url);
      if (u.includes("/api/v2/help")) return jsonResponse({ ok: 1 });
      if (u.includes("/tts/synthesize")) {
        return jsonResponse({ audio_url: "/api/v1/results/tts-1.ogg" });
      }
      if (u.includes("/api/v1/results/tts-1.ogg")) return binaryResponse(ogg);
      return jsonResponse({}, 404);
    }) as unknown as typeof fetch;

    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "http://127.0.0.1:5555",
        apiKey: "k",
        apiVersion: "v2",
        allowPrivateNetwork: true,
      }),
      { fetchImpl },
    );
    const result = await client.synthesize({
      text: "你好",
      format: "ogg_opus",
    });
    expect(result.audioBuffer.subarray(0, 4).toString("ascii")).toBe("OggS");
  });

  it("4xx 不重试；错误消息脱敏无 apiKey", async () => {
    let hits = 0;
    const fetchImpl = vi.fn(async () => {
      hits += 1;
      return jsonResponse({ detail: "bad apiKey=super-secret-token-xyz" }, 401);
    }) as unknown as typeof fetch;

    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "http://127.0.0.1:5555",
        apiKey: "super-secret-token-xyz",
        apiVersion: "v1",
        allowPrivateNetwork: true,
      }),
      { fetchImpl },
    );
    try {
      await client.transcribeAudio({
        buffer: Buffer.alloc(10),
        fileName: "a.wav",
        mode: "v1-single-rtt",
      });
      expect.fail("should throw");
    } catch (err) {
      expect(isLiberSpeechError(err)).toBe(true);
      expect(hits).toBe(1);
      expect(String((err as Error).message)).not.toContain("super-secret-token-xyz");
    }
    expect(redactSensitive("Authorization: Bearer abcdefghijklmnop")).toContain(
      "[REDACTED_SECRET]",
    );
  });

  it("M-3: /api/v2/help 401 视为 v2，不误降 v1", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (String(url).includes("/api/v2/help")) return jsonResponse({ detail: "no" }, 401);
      return jsonResponse({}, 404);
    }) as unknown as typeof fetch;
    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "http://127.0.0.1:5555",
        apiKey: "k",
        apiVersion: "auto",
        allowPrivateNetwork: true,
      }),
      { fetchImpl },
    );
    expect(await client.resolveApiVersion()).toBe("v2");
  });

  it("M-3: 503 不污染后续探测缓存", async () => {
    let helpHits = 0;
    const fetchImpl = vi.fn(async (url: string) => {
      if (String(url).includes("/api/v2/help")) {
        helpHits += 1;
        if (helpHits === 1) return jsonResponse({ detail: "busy" }, 503);
        return jsonResponse({ ok: true }, 200);
      }
      return jsonResponse({}, 404);
    }) as unknown as typeof fetch;
    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "http://127.0.0.1:5555",
        apiKey: "k",
        apiVersion: "auto",
        allowPrivateNetwork: true,
      }),
      { fetchImpl },
    );
    expect(await client.resolveApiVersion()).toBe("v1"); // 本次回退
    expect(await client.resolveApiVersion()).toBe("v2"); // 未锁死，再次探测成功
    expect(helpHits).toBe(2);
  });

  it("M-2: 带 Authorization 的跨源 302 被拒绝且不请求外站", async () => {
    const requested: string[] = [];
    const fetchImpl = vi.fn(async (url: string) => {
      requested.push(String(url));
      if (String(url).includes("/api/v1/results/")) {
        return new Response(null, {
          status: 302,
          headers: { location: "https://evil.example/steal.ogg" },
        });
      }
      return jsonResponse({}, 404);
    }) as unknown as typeof fetch;

    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "http://127.0.0.1:5555",
        apiKey: "leak-me-please-12345",
        apiVersion: "v1",
        allowPrivateNetwork: true,
      }),
      { fetchImpl },
    );
    await expect(
      client.downloadAudio("/api/v1/results/t.ogg", 5000),
    ).rejects.toThrow(/跨源 redirect/);
    expect(requested.some((u) => u.includes("evil.example"))).toBe(false);
  });

  it("M-6: 裸回显 apiKey（无键名前缀）仍被精确脱敏", async () => {
    const rawKey = "naked-secret-key-abcdef";
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ detail: `rejected ${rawKey}` }, 401),
    ) as unknown as typeof fetch;
    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "http://127.0.0.1:5555",
        apiKey: rawKey,
        apiVersion: "v1",
        allowPrivateNetwork: true,
      }),
      { fetchImpl },
    );
    try {
      await client.transcribeAudio({
        buffer: Buffer.alloc(8),
        fileName: "a.wav",
        mode: "v1-single-rtt",
      });
      expect.fail("should throw");
    } catch (err) {
      const msg = String((err as Error).message);
      expect(msg).not.toContain(rawKey);
      expect(msg).toContain("[REDACTED_SECRET]");
    }
    expect(redactSensitive(`rejected ${rawKey}`, [rawKey])).not.toContain(rawKey);
  });

  it("allowPrivateNetwork=false 时域名解析到私网被拒绝且不发请求", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ ok: true }));
    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "https://ssrf.example",
        apiVersion: "v1",
        allowPrivateNetwork: false,
      }),
      {
        fetchImpl: fetchImpl as unknown as typeof fetch,
        lookupHost: async () => ["10.0.0.1"],
      },
    );
    await expect(client.health()).rejects.toThrow(/解析到私网/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("redirect 到解析为私网的域名被拒绝，不跟随下一跳", async () => {
    const requested: string[] = [];
    const fetchImpl = vi.fn(async (url: string) => {
      requested.push(String(url));
      return new Response(null, {
        status: 302,
        headers: { location: "https://internal.example/secret" },
      });
    });
    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "https://api.example",
        apiVersion: "v1",
        allowPrivateNetwork: false,
      }),
      {
        fetchImpl: fetchImpl as unknown as typeof fetch,
        lookupHost: async (hostname: string) => {
          if (hostname === "api.example") return ["8.8.8.8"];
          if (hostname === "internal.example") return ["192.168.1.10"];
          return ["8.8.8.8"];
        },
      },
    );
    await expect(client.health()).rejects.toThrow(/解析到私网/);
    expect(requested).toEqual(["https://api.example/api/v1/health"]);
  });

  it("响应体边读边计，超限立即中止", async () => {
    const oversized = Buffer.alloc(50 * 1024 * 1024 + 64, 1);
    const fetchImpl = vi.fn(async () => {
      return new Response(oversized, {
        status: 200,
        headers: { "content-type": "application/octet-stream" },
      });
    });
    const client = new LiberSpeechClient(
      parseLiberSpeechConfig({
        baseUrl: "http://127.0.0.1:5555",
        apiVersion: "v1",
        allowPrivateNetwork: true,
      }),
      { fetchImpl: fetchImpl as unknown as typeof fetch },
    );
    await expect(
      client.downloadAudio("/api/v1/results/huge.ogg", 5000),
    ).rejects.toThrow(/超过上限/);
  });
});
