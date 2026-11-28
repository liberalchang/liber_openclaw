export type LiberSpeechErrorCode = "VALIDATION_FAILED" | "NETWORK_UNREACHABLE" | "REQUEST_TIMEOUT" | "API_ERROR" | "DOWNLOAD_FAILED" | "EMPTY_AUDIO";
export type LiberSpeechError = Error & {
    code: LiberSpeechErrorCode;
    details?: Record<string, unknown>;
};
export declare function isLiberSpeechError(err: unknown): err is LiberSpeechError;
/** 精确替换已知密钥后再跑正则脱敏 */
export declare function redactSensitive(text: string, extraSecrets?: readonly string[]): string;
export declare function createLiberError(code: LiberSpeechErrorCode, message: string, details?: Record<string, unknown>, extraSecrets?: readonly string[]): LiberSpeechError;
export declare function classifyFetchFailure(err: unknown, context: string, extraSecrets?: readonly string[]): LiberSpeechError;
//# sourceMappingURL=errors.d.ts.map