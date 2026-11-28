import { describe, expect, it } from "vitest";
import {
  isLiberSpeechConfigured,
  parseLiberSpeechConfig,
  resolveLiberSpeechConfig,
} from "../src/config/schema.js";

describe("schema / resolveLiberSpeechConfig (M-4/M-5)", () => {
  it("providerConfig 覆盖 talk/tts overlay，互不串扰", () => {
    const cfg = {
      plugins: {
        entries: {
          "liber-speech": {
            config: {
              baseUrl: "http://10.10.12.140:5555",
              allowPrivateNetwork: true,
              ttsModel: "multilingual_v3",
              asrLanguage: "zh",
            },
          },
        },
      },
      messages: {
        tts: {
          providers: {
            "liber-speech": { model: "from-tts-overlay", language: "ja" },
          },
        },
      },
      talk: {
        providers: {
          "liber-speech": { model: "from-talk-overlay", language: "fr" },
        },
        realtime: {
          provider: "liber-speech",
          providers: {
            "liber-speech": {
              language: "en",
              inputTranscriptionModel: "large-v3-turbo",
            },
          },
        },
      },
    };

    const tts = resolveLiberSpeechConfig({
      cfg,
      providerConfig: { ttsModel: "caller-tts-model" },
      overlay: "tts",
    });
    expect(tts.ttsModel).toBe("caller-tts-model");
    // tts overlay 的 language 可影响 ttsLanguage，但不被 talk overlay 覆盖
    expect(tts.ttsLanguage).toBe("ja");

    // talk overlay 不得盖过显式 providerConfig（ttsLanguage 走 language 回退）
    const ttsVsTalk = resolveLiberSpeechConfig({
      cfg,
      providerConfig: { language: "de" },
      overlay: "tts",
    });
    expect(ttsVsTalk.ttsLanguage).toBe("de");
    // entry 已有 asrLanguage=zh 时保持基线；language 回退见下方 realtime 用例
    expect(ttsVsTalk.asrLanguage).toBe("zh");

    const realtime = resolveLiberSpeechConfig({
      cfg,
      providerConfig: { language: "en", inputTranscriptionModel: "large-v3-turbo" },
      overlay: "realtime",
    });
    expect(realtime.asrLanguage).toBe("en");
    expect(realtime.realtimeAsrModel).toBe("large-v3-turbo");
  });

  it("asrLanguage / realtimeAsrModel 识别 language 与 inputTranscriptionModel", () => {
    const parsed = parseLiberSpeechConfig({
      baseUrl: "http://10.10.12.140:5555",
      language: "en",
      inputTranscriptionModel: "large-v3-turbo",
    });
    expect(parsed.asrLanguage).toBe("en");
    expect(parsed.realtimeAsrModel).toBe("large-v3-turbo");
  });

  it("isConfigured：私网策略与非 http 协议返回 false (M-5)", () => {
    expect(
      isLiberSpeechConfigured({
        providerConfig: {
          baseUrl: "http://10.10.12.140:5555",
          allowPrivateNetwork: false,
        },
      }),
    ).toBe(false);

    expect(
      isLiberSpeechConfigured({
        providerConfig: {
          baseUrl: "file:///tmp/x",
          allowPrivateNetwork: true,
        },
      }),
    ).toBe(false);

    expect(
      isLiberSpeechConfigured({
        providerConfig: {
          baseUrl: "http://10.10.12.140:5555",
          allowPrivateNetwork: true,
        },
      }),
    ).toBe(true);
  });
});
