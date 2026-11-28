/**
 * 提示词槽位规范化器：纯确定性规则/正则，不调用 LLM。
 * 明确序号 → image_N；模糊指代不猜测；越界拒绝；保护普通数字。
 */
export type NormalizeSlotsParams = {
    prompt: string;
    actualImageCount: number;
    imageRoles?: string[];
    /** 默认 `image_{n}` */
    slotTemplate?: string;
};
export type NormalizeSlotsResult = {
    originalPrompt: string;
    normalizedPrompt: string;
    referencedSlots: number[];
    warnings: string[];
};
/** 解析中文数字；无法解析但含百/千等大数时返回超界哨兵以触发拒绝 */
declare function parseChineseNumber(token: string): number | null;
declare function formatSlot(n: number, template: string): string;
type MatchHit = {
    start: number;
    end: number;
    slot: number;
};
declare function applyProtect(prompt: string): {
    masked: string;
    rawByToken: Map<string, string>;
};
declare function collectExplicitHits(masked: string): MatchHit[];
/**
 * 规范化提示词中的明确图片指代。
 * @throws 越界序号或无图却含明确序号
 */
export declare function normalizePromptSlots(params: NormalizeSlotsParams): NormalizeSlotsResult;
export declare const __testables: {
    parseChineseNumber: typeof parseChineseNumber;
    formatSlot: typeof formatSlot;
    applyProtect: typeof applyProtect;
    collectExplicitHits: typeof collectExplicitHits;
};
export {};
