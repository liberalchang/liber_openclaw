export type GenerateImageRequestLike = {
    prompt: string;
    model?: string;
    cfg?: unknown;
    timeoutMs?: number;
    size?: string;
    signal?: AbortSignal;
    inputImages?: Array<{
        buffer?: Buffer;
        mimeType?: string;
        fileName?: string;
    }>;
    providerOptions?: Record<string, unknown>;
};
/** 规范化返回 model，避免 comfy-plus/comfy-plus/workflow */
export declare function normalizeProviderModel(model: string | undefined): string;
export declare function generateComfyPlusImage(req: GenerateImageRequestLike): Promise<{
    images: Array<{
        buffer: Buffer;
        mimeType: string;
        fileName: string;
    }>;
    model: string;
    metadata: Record<string, unknown>;
}>;
export declare function isComfyPlusConfigured(cfg: unknown): boolean;
