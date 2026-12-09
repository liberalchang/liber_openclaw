import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildRealtimeTranscriptionProvider,
  LiberRealtimeTranscriptionSession,
} from "../src/providers/realtime-transcription.js";
import { LiberSpeechClient } from "../src/client/speech-client.js";
import { encodePcm16SampleToUlaw } from "../src/audio/ulaw-to-wav.js";
import { MIN_DICTATION_BYTES } from "../src/config/defaults.js";

afterEach(() => {
  LiberSpeechClient.clearVersionCache();
  vi.restoreAllMocks();
});

function toneUlaw(seconds: number): Buffer {
  const n = Math.floor(8000 * seconds);
  const out = Buffer.alloc(n);
  for (let i = 0; i < n; i++) {
    const sample = Math.sin((2 * Math.PI * 440 * i) / 8000) * 10000;
    out[i] = encodePcm16SampleToUlaw(sample);
  }
  return out;
}

describe("realtime-transcription", () => {
  it.each([true, false])("agrees on configuration when allowPrivateNetwork is %s", async (allowPrivateNetwork) => {
    const provider = buildRealtimeTranscriptionProvider();
    const context = {
      providerConfig: { baseUrl: "http://127.0.0.1:5555", allowPrivateNetwork },
    };
    expect(provider.isConfigured(context)).toBe(allowPrivateNetwork);
    expect(await provider.isConfiguredAsync?.(context)).toBe(allowPrivateNetwork);
  });

  it("connect → sendAudio → close：仅一次 onTranscript，不发 onPartial", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (String(url).includes("/asr/transcribe")) {
        return new Response(JSON.stringify({ text: "最终听写" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchImpl);

    const events: string[] = [];
    const session = new LiberRealtimeTranscriptionSession({
      providerConfig: {
        baseUrl: "http://127.0.0.1:5555",
        apiVersion: "v1",
        allowPrivateNetwork: true,
        realtimeApiMode: "v1-single-rtt",
      },
      onPartial: () => events.push("partial"),
      onTranscript: (t) => events.push(`transcript:${t}`),
      onClose: () => events.push("close"),
    });

    await session.connect();
    session.sendAudio(toneUlaw(0.5));
    session.sendAudio(toneUlaw(0.5));
    session.close();
    await session.waitClosed();

    expect(events.filter((e) => e.startsWith("transcript:"))).toEqual([
      "transcript:最终听写",
    ]);
    expect(events.includes("partial")).toBe(false);
    expect(events.at(-1)).toBe("close");
  });

  it("空音频/超短音频不打后端", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 500 }));
    vi.stubGlobal("fetch", fetchImpl);

    const events: string[] = [];
    const session = new LiberRealtimeTranscriptionSession({
      providerConfig: {
        baseUrl: "http://127.0.0.1:5555",
        allowPrivateNetwork: true,
      },
      onTranscript: () => events.push("transcript"),
      onClose: () => events.push("close"),
    });
    await session.connect();
    session.sendAudio(Buffer.alloc(MIN_DICTATION_BYTES - 1, 0xff));
    session.close();
    await session.waitClosed();
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(events).toEqual(["close"]);
  });

  it("超长录音触发上限截断", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ text: "ok" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchImpl);

    const session = new LiberRealtimeTranscriptionSession({
      providerConfig: {
        baseUrl: "http://127.0.0.1:5555",
        allowPrivateNetwork: true,
        maxDictationSeconds: 5,
        realtimeApiMode: "v1-single-rtt",
        apiVersion: "v1",
      },
      onTranscript: () => {},
      onClose: () => {},
    });
    await session.connect();
    // 5s * 8000 = 40000；多送一些应截断
    session.sendAudio(Buffer.alloc(50000, 0x01));
    session.close();
    await session.waitClosed();
    expect(fetchImpl).toHaveBeenCalled();
  });

  it("close 幂等且先 transcript 再 close", async () => {
    const fetchImpl = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 30));
      return new Response(JSON.stringify({ text: "顺序" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchImpl);

    const events: string[] = [];
    const session = new LiberRealtimeTranscriptionSession({
      providerConfig: {
        baseUrl: "http://127.0.0.1:5555",
        allowPrivateNetwork: true,
        apiVersion: "v1",
        realtimeApiMode: "v1-single-rtt",
      },
      onTranscript: () => events.push("transcript"),
      onClose: () => events.push("close"),
    });
    await session.connect();
    session.sendAudio(toneUlaw(0.3));
    session.close();
    session.close(); // 幂等
    await session.waitClosed();
    expect(events).toEqual(["transcript", "close"]);
  });
});
