/** 插件 / Provider 统一 ID */
export declare const PLUGIN_ID = "liber-speech";
export declare const PROVIDER_ID = "liber-speech";
export declare const PROVIDER_LABEL = "Liber SpeechAPI";
export declare const DEFAULT_BASE_URL = "http://10.10.12.140:5555";
export declare const DEFAULT_TIMEOUT_MS = 30000;
export declare const DEFAULT_ASR_TIMEOUT_MS = 120000;
export declare const DEFAULT_TTS_TIMEOUT_MS = 180000;
export declare const DEFAULT_ASR_MODEL = "default";
export declare const DEFAULT_ASR_LANGUAGE = "zh";
export declare const DEFAULT_REALTIME_ASR_MODEL = "default";
export declare const DEFAULT_REALTIME_API_MODE: "v1-single-rtt";
export declare const DEFAULT_MAX_DICTATION_SECONDS = 180;
export declare const DEFAULT_TTS_MODEL = "multilingual_v3";
export declare const DEFAULT_TTS_LANGUAGE = "zh";
export declare const DEFAULT_TTS_FORMAT: "ogg_opus";
export declare const DEFAULT_VOICE_NOTE_FORMAT: "ogg_opus";
/** 8 kHz μ-law：每秒 8000 字节 */
export declare const ULAW_BYTES_PER_SECOND = 8000;
/** 短于约 0.2s 的听写段跳过后端请求 */
export declare const MIN_DICTATION_BYTES = 1600;
/** μ-law 静音码 */
export declare const ULAW_SILENCE_BYTES: Set<number>;
export declare const HOST_OPUS_OUTPUT_FORMAT = "opus";
export declare const HOST_WAV_OUTPUT_FORMAT = "wav";
//# sourceMappingURL=defaults.d.ts.map