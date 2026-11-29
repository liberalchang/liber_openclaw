import type { LookupOptions } from "node:dns";
import { isIP } from "node:net";
import { Agent, fetch as undiciFetch } from "undici";
import type { Dispatcher } from "undici";

export type PinnedLookup = (
  hostname: string,
  options: LookupOptions,
  callback: (
    err: NodeJS.ErrnoException | null,
    address: string,
    family: number,
  ) => void,
) => void;

/**
 * 连接层 lookup：只返回已校验 IP，拒绝其它主机名，阻断 DNS rebinding。
 */
export function createPinnedLookup(
  hostname: string,
  pinnedAddresses: readonly string[],
): PinnedLookup {
  const expected = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const addresses = pinnedAddresses
    .map((a) => a.trim().toLowerCase().replace(/^\[|\]$/g, ""))
    .filter(Boolean);

  return (host, options, callback) => {
    const normalized = String(host ?? "")
      .trim()
      .toLowerCase()
      .replace(/^\[|\]$/g, "");
    if (normalized !== expected) {
      callback(new Error(`拒绝未钉死主机的连接 lookup: ${host}`), "", 4);
      return;
    }
    if (!addresses.length) {
      callback(new Error(`主机 ${host} 无已校验地址可连接`), "", 4);
      return;
    }

    const familyOpt = options.family;
    const prefer6 =
      familyOpt === 6 || familyOpt === "IPv6";
    const v6 = addresses.filter((a) => isIP(a) === 6);
    const v4 = addresses.filter((a) => isIP(a) === 4);
    const ordered = prefer6 ? [...v6, ...v4] : [...v4, ...v6];
    const allFamily = addresses.filter((a) => isIP(a) === 0);
    const pick = ordered[0] ?? allFamily[0];
    if (!pick) {
      callback(new Error(`主机 ${host} 无可用 IP 族地址`), "", 4);
      return;
    }
    const family = (isIP(pick) || 4) as 4 | 6;
    callback(null, pick, family);
  };
}

/**
 * 创建仅返回已校验 IP 的 undici Agent，连接时不再二次 DNS。
 * Host / SNI 仍使用原始 hostname。
 */
export function createPinnedDispatcher(
  hostname: string,
  pinnedAddresses: readonly string[],
): Agent {
  return new Agent({
    connect: {
      lookup: createPinnedLookup(hostname, pinnedAddresses),
    },
  });
}

/** 用钉死地址发起请求；请求结束后关闭 dispatcher */
export async function fetchWithPinnedAddresses(
  url: string,
  init: RequestInit | undefined,
  hostname: string,
  pinnedAddresses: readonly string[],
): Promise<Response> {
  const dispatcher = createPinnedDispatcher(hostname, pinnedAddresses);
  try {
    return (await undiciFetch(url, {
      ...(init as Record<string, unknown>),
      dispatcher: dispatcher as Dispatcher,
    } as Parameters<typeof undiciFetch>[1])) as unknown as Response;
  } finally {
    await dispatcher.close();
  }
}
