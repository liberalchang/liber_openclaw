import type { LiberSpeechConfig, OpenClawConfigLike } from "../types.js";
/** 从 openclaw 配置树读取插件条目 config */
export declare function readPluginEntryConfig(cfg?: OpenClawConfigLike): Record<string, unknown>;
/** 合并 messages.tts.providers / talk.providers 覆盖到插件配置 */
export declare function mergeProviderOverlays(base: Record<string, unknown>, cfg?: OpenClawConfigLike): Record<string, unknown>;
export declare function parseLiberSpeechConfig(raw: Record<string, unknown> | undefined): LiberSpeechConfig;
/** 从宿主 cfg + providerConfig 解析最终插件配置 */
export declare function resolveLiberSpeechConfig(opts: {
    cfg?: OpenClawConfigLike;
    providerConfig?: Record<string, unknown>;
}): LiberSpeechConfig;
export declare function isLiberSpeechConfigured(opts: {
    cfg?: OpenClawConfigLike;
    providerConfig?: Record<string, unknown>;
}): boolean;
//# sourceMappingURL=schema.d.ts.map