import type { ComfyPrompt, WorkflowNodeBindings } from "../types.js";
/** 去掉 `_` 前缀文档键，仅保留节点 */
export declare function stripDocKeys(value: Record<string, unknown>): Record<string, unknown>;
export declare function isComfyPrompt(value: unknown): value is ComfyPrompt;
export declare function loadWorkflowTemplate(workflowPath: string): Promise<ComfyPrompt>;
export declare function loadWorkflowFromObject(workflow: unknown): ComfyPrompt;
/** 校验配置中的 nodeId 均存在于模板（动态 LoadImage 除外） */
export declare function assertBindingsExist(workflow: ComfyPrompt, bindings: WorkflowNodeBindings, options?: {
    allowMissingImageLoads?: boolean;
}): void;
