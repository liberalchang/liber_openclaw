/** 插件 / Provider 统一 ID */
export const PLUGIN_ID = "liber-speech";
export const PROVIDER_ID = "liber-speech";
export const PROVIDER_LABEL = "Liber SpeechAPI";
export const DEFAULT_BASE_URL = "http://10.10.12.140:5555";
export const DEFAULT_TIMEOUT_MS = 30_000;
export const DEFAULT_ASR_TIMEOUT_MS = 120_000;
export const DEFAULT_TTS_TIMEOUT_MS = 180_000;
export const DEFAULT_ASR_MODEL = "default";
export const DEFAULT_ASR_LANGUAGE = "zh";
export const DEFAULT_REALTIME_ASR_MODEL = "default";
export const DEFAULT_REALTIME_API_MODE = "v1-single-rtt";
export const DEFAULT_MAX_DICTATION_SECONDS = 180;
export const DEFAULT_TTS_MODEL = "multilingual_v3";
export const DEFAULT_TTS_LANGUAGE = "zh";
export const DEFAULT_TTS_FORMAT = "ogg_opus";
export const DEFAULT_VOICE_NOTE_FORMAT = "ogg_opus";
/** 8 kHz μ-law：每秒 8000 字节 */
export const ULAW_BYTES_PER_SECOND = 8000;
/** 短于约 0.2s 的听写段跳过后端请求 */
export const MIN_DICTATION_BYTES = 1600;
/** μ-law 静音码 */
export const ULAW_SILENCE_BYTES = new Set([0xff, 0x7f]);
export const HOST_OPUS_OUTPUT_FORMAT = "opus";
export const HOST_WAV_OUTPUT_FORMAT = "wav";
//# sourceMappingURL=defaults.js.map