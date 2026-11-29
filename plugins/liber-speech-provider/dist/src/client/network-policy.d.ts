/** 跟随 redirect 的上限，防止无限跳转 */
export declare const MAX_FETCH_REDIRECTS = 3;
/** 可注入的 DNS 解析，单测用；默认 dns.lookup(all) */
export type HostLookup = (hostname: string) => Promise<string[]>;
/** 判断字面 IP（v4/v6）是否为私网 / 回环 / 链路本地 / 未指定地址 */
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
/**
 * 按 allowPrivateNetwork 校验目标 URL：字面主机 + DNS 解析后的全部 IP。
 * redirect 每一跳都应调用本函数。
 */
export declare function assertUrlAllowedByPrivateNetworkPolicy(url: string, allowPrivateNetwork: boolean, lookupHost?: HostLookup): Promise<void>;
/** 下载结果必须与 baseUrl 同源，拒绝 userinfo，并遵循字面私网策略 */
export declare function assertSameOriginDownload(audioUrl: string, baseOrigin: string, allowPrivateNetwork: boolean): URL;
//# sourceMappingURL=network-policy.d.ts.map