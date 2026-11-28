/**
 * OpenClaw 三类语音能力的精简契约类型。
 *
 * Day-0 核对来源：npm `openclaw@2026.11.11` + GitHub `openclaw/openclaw` 主线类型：
 * - Speech：`src/tts/provider-types.ts` / `tts-runtime-types.ts`
 * - Realtime STT：`src/realtime-transcription/provider-types.ts`
 * - Media：`src/media-understanding/provider-types.ts` + common types
 *
 * 锁定结论：
 * 1. synthesize 入参：`text` / `cfg` / `providerConfig` / `target` / `timeoutMs`
 *    （无 `req.outputFormat` / `req.channel`；格式由 `target` + 插件配置决定）
 * 2. 宿主语音条 outputFormat 枚举采用 `"opus"`（Google/OpenAI 同款），
 *    文件后缀对 Liber 后端 `ogg_opus` 使用 `.ogg`
 * 3. RealtimeTranscriptionSession.close() 为同步 `void`；回调无官方 `onClose`，
 *    最终文本靠 `onTranscript` 异步送达（浏览器最多等 10s）
 * 4. contracts 键名：`speechProviders` / `mediaUnderstandingProviders` /
 *    `realtimeTranscriptionProviders`
 * 5. 配置路径采用 `messages.tts` + `talk.realtime`（文档与官方示例一致；
 *    个别旧文档顶层 `tts` 可能并存，README 以 messages.tts 为准）
 */
export type ApiVersionPref = "auto" | "v1" | "v2";
export type RealtimeApiMode = "v1-single-rtt" | "v2";
export type LiberTtsFormat = "wav" | "ogg_opus";
export type LiberSpeechConfig = {
    baseUrl: string;
    apiKey: string;
    apiVersion: ApiVersionPref;
    allowPrivateNetwork: boolean;
    timeoutMs: number;
    asrTimeoutMs: number;
    ttsTimeoutMs: number;
    asrModel: string;
    asrLanguage: string;
    realtimeAsrModel: string;
    realtimeApiMode: RealtimeApiMode;
    maxDictationSeconds: number;
    ttsModel: string;
    ttsLanguage: string;
    defaultTtsFormat: LiberTtsFormat;
    voiceNoteFormat: "ogg_opus";
    promptFilePath?: string;
    ttsSpeed?: number;
    ttsExaggeration?: number;
    ttsCfgWeight?: number;
    normalizeLoudness: boolean;
    targetLufs: number;
};
export type OpenClawConfigLike = {
    plugins?: {
        entries?: Record<string, {
            enabled?: boolean;
            config?: Record<string, unknown>;
        }>;
    };
    messages?: {
        tts?: {
            provider?: string;
            auto?: string;
            providers?: Record<string, Record<string, unknown>>;
        };
    };
    talk?: {
        provider?: string;
        realtime?: {
            mode?: string;
            /** OpenClaw TalkRealtimeSchema（strictObject）字段名为 provider */
            provider?: string;
            providers?: Record<string, Record<string, unknown> & {
                inputTranscriptionModel?: string;
            }>;
        };
        providers?: Record<string, Record<string, unknown>>;
    };
    tools?: {
        media?: {
            audio?: {
                enabled?: boolean;
                models?: Array<{
                    provider?: string;
                    model?: string;
                }>;
            };
        };
    };
    [key: string]: unknown;
};
export type SpeechSynthesisTarget = "audio-file" | "voice-note" | "telephony";
export type SpeechProviderConfig = Record<string, unknown>;
export type SpeechSynthesisRequest = {
    text: string;
    cfg: OpenClawConfigLike;
    providerConfig: SpeechProviderConfig;
    target: SpeechSynthesisTarget;
    providerOverrides?: Record<string, unknown>;
    timeoutMs: number;
};
export type SpeechSynthesisResult = {
    audioBuffer: Buffer;
    outputFormat: string;
    fileExtension: string;
    voiceCompatible: boolean;
};
export type SpeechProviderConfiguredContext = {
    cfg?: OpenClawConfigLike;
    providerConfig: SpeechProviderConfig;
    timeoutMs: number;
};
export type SpeechProviderResolveTalkConfigContext = {
    cfg: OpenClawConfigLike;
    baseTtsConfig: Record<string, unknown>;
    talkProviderConfig: Record<string, unknown>;
    timeoutMs: number;
};
export type SpeechListVoicesRequest = {
    cfg?: OpenClawConfigLike;
    providerConfig?: SpeechProviderConfig;
    apiKey?: string;
    baseUrl?: string;
    timeoutMs?: number;
};
export type SpeechVoiceOption = {
    id: string;
    name?: string;
    category?: string;
    description?: string;
    locale?: string;
};
export type SpeechProviderPlugin = {
    id: string;
    label: string;
    defaultTimeoutMs?: number;
    defaultModel?: string;
    models?: readonly string[];
    isConfigured: (ctx: SpeechProviderConfiguredContext) => boolean;
    isConfiguredAsync?: (ctx: SpeechProviderConfiguredContext) => Promise<boolean>;
    synthesize: (req: SpeechSynthesisRequest) => Promise<SpeechSynthesisResult>;
    resolveTalkConfig?: (ctx: SpeechProviderResolveTalkConfigContext) => SpeechProviderConfig;
    listVoices?: (req: SpeechListVoicesRequest) => Promise<SpeechVoiceOption[]>;
};
export type RealtimeTranscriptionSessionCallbacks = {
    assertCurrent?: () => void;
    onPartial?: (partial: string) => void;
    onTranscript?: (transcript: string) => void;
    onSpeechStart?: () => void;
    onError?: (error: Error) => void;
    /** 非官方扩展：部分网关实现可能观察关闭；我们在 finalize 末尾尽力调用 */
    onClose?: () => void;
};
export type RealtimeTranscriptionSessionCreateRequest = RealtimeTranscriptionSessionCallbacks & {
    cfg?: OpenClawConfigLike;
    providerConfig: SpeechProviderConfig;
};
export type RealtimeTranscriptionSession = {
    connect(): Promise<void>;
    sendAudio(audio: Buffer): void;
    close(): void;
    isConnected(): boolean;
};
export type RealtimeTranscriptionProviderConfiguredContext = {
    cfg?: OpenClawConfigLike;
    providerConfig: SpeechProviderConfig;
    selectedExplicitly?: boolean;
};
export type RealtimeTranscriptionProviderPlugin = {
    id: string;
    label: string;
    defaultModel?: string;
    isConfigured: (ctx: RealtimeTranscriptionProviderConfiguredContext) => boolean;
    isConfiguredAsync?: (ctx: RealtimeTranscriptionProviderConfiguredContext) => Promise<boolean>;
    createSession: (req: RealtimeTranscriptionSessionCreateRequest) => RealtimeTranscriptionSession;
};
export type MediaUnderstandingCapability = "image" | "audio" | "video";
export type AudioTranscriptionRequest = {
    buffer: Buffer;
    fileName: string;
    mime?: string;
    apiKey: string;
    auth?: {
        kind: "api-key";
        apiKey: string;
        source?: string;
    } | {
        kind: "none";
        source: string;
    };
    baseUrl?: string;
    headers?: Record<string, string>;
    model?: string;
    language?: string;
    prompt?: string;
    timeoutMs: number;
    signal?: AbortSignal;
    fetchFn?: typeof fetch;
};
export type AudioTranscriptionConfigContext = Pick<AudioTranscriptionRequest, "baseUrl" | "headers" | "model"> & {
    cfg: OpenClawConfigLike;
    agentDir?: string;
    workspaceDir?: string;
};
export type AudioTranscriptionResult = {
    text: string;
    model?: string;
};
export type Result<TValue, TError = unknown> = {
    ok: true;
    value: TValue;
} | {
    ok: false;
    error: TError;
};
export type MediaUnderstandingProvider = {
    id: string;
    capabilities?: MediaUnderstandingCapability[];
    defaultModels?: Partial<Record<MediaUnderstandingCapability, string>>;
    autoPriority?: Partial<Record<MediaUnderstandingCapability, number>>;
    transcribeAudio?: (req: AudioTranscriptionRequest) => Promise<AudioTranscriptionResult>;
    isAudioConfigured?: (context: AudioTranscriptionConfigContext) => boolean | Promise<boolean>;
    transcribeAudioWithContext?: (req: AudioTranscriptionRequest & AudioTranscriptionConfigContext) => Promise<Result<AudioTranscriptionResult, unknown>>;
};
export type PluginApi = {
    registerSpeechProvider: (provider: SpeechProviderPlugin) => void;
    registerRealtimeTranscriptionProvider: (provider: RealtimeTranscriptionProviderPlugin) => void;
    registerMediaUnderstandingProvider: (provider: MediaUnderstandingProvider) => void;
};
export type AsrResult = {
    text: string;
    model?: string;
    language?: string;
};
export type TtsResult = {
    audioBuffer: Buffer;
    format: LiberTtsFormat;
    audioUrl?: string;
};
export type ModelsCatalog = {
    tts_models?: Array<{
        id: string;
        label?: string;
        languages?: string[];
    }>;
    asr_models?: Array<{
        id: string;
        label?: string;
    }>;
    default_tts_model?: string;
    default_asr_model?: string;
};
//# sourceMappingURL=types.d.ts.map