import { describe, expect, it } from "vitest";
import { createPinnedLookup } from "../src/client/pinned-fetch.js";
import { resolveUrlForPrivateNetworkPolicy } from "../src/client/network-policy.js";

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
      "https://api.example/health",
      false,
      async () => ["8.8.8.8", "1.1.1.1"],
    );
    expect(target.hostname).toBe("api.example");
    expect(target.pinnedAddresses).toEqual(["8.8.8.8", "1.1.1.1"]);
  });

  it("校验阶段拒绝解析到私网的主机", async () => {
    await expect(
      resolveUrlForPrivateNetworkPolicy("https://evil.example/", false, async () => [
        "10.0.0.5",
      ]),
    ).rejects.toThrow(/解析到私网/);
  });

  it("连接 lookup 只返回钉死的公网 IP，不接受其它主机", async () => {
    const lookup = createPinnedLookup("api.example", ["8.8.8.8"]);
    const once = await lookupAsync(lookup, "api.example");
    expect(once).toEqual({ address: "8.8.8.8", family: 4 });
    // 再次调用仍钉死原地址，模拟“二次解析想换成私网”也不生效
    const twice = await lookupAsync(lookup, "api.example");
    expect(twice.address).toBe("8.8.8.8");
    await expect(lookupAsync(lookup, "rebinding.example")).rejects.toThrow(/未钉死主机/);
  });
});
