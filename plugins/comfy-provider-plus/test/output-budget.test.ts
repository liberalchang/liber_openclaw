import { describe, expect, it, vi } from "vitest";
import {
  ComfyClient,
  type ComfyClientOptions,
} from "../src/comfy/client.js";

function makeClient(overrides: Partial<ComfyClientOptions> = {}): ComfyClient {
  const neverFetch = vi.fn(async () => {
    throw new Error("network must not be called");
  });
  return new ComfyClient({
    baseUrl: "http://example.invalid",
    timeoutMs: 600_000,
    pollIntervalMs: 100,
    maxUploadBytes: 1024,
    fetchImpl: neverFetch as unknown as typeof fetch,
    ...overrides,
  });
}

const PNG6 = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x00]);

const twoOutputs = {
  outputs: {
    "9": {
      images: [{ filename: "a.png" }, { filename: "b.png" }],
    },
  },
};

describe("output-budget", () => {
  it("重复描述符在下载前被拒绝", () => {
    const fetchImpl = vi.fn();
    const client = makeClient({
      maxOutputImages: 2,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const history = {
      outputs: {
        "9": {
          images: [{ filename: "same.png" }, { filename: "same.png" }],
        },
      },
    };
    expect(() => client.extractImages(history, "9", "images")).toThrow(/重复描述符/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("输出数量超过能力上限时在下载前拒绝", () => {
    const fetchImpl = vi.fn();
    const client = makeClient({ fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(() => client.extractImages(twoOutputs, "9", "images")).toThrow(/超过上限/);
    try {
      client.extractImages(twoOutputs, "9", "images");
      expect.unreachable();
    } catch (err) {
      expect((err as { code?: string }).code).toBe("EXECUTION_FAILED");
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("畸形描述符被拒绝（非对象 / 字段类型错误 / 缺少 filename）", () => {
    const client = makeClient({ maxOutputImages: 2 });
    expect(() =>
      client.extractImages({ outputs: { "9": { images: ["nope"] } } }, "9", "images"),
    ).toThrow(/不是对象/);
    expect(() =>
      client.extractImages(
        { outputs: { "9": { images: [{ filename: 123 }] } } },
        "9",
        "images",
      ),
    ).toThrow(/不是字符串/);
    expect(() =>
      client.extractImages(
        { outputs: { "9": { images: [{ subfolder: "x" }] } } },
        "9",
        "images",
      ),
    ).toThrow(/缺少 filename/);
  });

  it("多个响应各自合法但累计超过字节预算时中止", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(PNG6, {
          status: 200,
          headers: { "content-length": "6", "content-type": "image/png" },
        }),
    );
    const client = makeClient({
      maxOutputImages: 2,
      maxResponseBytes: 10,
      maxTotalDownloadBytes: 10,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const files = client.extractImages(twoOutputs, "9", "images");
    expect(files).toHaveLength(2);
    await expect(client.downloadOutputs(files)).rejects.toMatchObject({
      code: "EXECUTION_FAILED",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("无 Content-Length 的流式响应超预算时取消流", async () => {
    let canceled = false;
    let calls = 0;
    const fetchImpl = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(PNG6, { status: 200 });
      }
      return new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new Uint8Array(8));
          },
          cancel() {
            canceled = true;
          },
        }),
        { status: 200 },
      );
    });
    const client = makeClient({
      maxOutputImages: 2,
      maxResponseBytes: 10,
      maxTotalDownloadBytes: 10,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const files = client.extractImages(twoOutputs, "9", "images");
    await expect(client.downloadOutputs(files)).rejects.toMatchObject({
      code: "EXECUTION_FAILED",
    });
    expect(canceled).toBe(true);
    expect(calls).toBe(2);
  });

  it("操作级 deadline 到点后不再发起下载", async () => {
    let now = 0;
    const fetchImpl = vi.fn();
    const client = makeClient({
      timeoutMs: 1_000,
      now: () => now,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const files = client.extractImages(
      { outputs: { "9": { images: [{ filename: "a.png" }] } } },
      "9",
      "images",
    );
    now = 1_001;
    await expect(client.downloadOutputs(files)).rejects.toMatchObject({
      code: "EXECUTION_TIMEOUT",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("下载中途被宿主取消时立即中止", async () => {
    const ac = new AbortController();
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new Uint8Array(4));
            },
            pull(controller) {
              ac.abort();
              controller.error(
                Object.assign(new Error("aborted"), { name: "AbortError" }),
              );
            },
          }),
          { status: 200 },
        ),
    );
    const client = makeClient({
      signal: ac.signal,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const files = client.extractImages(
      { outputs: { "9": { images: [{ filename: "a.png" }] } } },
      "9",
      "images",
    );
    await expect(client.downloadOutputs(files)).rejects.toMatchObject({
      code: "EXECUTION_TIMEOUT",
    });
    expect(ac.signal.aborted).toBe(true);
  });

  it("下载内容不是受支持的图片时拒绝（防御纵深）", async () => {
    const client = makeClient({
      fetchImpl: (async () =>
        new Response("not-an-image", { status: 200 })) as unknown as typeof fetch,
    });
    await expect(
      client.downloadOutput({ filename: "fake.png", type: "output" }),
    ).rejects.toMatchObject({
      code: "EXECUTION_FAILED",
      message: expect.stringMatching(/魔数/),
    });
  });
});
