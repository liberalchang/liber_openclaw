import { describe, expect, it, vi } from "vitest";
import {
  ComfyClient,
  type ComfyClientOptions,
} from "../src/comfy/client.js";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function makeClient(overrides: Partial<ComfyClientOptions> = {}): ComfyClient {
  return new ComfyClient({
    baseUrl: "http://backend.example",
    timeoutMs: 600_000,
    pollIntervalMs: 100,
    maxUploadBytes: 1024 * 1024,
    allowPrivateNetwork: true,
    ...overrides,
  });
}

describe("redirect-policy", () => {
  it("默认拒绝跨源重定向（即使允许私网）", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("10.10.12.140")) {
        return new Response(null, {
          status: 302,
          headers: { Location: "http://127.0.0.1:9/secret" },
        });
      }
      return new Response("should-not-reach", { status: 200 });
    });
    const client = makeClient({
      baseUrl: "http://10.10.12.140:8188",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(
      client.downloadOutput({ filename: "a.png", type: "output" }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      message: expect.stringMatching(/跨源重定向目标不在白名单/),
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("同一主机不同端口按跨源处理", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes(":8188")) {
        return new Response(null, {
          status: 302,
          headers: { Location: "http://backend.example:9090/x" },
        });
      }
      return new Response("should-not-reach", { status: 200 });
    });
    const client = makeClient({
      baseUrl: "http://backend.example:8188",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(
      client.downloadOutput({ filename: "a.png", type: "output" }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      message: expect.stringMatching(/跨源重定向目标不在白名单/),
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("同源重定向仍允许", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/view?filename=a.png&subfolder=&type=output")) {
        return new Response(null, {
          status: 302,
          headers: { Location: "/next" },
        });
      }
      return new Response(PNG, { status: 200 });
    });
    const client = makeClient({
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const image = await client.downloadOutput({ filename: "a.png", type: "output" });
    expect(image.buffer.length).toBe(PNG.length);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("白名单 origin 的跨源 GET 重定向可跟随", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith("http://backend.example")) {
        return new Response(null, {
          status: 302,
          headers: { Location: "http://cdn.example/files/a.png" },
        });
      }
      return new Response(PNG, { status: 200 });
    });
    const client = makeClient({
      redirectAllowlist: ["http://cdn.example"],
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const image = await client.downloadOutput({ filename: "a.png", type: "output" });
    expect(image.buffer.length).toBe(PNG.length);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(String(fetchImpl.mock.calls[1]?.[0])).toContain("cdn.example");
  });

  it("写请求即使命中白名单也禁止跨源（含 307 重放）", async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response(null, {
        status: 307,
        headers: { Location: "http://cdn.example/x" },
      });
    });
    const client = makeClient({
      redirectAllowlist: ["http://cdn.example"],
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(
      client.submitPrompt({ "1": { class_type: "X", inputs: {} } }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      message: expect.stringMatching(/写请求禁止跨源重定向/),
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("上传请求禁止跨源重定向", async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response(null, {
        status: 308,
        headers: { Location: "http://cdn.example/upload" },
      });
    });
    const client = makeClient({
      redirectAllowlist: ["http://cdn.example"],
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(
      client.uploadImages([{ buffer: Buffer.from(PNG), mimeType: "image/png", fileName: "a.png" }]),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      message: expect.stringMatching(/写请求禁止跨源重定向/),
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("拒绝 HTTPS→HTTP 降级重定向", async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response(null, {
        status: 302,
        headers: { Location: "http://secure.example/downgrade" },
      });
    });
    const client = makeClient({
      baseUrl: "https://secure.example",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(
      client.downloadOutput({ filename: "a.png", type: "output" }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      message: expect.stringMatching(/HTTPS→HTTP 降级/),
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("非法白名单 origin 在构造期被拒绝", () => {
    expect(() => makeClient({ redirectAllowlist: ["not a url"] })).toThrow(
      /非法重定向白名单/,
    );
  });
});
