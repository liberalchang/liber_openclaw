import type { LookupOptions } from "node:dns";
import { Agent } from "undici";
export type PinnedLookup = (hostname: string, options: LookupOptions, callback: (err: NodeJS.ErrnoException | null, address: string, family: number) => void) => void;
/**
 * 连接层 lookup：只返回已校验 IP，拒绝其它主机名，阻断 DNS rebinding。
 */
export declare function createPinnedLookup(hostname: string, pinnedAddresses: readonly string[]): PinnedLookup;
/**
 * 创建仅返回已校验 IP 的 undici Agent，连接时不再二次 DNS。
 * Host / SNI 仍使用原始 hostname。
 */
export declare function createPinnedDispatcher(hostname: string, pinnedAddresses: readonly string[]): Agent;
/** 用钉死地址发起请求；请求结束后关闭 dispatcher */
export declare function fetchWithPinnedAddresses(url: string, init: RequestInit | undefined, hostname: string, pinnedAddresses: readonly string[]): Promise<Response>;
//# sourceMappingURL=pinned-fetch.d.ts.map