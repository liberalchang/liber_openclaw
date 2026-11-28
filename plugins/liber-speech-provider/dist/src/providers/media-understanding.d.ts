import type { AudioTranscriptionConfigContext, AudioTranscriptionRequest, AudioTranscriptionResult, MediaUnderstandingProvider, Result } from "../types.js";
export declare function transcribeAudio(req: AudioTranscriptionRequest): Promise<AudioTranscriptionResult>;
export declare function transcribeAudioWithContext(req: AudioTranscriptionRequest & AudioTranscriptionConfigContext): Promise<Result<AudioTranscriptionResult, unknown>>;
export declare function buildMediaUnderstandingProvider(): MediaUnderstandingProvider;
//# sourceMappingURL=media-understanding.d.ts.map