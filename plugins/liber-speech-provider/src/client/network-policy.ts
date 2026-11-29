import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { createLiberError } from "./errors.js";

/** 跟随 redirect 的上限，防止无限跳转 */
export const MAX_FETCH_REDIRECTS = 3;

/** 可注入的 DNS 解析，单测用；默认 dns.lookup(all) */
export type HostLookup = (hostname: string) => Promise<string[]>;

async function defaultLookupHost(hostname: string): Promise<string[]> {
  const records = await lookup(hostname, { all: true, verbatim: true });
  return records.map((r) => r.address);
}

/** 用 BlockList 结构判定，覆盖 ::ffff: 映射与压缩/十六进制写法 */
const PRIVATE_BLOCK_LIST = (() => {
  const list = new BlockList();
  list.addSubnet("0.0.0.0", 8, "ipv4");
  list.addSubnet("10.0.0.0", 8, "ipv4");
  list.addSubnet("127.0.0.0", 8, "ipv4");
  list.addSubnet("169.254.0.0", 16, "ipv4");
  list.addSubnet("172.16.0.0", 12, "ipv4");
  list.addSubnet("192.168.0.0", 16, "ipv4");
  list.addSubnet("100.64.0.0", 10, "ipv4");
  list.addSubnet("::", 128, "ipv6");
  list.addSubnet("::1", 128, "ipv6");
  list.addSubnet("fc00::", 7, "ipv6");
  list.addSubnet("fe80::", 10, "ipv6");
  return list;
})();

/** 判断字面 IP（v4/v6，含 IPv4-mapped IPv6）是否为私网 / 回环 / 链路本地 */
export function isPrivateOrLoopbackAddress(ip: string): boolean {
  const host = ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const kind = isIP(host);
  if (kind === 4) return PRIVATE_BLOCK_LIST.check(host, "ipv4");
  if (kind === 6) return PRIVATE_BLOCK_LIST.check(host, "ipv6");
  return true;
}

/**
 * 判断主机名是否为私网 / 回环 / 链路本地 / 未指定地址。
 * 仅基于字面 hostname（不做 DNS）。
 */
export function isPrivateOrLoopbackHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (host === "localhost" || host === "localhost.localdomain") return true;
  if (host === "::1" || host === "[::1]" || host === "0.0.0.0" || host === "::")
    return true;

  const v6 = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
  if (v6.includes(":")) {
    return isPrivateOrLoopbackAddress(v6);
  }

  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
    return isPrivateOrLoopbackAddress(host);
  }
  // 无点单标签主机名按私网侧信任边界处理
  if (!host.includes(".")) return true;
  return false;
}

function parseHttpUrl(url: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw createLiberError("VALIDATION_FAILED", `非法 URL: ${url}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw createLiberError(
      "VALIDATION_FAILED",
      `仅允许 http/https，拒绝协议 ${parsed.protocol}`,
    );
  }
  return parsed;
}

function rejectPrivateHost(host: string): never {
  throw createLiberError(
    "VALIDATION_FAILED",
    `私网/回环目标被策略拒绝（allowPrivateNetwork=false）: ${host}`,
    { hostname: host, allowPrivateNetwork: false },
  );
}

/**
 * 仅校验字面 hostname / IP（配置解析、构造期使用，避免同步路径打 DNS）。
 */
export function assertLiteralUrlAllowedByPrivateNetworkPolicy(
  url: string,
  allowPrivateNetwork: boolean,
): void {
  const parsed = parseHttpUrl(url);
  const host = parsed.hostname;
  if (!allowPrivateNetwork && isPrivateOrLoopbackHostname(host)) {
    rejectPrivateHost(host);
  }
}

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
export async function resolveUrlForPrivateNetworkPolicy(
  url: string,
  allowPrivateNetwork: boolean,
  lookupHost?: HostLookup,
): Promise<ResolvedNetworkTarget> {
  const parsed = parseHttpUrl(url);
  const host = parsed.hostname;
  if (allowPrivateNetwork) {
    return { hostname: host, pinnedAddresses: null };
  }
  if (isPrivateOrLoopbackHostname(host)) {
    rejectPrivateHost(host);
  }
  if (isIP(host)) {
    return { hostname: host, pinnedAddresses: [host] };
  }

  const resolve = lookupHost ?? defaultLookupHost;
  let addresses: string[];
  try {
    addresses = await resolve(host);
  } catch {
    throw createLiberError(
      "VALIDATION_FAILED",
      `无法解析主机（allowPrivateNetwork=false）: ${host}`,
      { hostname: host, allowPrivateNetwork: false },
    );
  }
  if (!addresses.length) {
    throw createLiberError(
      "VALIDATION_FAILED",
      `主机未解析到任何地址（allowPrivateNetwork=false）: ${host}`,
      { hostname: host, allowPrivateNetwork: false },
    );
  }
  for (const addr of addresses) {
    if (isPrivateOrLoopbackAddress(addr) || isPrivateOrLoopbackHostname(addr)) {
      throw createLiberError(
        "VALIDATION_FAILED",
        `域名解析到私网/回环地址被策略拒绝（allowPrivateNetwork=false）: ${host} → ${addr}`,
        { hostname: host, address: addr, allowPrivateNetwork: false },
      );
    }
  }
  return { hostname: host, pinnedAddresses: addresses };
}

/**
 * 按 allowPrivateNetwork 校验目标 URL：字面主机 + DNS 解析后的全部 IP。
 * redirect 每一跳都应调用本函数。
 */
export async function assertUrlAllowedByPrivateNetworkPolicy(
  url: string,
  allowPrivateNetwork: boolean,
  lookupHost?: HostLookup,
): Promise<void> {
  await resolveUrlForPrivateNetworkPolicy(url, allowPrivateNetwork, lookupHost);
}

/** 下载结果必须与 baseUrl 同源，拒绝 userinfo，并遵循字面私网策略 */
export function assertSameOriginDownload(
  audioUrl: string,
  baseOrigin: string,
  allowPrivateNetwork: boolean,
): URL {
  let absolute: URL;
  try {
    absolute = new URL(audioUrl, baseOrigin);
  } catch {
    throw createLiberError("DOWNLOAD_FAILED", `非法 audio_url: ${audioUrl}`);
  }
  if (absolute.username || absolute.password) {
    throw createLiberError(
      "DOWNLOAD_FAILED",
      "拒绝含 userinfo 的 audio_url（防止凭据走私）",
    );
  }
  const base = new URL(baseOrigin);
  if (absolute.origin !== base.origin) {
    throw createLiberError(
      "DOWNLOAD_FAILED",
      `拒绝跨源下载（要求同源 ${base.origin}，实际 ${absolute.origin}）`,
      { requiredOrigin: base.origin, actualOrigin: absolute.origin },
    );
  }
  assertLiteralUrlAllowedByPrivateNetworkPolicy(
    absolute.toString(),
    allowPrivateNetwork,
  );
  return absolute;
}
