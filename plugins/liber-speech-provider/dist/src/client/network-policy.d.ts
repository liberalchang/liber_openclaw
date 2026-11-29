/** 跟随 redirect 的上限，防止无限跳转 */
export declare const MAX_FETCH_REDIRECTS = 3;
/** 可注入的 DNS 解析，单测用；默认 dns.lookup(all) */
export type HostLookup = (hostname: string) => Promise<string[]>;
/** 判断字面 IP（v4/v6，含 IPv4-mapped IPv6）是否为私网 / 回环 / 链路本地 */
export declare function isPrivateOrLoopbackAddress(ip: string): boolean;
/**
 * 判断主机名是否为私网 / 回环 / 链路本地 / 未指定地址。
 * 仅基于字面 hostname（不做 DNS）。
 */
export declare function isPrivateOrLoopbackHostname(hostname: string): boolean;
/**
 * 仅校验字面 hostname / IP（配置解析、构造期使用，避免同步路径打 DNS）。
 */
export declare function assertLiteralUrlAllowedByPrivateNetworkPolicy(url: string, allowPrivateNetwork: boolean): void;
/** 私网策略解析结果：pinnedAddresses 非 null 时连接必须钉死这些公网 IP */
export type ResolvedNetworkTarget = {
    hostname: string;
    /** null 表示 allowPrivateNetwork=true，无需钉死 */
    pinnedAddresses: string[] | null;
};
/**
 * 解析并校验目标 URL；allowPrivateNetwork=false 时返回可钉死的公网地址列表。
 * redirect 每一跳都应调用，并将 pinnedAddresses 交给连接层，避免二次 DNS。
 */
export declare function resolveUrlForPrivateNetworkPolicy(url: string, allowPrivateNetwork: boolean, lookupHost?: HostLookup): Promise<ResolvedNetworkTarget>;
/**
 * 按 allowPrivateNetwork 校验目标 URL：字面主机 + DNS 解析后的全部 IP。
 * redirect 每一跳都应调用本函数。
 */
export declare function assertUrlAllowedByPrivateNetworkPolicy(url: string, allowPrivateNetwork: boolean, lookupHost?: HostLookup): Promise<void>;
/** 下载结果必须与 baseUrl 同源，拒绝 userinfo，并遵循字面私网策略 */
export declare function assertSameOriginDownload(audioUrl: string, baseOrigin: string, allowPrivateNetwork: boolean): URL;
//# sourceMappingURL=network-policy.d.ts.map