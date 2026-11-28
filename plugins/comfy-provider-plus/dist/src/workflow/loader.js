import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createComfyError, isComfyPlusError } from "../comfy/errors.js";
function expandUserPath(input) {
    if (input.startsWith("~/") || input === "~") {
        return path.join(os.homedir(), input.slice(2));
    }
    return input;
}
/** 去掉 `_` 前缀文档键，仅保留节点 */
export function stripDocKeys(value) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
        if (k.startsWith("_"))
            continue;
        out[k] = v;
    }
    return out;
}
export function isComfyPrompt(value) {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        return false;
    const nodes = stripDocKeys(value);
    const entries = Object.values(nodes);
    if (entries.length === 0)
        return false;
    return entries.every((node) => {
        if (typeof node !== "object" || node === null)
            return false;
        const n = node;
        return typeof n.class_type === "string" && typeof n.inputs === "object" && n.inputs !== null;
    });
}
export async function loadWorkflowTemplate(workflowPath) {
    const resolved = expandUserPath(workflowPath);
    try {
        const raw = await fs.readFile(resolved, "utf8");
        let parsed;
        try {
            parsed = JSON.parse(raw);
        }
        catch {
            throw createComfyError("VALIDATION_FAILED", "工作流 JSON 解析失败");
        }
        if (!isComfyPrompt(parsed)) {
            throw createComfyError("VALIDATION_FAILED", "工作流必须是 ComfyUI API Prompt JSON 对象");
        }
        return structuredClone(stripDocKeys(parsed));
    }
    catch (err) {
        if (isComfyPlusError(err))
            throw err;
        throw createComfyError("VALIDATION_FAILED", `无法读取工作流模板: ${err instanceof Error ? err.message : String(err)}`);
    }
}
export function loadWorkflowFromObject(workflow) {
    if (!isComfyPrompt(workflow)) {
        throw createComfyError("VALIDATION_FAILED", "工作流必须是 ComfyUI API Prompt JSON 对象");
    }
    return structuredClone(stripDocKeys(workflow));
}
/** 校验配置中的 nodeId 均存在于模板（动态 LoadImage 除外） */
export function assertBindingsExist(workflow, bindings, options) {
    const requiredIds = new Set();
    const collect = (nodeId) => requiredIds.add(nodeId);
    collect(bindings.prompt.nodeId);
    collect(bindings.negativePrompt.nodeId);
    collect(bindings.seed.nodeId);
    collect(bindings.steps.nodeId);
    collect(bindings.cfg.nodeId);
    collect(bindings.unetName.nodeId);
    collect(bindings.clipName.nodeId);
    collect(bindings.vaeName.nodeId);
    collect(bindings.lora.nodeId);
    collect(bindings.lora.upstreamModelNodeId);
    for (const d of bindings.lora.downstreamModelBindings)
        collect(d.nodeId);
    collect(bindings.output.nodeId);
    if (bindings.resolution)
        collect(bindings.resolution.nodeId);
    if (bindings.imageEncoder)
        collect(bindings.imageEncoder.nodeId);
    if (bindings.emptyLatent) {
        collect(bindings.emptyLatent.width.nodeId);
        collect(bindings.emptyLatent.height.nodeId);
    }
    if (bindings.kSamplerLatent)
        collect(bindings.kSamplerLatent.nodeId);
    const missing = [...requiredIds].filter((id) => !workflow[id]);
    if (missing.length > 0 && !options?.allowMissingImageLoads) {
        throw createComfyError("VALIDATION_FAILED", `工作流缺少配置声明的节点: ${missing.join(", ")}`);
    }
}
//# sourceMappingURL=loader.js.map