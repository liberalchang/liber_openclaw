import type { LiberTtsFormat, SpeechListVoicesRequest, SpeechProviderPlugin, SpeechProviderResolveTalkConfigContext, SpeechSynthesisRequest, SpeechSynthesisResult, SpeechVoiceOption } from "../types.js";
/** 决定后端 format 与宿主返回元数据 */
export declare function resolveSynthesisFormat(req: SpeechSynthesisRequest): {
    backendFormat: LiberTtsFormat;
    outputFormat: string;
    fileExtension: string;
    voiceCompatible: boolean;
};
export declare function synthesizeSpeech(req: SpeechSynthesisRequest): Promise<SpeechSynthesisResult>;
export declare function resolveTalkConfig(ctx: SpeechProviderResolveTalkConfigContext): Record<string, unknown>;
export declare function listVoices(req: SpeechListVoicesRequest): Promise<SpeechVoiceOption[]>;
export declare function buildSpeechProvider(): SpeechProviderPlugin;
//# sourceMappingURL=speech-tts.d.ts.map