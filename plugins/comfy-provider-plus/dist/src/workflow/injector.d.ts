import type { ComfyPrompt, ComfyPlusDefaults, ProviderOptionOverrides, WorkflowNodeBindings } from "../types.js";
export type InjectParams = {
    workflow: ComfyPrompt;
    bindings: WorkflowNodeBindings;
    defaults: ComfyPlusDefaults;
    overrides: ProviderOptionOverrides;
    prompt: string;
    /** 已上传的 Comfy 文件名，按 image_1..N 顺序；T2I 为空 */
    uploadedFilenames: string[];
    /** 是否旁路 LoRA */
    loraEnabled: boolean;
    mode: "t2i" | "edit";
};
export type InjectResult = {
    workflow: ComfyPrompt;
    resolvedSeed: number;
};
/**
 * 仅通过 nodeId + inputName 写入参数；Edit 按 N 动态创建 LoadImage 并接线。
 */
export declare function injectWorkflowParams(params: InjectParams): InjectResult;
/** 供元数据回显的已应用参数快照 */
export declare function buildAppliedParamsMetadata(params: {
    defaults: ComfyPlusDefaults;
    overrides: ProviderOptionOverrides;
    loraEnabled: boolean;
    prompt: string;
    seed: number;
    mode: "t2i" | "edit";
}): Record<string, unknown>;
