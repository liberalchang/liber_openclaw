import type { LiberSpeechConfig, OpenClawConfigLike } from "../types.js";
/** 过滤 undefined，避免覆盖基线有效值 */
export declare function filterDefined(raw: Record<string, unknown>): Record<string, unknown>;
/** 从 openclaw 配置树读取插件条目 config */
export declare function readPluginEntryConfig(cfg?: OpenClawConfigLike): Record<string, unknown>;
export type ConfigOverlayKind = "tts" | "talk" | "realtime" | "all" | "none";
/** 按场景选取 overlay（不互相串扰覆盖 providerConfig） */
export declare function pickProviderOverlays(cfg: OpenClawConfigLike | undefined, kind: ConfigOverlayKind): Record<string, unknown>;
/** @deprecated 保留导出；请用 pickProviderOverlays + resolveLiberSpeechConfig */
export declare function mergeProviderOverlays(base: Record<string, unknown>, cfg?: OpenClawConfigLike): Record<string, unknown>;
export declare function parseLiberSpeechConfig(raw: Record<string, unknown> | undefined): LiberSpeechConfig;
/**
 * 优先级：plugins.entries 基线 → 场景 overlay → providerConfig（最高，过滤 undefined）
 * 听写场景：调用方/realtime overlay 的 language、inputTranscriptionModel 提升为 asr 字段。
 */
export declare function resolveLiberSpeechConfig(opts: {
    cfg?: OpenClawConfigLike;
    providerConfig?: Record<string, unknown>;
    overlay?: ConfigOverlayKind;
}): LiberSpeechConfig;
export declare function isLiberSpeechConfigured(opts: {
    cfg?: OpenClawConfigLike;
    providerConfig?: Record<string, unknown>;
    overlay?: ConfigOverlayKind;
}): boolean;
//# sourceMappingURL=schema.d.ts.map