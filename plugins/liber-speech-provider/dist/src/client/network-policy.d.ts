/** 跟随 redirect 的上限，防止无限跳转 */
export declare const MAX_FETCH_REDIRECTS = 3;
/**
 * 判断主机名是否为私网 / 回环 / 链路本地 / 未指定地址。
 * 仅基于字面 hostname（不做 DNS），供 allowPrivateNetwork 策略使用。
 */
export declare function isPrivateOrLoopbackHostname(hostname: string): boolean;
/** 按 allowPrivateNetwork 校验目标 URL（含 redirect 最终主机） */
export declare function assertUrlAllowedByPrivateNetworkPolicy(url: string, allowPrivateNetwork: boolean): void;
/** 下载结果必须与 baseUrl 同源，拒绝 userinfo，并遵循私网策略 */
export declare function assertSameOriginDownload(audioUrl: string, baseOrigin: string, allowPrivateNetwork: boolean): URL;
//# sourceMappingURL=network-policy.d.ts.map