import { expect, it, vi } from "vitest";
import liberSpeechPlugin from "../index.js";
import type { PluginApi } from "../src/types.js";

it("registers speech, realtime transcription and audio providers with their configuration hooks", async () => {
  const api = {
    registerSpeechProvider: vi.fn<PluginApi["registerSpeechProvider"]>(),
    registerRealtimeTranscriptionProvider: vi.fn<PluginApi["registerRealtimeTranscriptionProvider"]>(),
    registerMediaUnderstandingProvider: vi.fn<PluginApi["registerMediaUnderstandingProvider"]>(),
  };
  liberSpeechPlugin.register(api);
  expect(api.registerSpeechProvider).toHaveBeenCalledTimes(1);
  expect(api.registerRealtimeTranscriptionProvider).toHaveBeenCalledTimes(1);
  expect(api.registerMediaUnderstandingProvider).toHaveBeenCalledTimes(1);

  const [speech] = api.registerSpeechProvider.mock.calls[0]!;
  const [realtime] = api.registerRealtimeTranscriptionProvider.mock.calls[0]!;
  const [media] = api.registerMediaUnderstandingProvider.mock.calls[0]!;
  for (const provider of [speech, realtime]) {
    expect(provider.id).toBe("liber-speech");
    expect(typeof provider.isConfigured).toBe("function");
    expect(typeof provider.isConfiguredAsync).toBe("function");
  }
  expect(media.id).toBe("liber-speech");
  expect(media.capabilities).toEqual(["audio"]);
  expect(typeof media.isAudioConfigured).toBe("function");
  expect("isConfigured" in media).toBe(false);

  for (const allowPrivateNetwork of [true, false]) {
    const config = { baseUrl: "http://127.0.0.1:5555", allowPrivateNetwork };
    const cfg = { plugins: { entries: { "liber-speech": { enabled: true, config } } } };
    const context = { cfg, providerConfig: {}, timeoutMs: 60_000 };
    for (const provider of [speech, realtime]) {
      expect(provider.isConfigured(context)).toBe(allowPrivateNetwork);
      await expect(provider.isConfiguredAsync?.(context)).resolves.toBe(allowPrivateNetwork);
    }
    expect(await media.isAudioConfigured?.({ cfg })).toBe(allowPrivateNetwork);
  }
});
