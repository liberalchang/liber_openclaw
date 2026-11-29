import { describe, expect, it } from "vitest";
import { createPinnedLookup } from "../src/comfy/pinned-fetch.js";
import { resolveUrlForPrivateNetworkPolicy } from "../src/comfy/network-policy.js";

function lookupAsync(
  lookup: ReturnType<typeof createPinnedLookup>,
  host: string,
  family = 4,
): Promise<{ address: string; family: number }> {
  return new Promise((resolve, reject) => {
    lookup(host, { family }, (err, address, fam) => {
      if (err) reject(err);
      else resolve({ address, family: fam });
    });
  });
}

describe("pinned-fetch", () => {
  it("resolveUrl 返回可钉死的公网地址", async () => {
    const target = await resolveUrlForPrivateNetworkPolicy(
      "https://api.example/prompt",
      false,
      async () => ["8.8.8.8"],
    );
    expect(target.hostname).toBe("api.example");
    expect(target.pinnedAddresses).toEqual(["8.8.8.8"]);
  });

  it("校验阶段拒绝解析到私网的主机", async () => {
    await expect(
      resolveUrlForPrivateNetworkPolicy("https://evil.example/", false, async () => [
        "192.168.1.10",
      ]),
    ).rejects.toThrow(/解析到私网/);
  });

  it("连接 lookup 钉死已校验 IP，二次解析无法换成私网", async () => {
    const lookup = createPinnedLookup("api.example", ["1.1.1.1"]);
    expect(await lookupAsync(lookup, "api.example")).toEqual({
      address: "1.1.1.1",
      family: 4,
    });
    expect((await lookupAsync(lookup, "api.example")).address).toBe("1.1.1.1");
    await expect(lookupAsync(lookup, "internal.example")).rejects.toThrow(/未钉死主机/);
  });
});
