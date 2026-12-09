import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildSpeechProvider,
  resolveSynthesisFormat,
  resolveTalkConfig,
  synthesizeSpeech,
} from "../src/providers/speech-tts.js";
import { LiberSpeechClient } from "../src/client/speech-client.js";
import { redactSensitive } from "../src/client/errors.js";
import type { SpeechSynthesisRequest } from "../src/types.js";

afterEach(() => {
  LiberSpeechClient.clearVersionCache();
  vi.restoreAllMocks();
});

function baseReq(
  overrides: Partial<SpeechSynthesisRequest> = {},
): SpeechSynthesisRequest {
  return {
    text: "你好，这是语音条测试",
    cfg: {
      plugins: {
        entries: {
          "liber-speech": {
            config: {
              baseUrl: "http://127.0.0.1:5555",
              apiVersion: "v1",
              allowPrivateNetwork: true,
              defaultTtsFormat: "ogg_opus",
            },
          },
        },
      },
    },
    providerConfig: {},
    target: "voice-note",
    timeoutMs: 60_000,
    ...overrides,
  };
}

describe("speech-tts", () => {
  it.each([true, false])("agrees on configuration when allowPrivateNetwork is %s", async (allowPrivateNetwork) => {
    const provider = buildSpeechProvider();
    const context = {
      providerConfig: { baseUrl: "http://127.0.0.1:5555", allowPrivateNetwork },
      timeoutMs: 60_000,
    };
    expect(provider.isConfigured(context)).toBe(allowPrivateNetwork);
    expect(await provider.isConfiguredAsync?.(context)).toBe(allowPrivateNetwork);
  });

  it("语音条：.ogg + voiceCompatible true；宿主 outputFormat=opus", () => {
    const fmt = resolveSynthesisFormat(baseReq({ target: "voice-note" }));
    expect(fmt.fileExtension).toBe(".ogg");
    expect(fmt.voiceCompatible).toBe(true);
    expect(fmt.outputFormat).toBe("opus");
    expect(fmt.backendFormat).toBe("ogg_opus");
  });

  it("WAV 请求：.wav + voiceCompatible false", () => {
    const fmt = resolveSynthesisFormat(
      baseReq({
        target: "audio-file",
        providerOverrides: { format: "wav" },
        cfg: {
          plugins: {
            entries: {
              "liber-speech": {
                config: {
                  baseUrl: "http://127.0.0.1:5555",
                  allowPrivateNetwork: true,
                  defaultTtsFormat: "wav",
                },
              },
            },
          },
        },
      }),
    );
    expect(fmt.fileExtension).toBe(".wav");
    expect(fmt.voiceCompatible).toBe(false);
    expect(fmt.outputFormat).toBe("wav");
  });

  it("合成返回 OggS 头；克隆缺失降级继续", async () => {
    const ogg = Buffer.from([0x4f, 0x67, 0x67, 0x53, 0x00, 0x02, 0x03]);
    const fetchImpl = vi.fn(async (url: string) => {
      const u = String(url);
      if (u.includes("/tts/synthesize")) {
        return new Response(JSON.stringify({ audio_url: "/api/v1/results/t.ogg" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (u.includes("/results/t.ogg")) {
        return new Response(ogg, {
          status: 200,
          headers: { "content-type": "audio/ogg" },
        });
      }
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchImpl);

    const result = await synthesizeSpeech(
      baseReq({
        cfg: {
          plugins: {
            entries: {
              "liber-speech": {
                config: {
                  baseUrl: "http://127.0.0.1:5555",
                  apiVersion: "v1",
                  allowPrivateNetwork: true,
                  promptFilePath: "C:/does/not/exist/clone.wav",
                },
              },
            },
          },
        },
      }),
    );
    expect(result.voiceCompatible).toBe(true);
    expect(result.fileExtension).toBe(".ogg");
    expect(result.audioBuffer.subarray(0, 4).toString("ascii")).toBe("OggS");
  });

  it("resolveTalkConfig 深度合并", () => {
    const merged = resolveTalkConfig({
      cfg: {},
      baseTtsConfig: { baseUrl: "http://127.0.0.1:5555", model: "multilingual_v3" },
      talkProviderConfig: { language: "zh", model: "turbo" },
      timeoutMs: 1000,
    });
    expect(merged.baseUrl).toBe("http://127.0.0.1:5555");
    expect(merged.model).toBe("turbo");
    expect(merged.language).toBe("zh");
  });

  it("失败报错不泄密", () => {
    const msg = redactSensitive(
      "Authorization: Bearer my-secret-key-12345678 api_key=my-secret-key-12345678",
    );
    expect(msg).not.toContain("my-secret-key-12345678");
  });
});
