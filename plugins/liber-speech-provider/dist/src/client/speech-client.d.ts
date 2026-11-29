import { type HostLookup } from "./network-policy.js";
import type { AsrResult, LiberSpeechConfig, LiberTtsFormat, ModelsCatalog, TtsResult } from "../types.js";
export type SpeechClientDeps = {
    fetchImpl?: typeof fetch;
    now?: () => number;
    readFile?: (path: string) => Promise<{
        buffer: Buffer;
        mtimeMs: number;
    } | null>;
    /** 注入 DNS 解析（默认 node:dns lookup all），便于单测 SSRF 场景 */
    lookupHost?: HostLookup;
};
export declare class LiberSpeechClient {
    readonly config: LiberSpeechConfig;
    private readonly fetchImpl;
    /** 单测注入 fetch 时不强制 undici 钉死，避免绕过 mock */
    private readonly hasCustomFetch;
    private readonly now;
    private readonly readFile;
    private readonly lookupHost?;
    private readonly promptCache;
    private readonly baseOrigin;
    constructor(config: LiberSpeechConfig, deps?: SpeechClientDeps);
    private authHeaders;
    private secrets;
    private guardedFetch;
    private readBodyLimited;
    private readJson;
    private withRetries;
    private assertOk;
    private cacheVersion;
    resolveApiVersion(): Promise<"v1" | "v2">;
    /** 测试用：清空版本探测缓存 */
    static clearVersionCache(): void;
    health(): Promise<unknown>;
    listModels(): Promise<ModelsCatalog>;
    private uploadFile;
    private deleteFileAsync;
    transcribeAudio(opts: {
        buffer: Buffer;
        fileName: string;
        language?: string;
        model?: string;
        mode?: "v1-single-rtt" | "v2" | "auto";
        timeoutMs?: number;
    }): Promise<AsrResult>;
    private transcribeV1;
    private transcribeV2;
    private needsV2Tts;
    synthesize(opts: {
        text: string;
        format: LiberTtsFormat;
        model?: string;
        language?: string;
        timeoutMs?: number;
        promptFileId?: string;
        speed?: number;
        exaggeration?: number;
        cfgWeight?: number;
        normalizeLoudness?: boolean;
        targetLufs?: number;
    }): Promise<TtsResult>;
    private synthesizeV1;
    private synthesizeV2;
    downloadAudio(audioUrl: string, timeoutMs?: number): Promise<Buffer>;
    /** 上传并缓存参考音频 prompt_file_id；文件缺失返回 undefined（降级无克隆） */
    resolvePromptFileId(promptFilePath: string | undefined, timeoutMs?: number): Promise<string | undefined>;
    private cachePromptUpload;
}
//# sourceMappingURL=speech-client.d.ts.map