import {
  DEFAULT_ASR_LANGUAGE,
  DEFAULT_ASR_MODEL,
  DEFAULT_ASR_TIMEOUT_MS,
  DEFAULT_BASE_URL,
  DEFAULT_MAX_DICTATION_SECONDS,
  DEFAULT_REALTIME_API_MODE,
  DEFAULT_REALTIME_ASR_MODEL,
  DEFAULT_TIMEOUT_MS,
  DEFAULT_TTS_FORMAT,
  DEFAULT_TTS_LANGUAGE,
  DEFAULT_TTS_MODEL,
  DEFAULT_TTS_TIMEOUT_MS,
  DEFAULT_VOICE_NOTE_FORMAT,
  PLUGIN_ID,
} from "./defaults.js";
import type {
  ApiVersionPref,
  LiberSpeechConfig,
  LiberTtsFormat,
  OpenClawConfigLike,
  RealtimeApiMode,
} from "../types.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function readOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function readPositiveInt(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : fallback;
}

function readNumberInRange(
  value: unknown,
  fallback: number | undefined,
  min: number,
  max: number,
): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  if (value < min || value > max) return fallback;
  return value;
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function resolveEnvInterpolation(raw: string | undefined): string {
  if (!raw) return "";
  const match = /^\$\{([A-Z0-9_]+)\}$/.exec(raw.trim());
  if (match) {
    const key = match[1]!;
    return (process.env[key] ?? "").trim();
  }
  return raw.trim();
}

function readApiVersion(value: unknown): ApiVersionPref {
  if (value === "v1" || value === "v2" || value === "auto") return value;
  return "auto";
}

function readRealtimeMode(value: unknown): RealtimeApiMode {
  if (value === "v2" || value === "v1-single-rtt") return value;
  return DEFAULT_REALTIME_API_MODE;
}

function readTtsFormat(value: unknown, fallback: LiberTtsFormat): LiberTtsFormat {
  if (value === "wav" || value === "ogg_opus") return value;
  return fallback;
}

/** 从 openclaw 配置树读取插件条目 config */
export function readPluginEntryConfig(
  cfg?: OpenClawConfigLike,
): Record<string, unknown> {
  const entry = cfg?.plugins?.entries?.[PLUGIN_ID];
  return isRecord(entry?.config) ? entry!.config! : {};
}

/** 合并 messages.tts.providers / talk.providers 覆盖到插件配置 */
export function mergeProviderOverlays(
  base: Record<string, unknown>,
  cfg?: OpenClawConfigLike,
): Record<string, unknown> {
  const ttsOverlay = cfg?.messages?.tts?.providers?.[PLUGIN_ID];
  const talkOverlay = cfg?.talk?.providers?.[PLUGIN_ID];
  return {
    ...base,
    ...(isRecord(ttsOverlay) ? ttsOverlay : {}),
    ...(isRecord(talkOverlay) ? talkOverlay : {}),
  };
}

export function parseLiberSpeechConfig(
  raw: Record<string, unknown> | undefined,
): LiberSpeechConfig {
  const src = isRecord(raw) ? raw : {};
  const apiKeyRaw =
    readOptionalString(src.apiKey) ??
    readOptionalString(process.env.LIBER_API_KEY) ??
    "";
  const promptFilePath = readOptionalString(src.promptFilePath);

  const config: LiberSpeechConfig = {
    baseUrl: readString(src.baseUrl, DEFAULT_BASE_URL).replace(/\/$/, ""),
    apiKey: resolveEnvInterpolation(apiKeyRaw),
    apiVersion: readApiVersion(src.apiVersion),
    allowPrivateNetwork: readBoolean(src.allowPrivateNetwork, true),
    timeoutMs: readPositiveInt(src.timeoutMs, DEFAULT_TIMEOUT_MS),
    asrTimeoutMs: readPositiveInt(src.asrTimeoutMs, DEFAULT_ASR_TIMEOUT_MS),
    ttsTimeoutMs: readPositiveInt(src.ttsTimeoutMs, DEFAULT_TTS_TIMEOUT_MS),
    asrModel: readString(src.asrModel, DEFAULT_ASR_MODEL),
    asrLanguage: readString(src.asrLanguage, DEFAULT_ASR_LANGUAGE),
    realtimeAsrModel: readString(src.realtimeAsrModel, DEFAULT_REALTIME_ASR_MODEL),
    realtimeApiMode: readRealtimeMode(src.realtimeApiMode),
    maxDictationSeconds: Math.min(
      600,
      Math.max(5, readPositiveInt(src.maxDictationSeconds, DEFAULT_MAX_DICTATION_SECONDS)),
    ),
    ttsModel: readString(src.ttsModel ?? src.model, DEFAULT_TTS_MODEL),
    ttsLanguage: readString(src.ttsLanguage ?? src.language, DEFAULT_TTS_LANGUAGE),
    defaultTtsFormat: readTtsFormat(src.defaultTtsFormat, DEFAULT_TTS_FORMAT),
    voiceNoteFormat: "ogg_opus",
    normalizeLoudness: readBoolean(src.normalizeLoudness, false),
    targetLufs: readNumberInRange(src.targetLufs, -16, -40, -5) ?? -16,
  };

  // 覆盖官方默认 voiceNoteFormat 枚举（仅允许 ogg_opus）
  void DEFAULT_VOICE_NOTE_FORMAT;

  if (promptFilePath) config.promptFilePath = promptFilePath;

  const speed = readNumberInRange(src.ttsSpeed ?? src.speed, undefined, 0.5, 2.0);
  if (speed !== undefined) config.ttsSpeed = speed;

  const exaggeration = readNumberInRange(
    src.ttsExaggeration ?? src.exaggeration,
    undefined,
    0,
    2,
  );
  if (exaggeration !== undefined) config.ttsExaggeration = exaggeration;

  const cfgWeight = readNumberInRange(
    src.ttsCfgWeight ?? src.cfg_weight,
    undefined,
    0,
    1,
  );
  if (cfgWeight !== undefined) config.ttsCfgWeight = cfgWeight;

  return config;
}

/** 从宿主 cfg + providerConfig 解析最终插件配置 */
export function resolveLiberSpeechConfig(opts: {
  cfg?: OpenClawConfigLike;
  providerConfig?: Record<string, unknown>;
}): LiberSpeechConfig {
  const entry = readPluginEntryConfig(opts.cfg);
  const merged = mergeProviderOverlays(
    {
      ...entry,
      ...(isRecord(opts.providerConfig) ? opts.providerConfig : {}),
    },
    opts.cfg,
  );
  return parseLiberSpeechConfig(merged);
}

export function isLiberSpeechConfigured(opts: {
  cfg?: OpenClawConfigLike;
  providerConfig?: Record<string, unknown>;
}): boolean {
  try {
    const config = resolveLiberSpeechConfig(opts);
    if (!config.baseUrl) return false;
    // 构造 URL 校验；私网策略在客户端内强制执行
    // eslint-disable-next-line no-new
    new URL(config.baseUrl);
    return true;
  } catch {
    return false;
  }
}
