import type { ComfyPlusConfig, WorkflowNodeBindings } from "../types.js";
/** T2I 显式节点绑定（禁止模糊搜索） */
export declare const T2I_NODE_BINDINGS: WorkflowNodeBindings;
/** Edit 显式节点绑定；LoadImage 由 injector 动态创建 101..116 */
export declare const EDIT_NODE_BINDINGS: WorkflowNodeBindings;
export declare const DEFAULT_COMFY_PLUS_CONFIG: ComfyPlusConfig;
export declare const PROVIDER_ID = "comfy-plus";
export declare const PLUGIN_ID = "comfy-plus";
export declare const DEFAULT_COMFY_PLUS_MODEL = "workflow";
export declare const MAX_INPUT_IMAGES = 16;
/** 与 provider 能力声明 generate/edit maxCount=1 保持一致 */
export declare const MAX_OUTPUT_IMAGES = 1;
