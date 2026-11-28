export type LiberSpeechErrorCode = "VALIDATION_FAILED" | "NETWORK_UNREACHABLE" | "REQUEST_TIMEOUT" | "API_ERROR" | "DOWNLOAD_FAILED" | "EMPTY_AUDIO";
export type LiberSpeechError = Error & {
    code: LiberSpeechErrorCode;
    details?: Record<string, unknown>;
};
export declare function isLiberSpeechError(err: unknown): err is LiberSpeechError;
/** 剥离密钥、Token、本机绝对路径与堆栈噪声 */
export declare function redactSensitive(text: string): string;
export declare function createLiberError(code: LiberSpeechErrorCode, message: string, details?: Record<string, unknown>): LiberSpeechError;
export declare function classifyFetchFailure(err: unknown, context: string): LiberSpeechError;
//# sourceMappingURL=errors.d.ts.map