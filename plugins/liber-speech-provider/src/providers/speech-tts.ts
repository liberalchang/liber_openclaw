import {
  DEFAULT_TTS_MODEL,
  HOST_OPUS_OUTPUT_FORMAT,
  HOST_WAV_OUTPUT_FORMAT,
  PROVIDER_ID,
  PROVIDER_LABEL,
} from "../config/defaults.js";
import { isLiberSpeechConfigured, resolveLiberSpeechConfig } from "../config/schema.js";
import { LiberSpeechClient } from "../client/speech-client.js";
import { createLiberError } from "../client/errors.js";
import type {
  LiberTtsFormat,
  SpeechListVoicesRequest,
  SpeechProviderPlugin,
  SpeechProviderResolveTalkConfigContext,
  SpeechSynthesisRequest,
  SpeechSynthesisResult,
  SpeechVoiceOption,
} from "../types.js";

const VOICE_NOTE_CHANNELS = new Set([
  "telegram",
  "feishu",
  "lark",
  "whatsapp",
  "matrix",
]);

function readChannelHint(providerConfig: Record<string, unknown>): string {
  const raw =
    providerConfig.channel ??
    providerConfig.channelId ??
    providerConfig.surface ??
    "";
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

/** 决定后端 format 与宿主返回元数据 */
export function resolveSynthesisFormat(req: SpeechSynthesisRequest): {
  backendFormat: LiberTtsFormat;
  outputFormat: string;
  fileExtension: string;
  voiceCompatible: boolean;
} {
  const config = resolveLiberSpeechConfig({
    cfg: req.cfg,
    providerConfig: req.providerConfig,
    overlay: "tts",
  });
  const overrideFormat = req.providerOverrides?.outputFormat ?? req.providerOverrides?.format;
  const override =
    typeof overrideFormat === "string" ? overrideFormat.trim().toLowerCase() : "";

  const channel = readChannelHint(req.providerConfig);
  const wantsVoiceNote =
    req.target === "voice-note" ||
    VOICE_NOTE_CHANNELS.has(channel) ||
    override === "opus" ||
    override === "ogg" ||
    override === "ogg_opus" ||
    (req.target !== "audio-file" && config.defaultTtsFormat === "ogg_opus");

  const explicitWav =
    override === "wav" ||
    req.target === "audio-file" && config.defaultTtsFormat === "wav";

  if (explicitWav && req.target !== "voice-note" && !VOICE_NOTE_CHANNELS.has(channel)) {
    return {
      backendFormat: "wav",
      outputFormat: HOST_WAV_OUTPUT_FORMAT,
      fileExtension: ".wav",
      voiceCompatible: false,
    };
  }

  if (wantsVoiceNote || config.defaultTtsFormat === "ogg_opus") {
    return {
      backendFormat: "ogg_opus",
      // Day-0：宿主枚举用 "opus"；Liber 后端产物为 .ogg
      outputFormat: HOST_OPUS_OUTPUT_FORMAT,
      fileExtension: ".ogg",
      voiceCompatible: true,
    };
  }

  return {
    backendFormat: "wav",
    outputFormat: HOST_WAV_OUTPUT_FORMAT,
    fileExtension: ".wav",
    voiceCompatible: false,
  };
}

export async function synthesizeSpeech(
  req: SpeechSynthesisRequest,
): Promise<SpeechSynthesisResult> {
  const text = req.text?.trim() ?? "";
  if (!text) {
    throw createLiberError("VALIDATION_FAILED", "合成文本为空");
  }

  const config = resolveLiberSpeechConfig({
    cfg: req.cfg,
    providerConfig: req.providerConfig,
    overlay: "tts",
  });
  const format = resolveSynthesisFormat(req);
  const client = new LiberSpeechClient(config);

  const modelOverride =
    (typeof req.providerOverrides?.model === "string" && req.providerOverrides.model) ||
    (typeof req.providerOverrides?.voice === "string" && req.providerOverrides.voice) ||
    undefined;

  let promptFileId: string | undefined;
  if (config.promptFilePath) {
    promptFileId = await client.resolvePromptFileId(
      config.promptFilePath,
      req.timeoutMs,
    );
    // 缺失时降级无克隆，不阻断
  }

  const result = await client.synthesize({
    text,
    format: format.backendFormat,
    model: modelOverride || config.ttsModel,
    language: config.ttsLanguage,
    timeoutMs: req.timeoutMs || config.ttsTimeoutMs,
    promptFileId,
    speed: config.ttsSpeed,
    exaggeration: config.ttsExaggeration,
    cfgWeight: config.ttsCfgWeight,
    normalizeLoudness: config.normalizeLoudness,
    targetLufs: config.targetLufs,
  });

  return {
    audioBuffer: result.audioBuffer,
    outputFormat: format.outputFormat,
    fileExtension: format.fileExtension,
    voiceCompatible: format.voiceCompatible,
  };
}

export function resolveTalkConfig(
  ctx: SpeechProviderResolveTalkConfigContext,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...ctx.baseTtsConfig };
  for (const [k, v] of Object.entries(ctx.talkProviderConfig ?? {})) {
    if (v !== undefined) merged[k] = v;
  }
  return merged;
}

export async function listVoices(
  req: SpeechListVoicesRequest,
): Promise<SpeechVoiceOption[]> {
  const config = resolveLiberSpeechConfig({
    cfg: req.cfg,
    providerConfig: {
      ...(req.providerConfig ?? {}),
      ...(req.baseUrl ? { baseUrl: req.baseUrl } : {}),
      ...(req.apiKey ? { apiKey: req.apiKey } : {}),
    },
  });
  const client = new LiberSpeechClient(config);
  try {
    const catalog = await client.listModels();
    return (catalog.tts_models ?? []).map((m) => ({
      id: m.id,
      name: m.label ?? m.id,
      category: "tts",
      locale: m.languages?.[0],
    }));
  } catch {
    return [{ id: DEFAULT_TTS_MODEL, name: "Chatterbox-Multilingual V3", category: "tts" }];
  }
}

export function buildSpeechProvider(): SpeechProviderPlugin {
  return {
    id: PROVIDER_ID,
    label: PROVIDER_LABEL,
    defaultTimeoutMs: 180_000,
    defaultModel: DEFAULT_TTS_MODEL,
    models: [DEFAULT_TTS_MODEL],
    isConfigured: ({ cfg, providerConfig }) =>
      isLiberSpeechConfigured({ cfg, providerConfig }),
    isConfiguredAsync: async ({ cfg, providerConfig }) =>
      isLiberSpeechConfigured({ cfg, providerConfig }),
    synthesize: synthesizeSpeech,
    resolveTalkConfig,
    listVoices,
  };
}
