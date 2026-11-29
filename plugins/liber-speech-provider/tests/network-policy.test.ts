import { describe, expect, it } from "vitest";
import {
  assertLiteralUrlAllowedByPrivateNetworkPolicy,
  assertSameOriginDownload,
  assertUrlAllowedByPrivateNetworkPolicy,
  isPrivateOrLoopbackAddress,
  isPrivateOrLoopbackHostname,
} from "../src/client/network-policy.js";
import { isLiberSpeechError } from "../src/client/errors.js";

describe("network-policy", () => {
  // 下列 10.0.0.5 仅为 RFC1918 私网策略样例，不是产品默认后端地址。
  it("识别私网与回环", () => {
    expect(isPrivateOrLoopbackHostname("10.0.0.5")).toBe(true);
    expect(isPrivateOrLoopbackHostname("192.168.1.1")).toBe(true);
    expect(isPrivateOrLoopbackHostname("127.0.0.1")).toBe(true);
    expect(isPrivateOrLoopbackHostname("localhost")).toBe(true);
    expect(isPrivateOrLoopbackHostname("example.com")).toBe(false);
    expect(isPrivateOrLoopbackHostname("8.8.8.8")).toBe(false);
  });

  it("allowPrivateNetwork=true 放行 10.0.0.5（RFC1918 私网样例，非默认后端）", () => {
    expect(() =>
      assertLiteralUrlAllowedByPrivateNetworkPolicy(
        "http://10.0.0.5:5555/api/v1/health",
        true,
      ),
    ).not.toThrow();
  });

  it("allowPrivateNetwork=false 拦截私网", () => {
    try {
      assertLiteralUrlAllowedByPrivateNetworkPolicy("http://10.0.0.5:5555/", false);
      expect.fail("should throw");
    } catch (err) {
      expect(isLiberSpeechError(err)).toBe(true);
      expect((err as { code: string }).code).toBe("VALIDATION_FAILED");
    }
  });

  it("拒绝非 http/https", () => {
    expect(() =>
      assertLiteralUrlAllowedByPrivateNetworkPolicy("file:///tmp/x", true),
    ).toThrow(/http\/https/);
  });

  it("识别解析后的私网 IP（含 IPv4-mapped IPv6）", () => {
    expect(isPrivateOrLoopbackAddress("127.0.0.1")).toBe(true);
    expect(isPrivateOrLoopbackAddress("::1")).toBe(true);
    expect(isPrivateOrLoopbackAddress("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrLoopbackAddress("::ffff:7f00:1")).toBe(true);
    expect(isPrivateOrLoopbackAddress("::ffff:10.0.0.1")).toBe(true);
    expect(isPrivateOrLoopbackAddress("8.8.8.8")).toBe(false);
    expect(isPrivateOrLoopbackAddress("::ffff:8.8.8.8")).toBe(false);
    expect(isPrivateOrLoopbackAddress("2001:4860:4860::8888")).toBe(false);
  });

  it("allowPrivateNetwork=false 时拒绝解析到私网的域名", async () => {
    await expect(
      assertUrlAllowedByPrivateNetworkPolicy(
        "https://ssrf.example/",
        false,
        async () => ["127.0.0.1"],
      ),
    ).rejects.toThrow(/解析到私网/);
  });

  it("allowPrivateNetwork=false 时公网解析放行", async () => {
    await expect(
      assertUrlAllowedByPrivateNetworkPolicy(
        "https://api.example/",
        false,
        async () => ["8.8.8.8"],
      ),
    ).resolves.toBeUndefined();
  });

  it("allowPrivateNetwork=false 时 DNS 失败则拒绝（失败关闭）", async () => {
    await expect(
      assertUrlAllowedByPrivateNetworkPolicy(
        "https://no-such-host.example/",
        false,
        async () => {
          throw new Error("ENOTFOUND");
        },
      ),
    ).rejects.toThrow(/无法解析主机/);
  });

  it("同源下载放行，跨源拒绝", () => {
    const ok = assertSameOriginDownload(
      "/api/v1/results/a.ogg",
      "http://10.0.0.5:5555",
      true,
    );
    expect(ok.origin).toBe("http://10.0.0.5:5555");

    expect(() =>
      assertSameOriginDownload(
        "http://evil.example/steal.ogg",
        "http://10.0.0.5:5555",
        true,
      ),
    ).toThrow(/跨源/);
  });

  it("拒绝含 userinfo 的 audio_url", () => {
    expect(() =>
      assertSameOriginDownload(
        "http://user:pass@10.0.0.5:5555/api/v1/results/a.ogg",
        "http://10.0.0.5:5555",
        true,
      ),
    ).toThrow(/userinfo/);
  });

  it("assertSameOriginDownload 遵循 allowPrivateNetwork=false", () => {
    expect(() =>
      assertSameOriginDownload(
        "/api/v1/results/a.ogg",
        "http://10.0.0.5:5555",
        false,
      ),
    ).toThrow(/私网/);
  });
});
