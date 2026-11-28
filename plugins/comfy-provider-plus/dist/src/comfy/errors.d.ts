import type { ComfyErrorCode, ComfyPlusError } from "../types.js";
/** 仅识别本插件错误码，避免把 Node ENOENT 等误判为本插件错误 */
export declare function isComfyPlusError(err: unknown): err is ComfyPlusError;
/** 剥离密钥、Token、本机绝对路径与堆栈噪声（不误伤 http(s):// URL） */
export declare function redactSensitive(text: string): string;
export declare function createComfyError(code: ComfyErrorCode, message: string, details?: Record<string, unknown>): ComfyPlusError;
export declare function classifyFetchFailure(err: unknown, context: string, extras?: {
    index?: number;
    preferUpload?: boolean;
}): ComfyPlusError;
export declare function formatExecutionError(payload: unknown): string;
