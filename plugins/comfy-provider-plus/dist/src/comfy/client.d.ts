import { type HostLookup } from "./network-policy.js";
import type { ComfyPrompt, InputImage } from "../types.js";
export type ComfyClientOptions = {
    baseUrl: string;
    timeoutMs: number;
    pollIntervalMs: number;
    maxUploadBytes: number;
    /** 单次响应体上限；默认与 maxUploadBytes 相同 */
    maxResponseBytes?: number;
    /** 单次生成最多接受的输出图片数，默认与能力声明 maxCount 一致（1） */
    maxOutputImages?: number;
    /** 一次生成中所有输出下载的累计字节预算；默认与 maxResponseBytes 相同 */
    maxTotalDownloadBytes?: number;
    /**
     * 操作级截止时间（毫秒时间戳）。上传、提交、轮询、下载共享同一 deadline；
     * 不传则从构造时刻起算 timeoutMs。
     */
    deadline?: number;
    /**
     * 允许跨源重定向的精确 origin 白名单（如 `https://cdn.example`）。
     * 为空时仅允许同源重定向；上传/提交请求始终禁止跨源。
     */
    redirectAllowlist?: string[];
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
/** 已校验、去重后的 Comfy 输出描述符 */
export type OutputFileDescriptor = {
    filename: string;
    subfolder?: string;
    type?: string;
    nodeId: string;
};
export type DownloadedOutput = {
    buffer: Buffer;
    mimeType: string;
    fileName: string;
};
export declare class ComfyClient {
    private readonly baseUrl;
    private readonly timeoutMs;
    private readonly pollIntervalMs;
    private readonly maxUploadBytes;
    private readonly maxResponseBytes;
    private readonly maxOutputImages;
    private readonly maxTotalDownloadBytes;
    private readonly deadline;
    private readonly redirectAllowlist;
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
    private assertDeadline;
    /** 单请求信号：同时受阶段上限与操作级 deadline 约束 */
    private phaseSignal;
    /**
     * 校验重定向目标：拒绝 HTTPS→HTTP 降级；默认仅同源；
     * 跨源仅允许精确白名单 origin；上传/提交等写请求始终禁止跨源。
     * 返回目标是否为跨源。
     */
    private checkRedirectTarget;
    private throwIfAborted;
    private assertNotAborted;
    private isHostAborted;
    private sleepOrAbort;
    /**
     * 带网络策略的 fetch：redirect:manual，对每一跳 Location 与最终 URL 强制校验。
     * 默认 fetch 自动跟随 redirect 会绕过主机策略，故此处显式接管。
     * 跨源重定向默认拒绝，仅精确白名单 origin 可放行；写请求始终禁止跨源。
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
    }, maxBytes?: number): Promise<DownloadedOutput>;
    /**
     * 顺序下载全部输出，强制累计字节预算与操作级 deadline。
     * 任一预算超限立即中止，并释放已累积的 buffer。
     */
    downloadOutputs(files: OutputFileDescriptor[]): Promise<DownloadedOutput[]>;
    /**
     * 从 history 提取输出描述符：校验字段类型、拒绝重复，
     * 并在发起任何下载前强制输出数量上限。
     */
    extractImages(historyEntry: Record<string, unknown>, outputNodeId?: string, outputKey?: string): OutputFileDescriptor[];
    private tryCleanup;
}
