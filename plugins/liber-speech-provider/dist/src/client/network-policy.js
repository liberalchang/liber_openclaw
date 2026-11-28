import { createLiberError } from "./errors.js";
/** 跟随 redirect 的上限，防止无限跳转 */
export const MAX_FETCH_REDIRECTS = 3;
/**
 * 判断主机名是否为私网 / 回环 / 链路本地 / 未指定地址。
 * 仅基于字面 hostname（不做 DNS），供 allowPrivateNetwork 策略使用。
 */
export function isPrivateOrLoopbackHostname(hostname) {
    const host = hostname.trim().toLowerCase().replace(/\.$/, "");
    if (!host)
        return true;
    if (host === "localhost" || host === "localhost.localdomain")
        return true;
    if (host === "::1" || host === "[::1]" || host === "0.0.0.0" || host === "::")
        return true;
    const v6 = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
    if (v6.includes(":")) {
        if (v6 === "::1" || v6 === "::")
            return true;
        if (/^fe[89ab][0-9a-f]{2}:/i.test(v6) || /^f[cd][0-9a-f]{2}:/i.test(v6))
            return true;
        const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(v6);
        if (mapped)
            return isPrivateIpv4(mapped[1]);
        return false;
    }
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
        return isPrivateIpv4(host);
    }
    // 无点单标签主机名按私网侧信任边界处理
    if (!host.includes("."))
        return true;
    return false;
}
function isPrivateIpv4(ip) {
    const parts = ip.split(".").map((p) => Number(p));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
        return true;
    }
    const [a, b] = parts;
    if (a === 10)
        return true;
    if (a === 127)
        return true;
    if (a === 0)
        return true;
    if (a === 169 && b === 254)
        return true;
    if (a === 172 && b >= 16 && b <= 31)
        return true;
    if (a === 192 && b === 168)
        return true;
    if (a === 100 && b >= 64 && b <= 127)
        return true;
    return false;
}
/** 按 allowPrivateNetwork 校验目标 URL（含 redirect 最终主机） */
export function assertUrlAllowedByPrivateNetworkPolicy(url, allowPrivateNetwork) {
    let parsed;
    try {
        parsed = new URL(url);
    }
    catch {
        throw createLiberError("VALIDATION_FAILED", `非法 URL: ${url}`);
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw createLiberError("VALIDATION_FAILED", `仅允许 http/https，拒绝协议 ${parsed.protocol}`);
    }
    const host = parsed.hostname;
    if (!allowPrivateNetwork && isPrivateOrLoopbackHostname(host)) {
        throw createLiberError("VALIDATION_FAILED", `私网/回环目标被策略拒绝（allowPrivateNetwork=false）: ${host}`, { hostname: host, allowPrivateNetwork: false });
    }
}
/** 下载结果必须与 baseUrl 同源，拒绝 userinfo，并遵循私网策略 */
export function assertSameOriginDownload(audioUrl, baseOrigin, allowPrivateNetwork) {
    let absolute;
    try {
        absolute = new URL(audioUrl, baseOrigin);
    }
    catch {
        throw createLiberError("DOWNLOAD_FAILED", `非法 audio_url: ${audioUrl}`);
    }
    if (absolute.username || absolute.password) {
        throw createLiberError("DOWNLOAD_FAILED", "拒绝含 userinfo 的 audio_url（防止凭据走私）");
    }
    const base = new URL(baseOrigin);
    if (absolute.origin !== base.origin) {
        throw createLiberError("DOWNLOAD_FAILED", `拒绝跨源下载（要求同源 ${base.origin}，实际 ${absolute.origin}）`, { requiredOrigin: base.origin, actualOrigin: absolute.origin });
    }
    assertUrlAllowedByPrivateNetworkPolicy(absolute.toString(), allowPrivateNetwork);
    return absolute;
}
//# sourceMappingURL=network-policy.js.map