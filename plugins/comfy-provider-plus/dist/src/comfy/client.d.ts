import { type HostLookup } from "./network-policy.js";
import type { ComfyPrompt, InputImage } from "../types.js";
export type ComfyClientOptions = {
    baseUrl: string;
    timeoutMs: number;
    pollIntervalMs: number;
    maxUploadBytes: number;
    /** 单次响应体上限；默认与 maxUploadBytes 相同 */
    maxResponseBytes?: number;
    /**
     * 是否允许访问私网/回环主机。
     * 策略对初始 URL 与每一次 redirect 后的 Location/最终 URL 均强制执行。
     */
    allowPrivateNetwork?: boolean;
    /** 单次 history 轮询短超时，默认 20s */
    pollRequestTimeoutMs?: number;
    fetchImpl?: typeof fetch;
    /** 注入 DNS 解析（默认 node:dns lookup all），便于单测 SSRF 场景 */
    lookupHost?: HostLookup;
    /** 可注入时钟，便于 600s 超时单测 */
    now?: () => number;
    sleep?: (ms: number) => Promise<void>;
    /** 宿主取消信号 */
    signal?: AbortSignal;
};
export type UploadResult = {
    filename: string;
    index: number;
};
export declare class ComfyClient {
    private readonly baseUrl;
    private readonly timeoutMs;
    private readonly pollIntervalMs;
    private readonly maxUploadBytes;
    private readonly maxResponseBytes;
    private readonly allowPrivateNetwork;
    private readonly pollRequestTimeoutMs;
    private readonly fetchImpl;
    /** 单测注入 fetch 时不强制 undici 钉死，避免绕过 mock */
    private readonly hasCustomFetch;
    private readonly lookupHost?;
    private readonly now;
    private readonly sleep;
    private readonly signal?;
    constructor(opts: ComfyClientOptions);
    private combineSignal;
    private throwIfAborted;
    private assertNotAborted;
    private isHostAborted;
    private sleepOrAbort;
    /**
     * 带私网策略的 fetch：redirect:manual，对每一跳 Location 与最终 URL 强制校验。
     * 默认 fetch 自动跟随 redirect 会绕过主机策略，故此处显式接管。
     */
    private guardedFetch;
    /** 读取响应体并强制上限，防止过大响应耗尽 gateway 内存 */
    private readBodyLimited;
    private readTextLimited;
    private readJsonLimited;
    /** 本地全量预检：任一张失败则不发网络请求 */
    preflightImages(images: InputImage[]): void;
    /**
     * 顺序上传；第 k 张失败则中止整次请求（事务性）。
     */
    uploadImages(images: InputImage[], reqId?: string): Promise<UploadResult[]>;
    submitPrompt(prompt: ComfyPrompt): Promise<string>;
    waitForHistory(promptId: string): Promise<Record<string, unknown>>;
    downloadOutput(file: {
        filename?: string;
        name?: string;
        subfolder?: string;
        type?: string;
    }): Promise<{
        buffer: Buffer;
        mimeType: string;
        fileName: string;
    }>;
    extractImages(historyEntry: Record<string, unknown>, outputNodeId?: string, outputKey?: string): Array<{
        filename?: string;
        name?: string;
        subfolder?: string;
        type?: string;
        nodeId: string;
    }>;
    private tryCleanup;
}
