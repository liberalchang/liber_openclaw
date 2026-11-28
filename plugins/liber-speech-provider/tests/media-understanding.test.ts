import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildMediaUnderstandingProvider,
  transcribeAudio,
  transcribeAudioWithContext,
} from "../src/providers/media-understanding.js";
import { LiberSpeechClient } from "../src/client/speech-client.js";
import { normalizeAudioFileName } from "../src/audio/filename.js";

afterEach(() => {
  LiberSpeechClient.clearVersionCache();
  vi.restoreAllMocks();
});

describe("media-understanding", () => {
  it("仅声明 audio 能力", () => {
    const p = buildMediaUnderstandingProvider();
    expect(p.capabilities).toEqual(["audio"]);
  });

  it("文件名 MIME / .oga 归一化", () => {
    expect(normalizeAudioFileName("voice.oga")).toBe("voice.ogg");
    expect(normalizeAudioFileName("clip", "audio/ogg")).toBe("clip.ogg");
    expect(normalizeAudioFileName("a", "audio/mpeg")).toBe("a.mp3");
    expect(normalizeAudioFileName("b", "audio/mp4")).toBe("b.m4a");
  });

  it("transcribeAudioWithContext 与 transcribeAudio 返回中文转写", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (String(url).includes("/asr/transcribe") || String(url).includes("/api/v2/files")) {
        if (String(url).includes("/files") && !String(url).includes("transcribe")) {
          return new Response(JSON.stringify({ file_id: "f1" }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ text: "这是中文转写", model: "large-v3" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (String(url).includes("/api/v2/help")) {
        return new Response("{}", { status: 404 });
      }
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;

    const req = {
      buffer: Buffer.alloc(2048, 1),
      fileName: "msg.oga",
      mime: "audio/ogg",
      apiKey: "",
      timeoutMs: 30_000,
      cfg: {
        plugins: {
          entries: {
            "liber-speech": {
              config: {
                baseUrl: "http://10.10.12.140:5555",
                apiVersion: "v1",
                allowPrivateNetwork: true,
              },
            },
          },
        },
      },
      fetchFn: fetchImpl,
    };

    const direct = await transcribeAudio(req);
    expect(direct.text).toBe("这是中文转写");

    const ctx = await transcribeAudioWithContext(req);
    expect(ctx.ok).toBe(true);
    if (ctx.ok) expect(ctx.value.text).toBe("这是中文转写");
  });

  it("空 buffer 抛可读错误", async () => {
    await expect(
      transcribeAudio({
        buffer: Buffer.alloc(0),
        fileName: "x.wav",
        apiKey: "",
        timeoutMs: 1000,
      }),
    ).rejects.toThrow(/空/);
  });
});
