import type { ComfyPlusConfig, OperationKind } from "../types.js";
export type RouteDecision = {
    operation: OperationKind;
    workflowKey: "t2i" | "edit" | "colorGrade" | "pose";
    imageCount: number;
};
/**
 * 路由：0 图 → t2i；1..16 → edit；color-grade / pose 强门禁。
 * 显式传入未知/非法 operation 时直接 VALIDATION_FAILED，禁止静默回退。
 */
export declare function routeOperation(params: {
    config: ComfyPlusConfig;
    imageCount: number;
    requestedOperation?: unknown;
}): RouteDecision;
