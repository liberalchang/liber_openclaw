import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { createComfyError } from "./errors.js";

/** 跟随 redirect 的上限，防止无限跳转 */
export const MAX_FETCH_REDIRECTS = 3;

/** 可注入的 DNS 解析，单测用；默认 dns.lookup(all) */
export type HostLookup = (hostname: string) => Promise<string[]>;

async function defaultLookupHost(hostname: string): Promise<string[]> {
  const records = await lookup(hostname, { all: true, verbatim: true });
  return records.map((r) => r.address);
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 169 && b === 254) return true; // 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  return false;
}

function isPrivateIpv6(v6: string): boolean {
  if (v6 === "::1" || v6 === "::") return true;
  if (/^fe[89ab][0-9a-f]{2}:/i.test(v6) || /^f[cd][0-9a-f]{2}:/i.test(v6)) return true;
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(v6);
  if (mapped) return isPrivateIpv4(mapped[1]!);
  return false;
}

/** 判断字面 IP 是否为私网 / 回环 / 链路本地 */
export function isPrivateOrLoopbackAddress(ip: string): boolean {
  const host = ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const kind = isIP(host);
  if (kind === 4) return isPrivateIpv4(host);
  if (kind === 6) return isPrivateIpv6(host);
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
  if (host === "::1" || host === "[::1]" || host === "0.0.0.0" || host === "::") return true;

  const v6 = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
  if (v6.includes(":")) {
    return isPrivateIpv6(v6);
  }

  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
    return isPrivateIpv4(host);
  }

  // 无点单标签主机名（Compose 服务名等）按私网侧信任边界处理
  if (!host.includes(".")) return true;

  return false;
}

function parseHttpUrl(url: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw createComfyError("VALIDATION_FAILED", `非法 URL: ${url}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw createComfyError(
      "VALIDATION_FAILED",
      `仅允许 http/https，拒绝协议 ${parsed.protocol}`,
    );
  }
  return parsed;
}

function rejectPrivateHost(host: string): never {
  throw createComfyError(
    "VALIDATION_FAILED",
    `私网/回环目标被策略拒绝（allowPrivateNetwork=false）: ${host}`,
    { hostname: host, allowPrivateNetwork: false },
  );
}

/** 仅校验字面 hostname / IP（构造期使用，避免同步路径打 DNS） */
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
    throw createComfyError(
      "VALIDATION_FAILED",
      `无法解析主机（allowPrivateNetwork=false）: ${host}`,
      { hostname: host, allowPrivateNetwork: false },
    );
  }
  if (!addresses.length) {
    throw createComfyError(
      "VALIDATION_FAILED",
      `主机未解析到任何地址（allowPrivateNetwork=false）: ${host}`,
      { hostname: host, allowPrivateNetwork: false },
    );
  }
  for (const addr of addresses) {
    if (isPrivateOrLoopbackAddress(addr) || isPrivateOrLoopbackHostname(addr)) {
      throw createComfyError(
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
