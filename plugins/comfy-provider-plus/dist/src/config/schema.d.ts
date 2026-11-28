import type { ComfyPlusConfig } from "../types.js";
export declare function assertNoLegacyComfyKeys(raw: Record<string, unknown>): void;
export declare function parseComfyPlusConfig(raw: unknown): ComfyPlusConfig;
export declare function getComfyPlusPluginConfig(cfg: unknown): unknown;
