import { DEFAULT_ASR_LANGUAGE, DEFAULT_ASR_MODEL, DEFAULT_ASR_TIMEOUT_MS, DEFAULT_BASE_URL, DEFAULT_MAX_DICTATION_SECONDS, DEFAULT_REALTIME_API_MODE, DEFAULT_REALTIME_ASR_MODEL, DEFAULT_TIMEOUT_MS, DEFAULT_TTS_FORMAT, DEFAULT_TTS_LANGUAGE, DEFAULT_TTS_MODEL, DEFAULT_TTS_TIMEOUT_MS, DEFAULT_VOICE_NOTE_FORMAT, PLUGIN_ID, } from "./defaults.js";
import { assertLiteralUrlAllowedByPrivateNetworkPolicy } from "../client/network-policy.js";
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readString(value, fallback) {
    return typeof value === "string" && value.trim() ? value.trim() : fallback;
}
function readOptionalString(value) {
    if (typeof value !== "string")
        return undefined;
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
}
function readPositiveInt(value, fallback) {
    return typeof value === "number" && Number.isInteger(value) && value > 0
        ? value
        : fallback;
}
function readNumberInRange(value, fallback, min, max) {
    if (typeof value !== "number" || !Number.isFinite(value))
        return fallback;
    if (value < min || value > max)
        return fallback;
    return value;
}
function readBoolean(value, fallback) {
    return typeof value === "boolean" ? value : fallback;
}
function resolveEnvInterpolation(raw) {
    if (!raw)
        return "";
    const match = /^\$\{([A-Z0-9_]+)\}$/.exec(raw.trim());
    if (match) {
        const key = match[1];
        return (process.env[key] ?? "").trim();
    }
    return raw.trim();
}
function readApiVersion(value) {
    if (value === "v1" || value === "v2" || value === "auto")
        return value;
    return "auto";
}
function readRealtimeMode(value) {
    if (value === "v2" || value === "v1-single-rtt")
        return value;
    return DEFAULT_REALTIME_API_MODE;
}
function readTtsFormat(value, fallback) {
    if (value === "wav" || value === "ogg_opus")
        return value;
    return fallback;
}
/** 过滤 undefined，避免覆盖基线有效值 */
export function filterDefined(raw) {
    const out = {};
    for (const [k, v] of Object.entries(raw)) {
        if (v !== undefined)
            out[k] = v;
    }
    return out;
}
/** 从 openclaw 配置树读取插件条目 config */
export function readPluginEntryConfig(cfg) {
    const entry = cfg?.plugins?.entries?.[PLUGIN_ID];
    return isRecord(entry?.config) ? entry.config : {};
}
/** 按场景选取 overlay（不互相串扰覆盖 providerConfig） */
export function pickProviderOverlays(cfg, kind) {
    if (!cfg || kind === "none")
        return {};
    const tts = cfg.messages?.tts?.providers?.[PLUGIN_ID];
    const talk = cfg.talk?.providers?.[PLUGIN_ID];
    const realtime = cfg.talk?.realtime?.providers?.[PLUGIN_ID];
    if (kind === "tts")
        return isRecord(tts) ? { ...tts } : {};
    if (kind === "talk")
        return isRecord(talk) ? { ...talk } : {};
    if (kind === "realtime")
        return isRecord(realtime) ? { ...realtime } : {};
    // all：仅合并 tts（talk/realtime 由调用方 providerConfig 或专用 overlay 负责，避免串扰）
    return isRecord(tts) ? { ...tts } : {};
}
/** @deprecated 保留导出；请用 pickProviderOverlays + resolveLiberSpeechConfig */
export function mergeProviderOverlays(base, cfg) {
    return {
        ...base,
        ...pickProviderOverlays(cfg, "all"),
    };
}
export function parseLiberSpeechConfig(raw) {
    const src = isRecord(raw) ? raw : {};
    const apiKeyRaw = readOptionalString(src.apiKey) ??
        readOptionalString(process.env.LIBER_API_KEY) ??
        "";
    const promptFilePath = readOptionalString(src.promptFilePath);
    const config = {
        baseUrl: readString(src.baseUrl, DEFAULT_BASE_URL).replace(/\/$/, ""),
        apiKey: resolveEnvInterpolation(apiKeyRaw),
        apiVersion: readApiVersion(src.apiVersion),
        allowPrivateNetwork: readBoolean(src.allowPrivateNetwork, true),
        timeoutMs: readPositiveInt(src.timeoutMs, DEFAULT_TIMEOUT_MS),
        asrTimeoutMs: readPositiveInt(src.asrTimeoutMs, DEFAULT_ASR_TIMEOUT_MS),
        ttsTimeoutMs: readPositiveInt(src.ttsTimeoutMs, DEFAULT_TTS_TIMEOUT_MS),
        asrModel: readString(src.asrModel, DEFAULT_ASR_MODEL),
        // 听写/媒体：支持 TalkRealtime providers 的 language
        asrLanguage: readString(src.asrLanguage ?? src.language, DEFAULT_ASR_LANGUAGE),
        // 听写模型：支持 inputTranscriptionModel / model 回退
        realtimeAsrModel: readString(src.realtimeAsrModel ?? src.inputTranscriptionModel ?? src.model, DEFAULT_REALTIME_ASR_MODEL),
        realtimeApiMode: readRealtimeMode(src.realtimeApiMode),
        maxDictationSeconds: Math.min(600, Math.max(5, readPositiveInt(src.maxDictationSeconds, DEFAULT_MAX_DICTATION_SECONDS))),
        ttsModel: readString(src.ttsModel ?? src.model, DEFAULT_TTS_MODEL),
        ttsLanguage: readString(src.ttsLanguage ?? src.language, DEFAULT_TTS_LANGUAGE),
        defaultTtsFormat: readTtsFormat(src.defaultTtsFormat, DEFAULT_TTS_FORMAT),
        voiceNoteFormat: DEFAULT_VOICE_NOTE_FORMAT,
        normalizeLoudness: readBoolean(src.normalizeLoudness, false),
        targetLufs: readNumberInRange(src.targetLufs, -16, -40, -5) ?? -16,
    };
    if (promptFilePath)
        config.promptFilePath = promptFilePath;
    const speed = readNumberInRange(src.ttsSpeed ?? src.speed, undefined, 0.5, 2.0);
    if (speed !== undefined)
        config.ttsSpeed = speed;
    const exaggeration = readNumberInRange(src.ttsExaggeration ?? src.exaggeration, undefined, 0, 2);
    if (exaggeration !== undefined)
        config.ttsExaggeration = exaggeration;
    const cfgWeight = readNumberInRange(src.ttsCfgWeight ?? src.cfg_weight, undefined, 0, 1);
    if (cfgWeight !== undefined)
        config.ttsCfgWeight = cfgWeight;
    return config;
}
/**
 * 优先级：plugins.entries 基线 → 场景 overlay → providerConfig（最高，过滤 undefined）
 * 听写场景：调用方/realtime overlay 的 language、inputTranscriptionModel 提升为 asr 字段。
 */
export function resolveLiberSpeechConfig(opts) {
    const entry = readPluginEntryConfig(opts.cfg);
    const overlayKind = opts.overlay ?? "all";
    const overlay = pickProviderOverlays(opts.cfg, overlayKind);
    const caller = isRecord(opts.providerConfig)
        ? filterDefined(opts.providerConfig)
        : {};
    const merged = {
        ...entry,
        ...overlay,
        ...caller,
    };
    // 仅听写/realtime 场景：language / inputTranscriptionModel 提升为 asr 字段
    if (overlayKind === "realtime") {
        const lang = readOptionalString(caller.language) ?? readOptionalString(overlay.language);
        if (lang && !readOptionalString(caller.asrLanguage)) {
            merged.asrLanguage = lang;
        }
        const inputModel = readOptionalString(caller.inputTranscriptionModel) ??
            readOptionalString(overlay.inputTranscriptionModel);
        if (inputModel && !readOptionalString(caller.realtimeAsrModel)) {
            merged.realtimeAsrModel = inputModel;
        }
    }
    return parseLiberSpeechConfig(merged);
}
export function isLiberSpeechConfigured(opts) {
    try {
        const config = resolveLiberSpeechConfig(opts);
        if (!config.baseUrl)
            return false;
        assertLiteralUrlAllowedByPrivateNetworkPolicy(config.baseUrl, config.allowPrivateNetwork);
        return true;
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=schema.js.map