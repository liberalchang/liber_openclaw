import type { RealtimeTranscriptionProviderPlugin, RealtimeTranscriptionSession, RealtimeTranscriptionSessionCreateRequest } from "../types.js";
declare class LiberRealtimeTranscriptionSession implements RealtimeTranscriptionSession {
    private chunks;
    private totalBytes;
    private truncated;
    private connected;
    private closing;
    private closed;
    private readonly maxBytes;
    private readonly req;
    private finalizePromise;
    constructor(req: RealtimeTranscriptionSessionCreateRequest);
    connect(): Promise<void>;
    sendAudio(audio: Buffer): void;
    isConnected(): boolean;
    close(): void;
    /** 测试用：等待 finalize 完成 */
    waitClosed(): Promise<void>;
    private finalize;
}
export declare function createRealtimeTranscriptionSession(req: RealtimeTranscriptionSessionCreateRequest): RealtimeTranscriptionSession;
export declare function buildRealtimeTranscriptionProvider(): RealtimeTranscriptionProviderPlugin;
export { LiberRealtimeTranscriptionSession };
//# sourceMappingURL=realtime-transcription.d.ts.map