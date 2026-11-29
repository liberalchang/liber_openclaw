import { createLiberError, classifyFetchFailure, isLiberSpeechError } from "./errors.js";
import {
  assertLiteralUrlAllowedByPrivateNetworkPolicy,
  assertSameOriginDownload,
  assertUrlAllowedByPrivateNetworkPolicy,
  MAX_FETCH_REDIRECTS,
  resolveUrlForPrivateNetworkPolicy,
  type HostLookup,
} from "./network-policy.js";
import { fetchWithPinnedAddresses } from "./pinned-fetch.js";
import type {
  AsrResult,
  LiberSpeechConfig,
  LiberTtsFormat,
  ModelsCatalog,
  TtsResult,
} from "../types.js";

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const VERSION_CACHE_TTL_MS = 5 * 60_000;
type VersionCacheEntry = { version: "v1" | "v2"; expiresAt: number };
const VERSION_CACHE = new Map<string, VersionCacheEntry>();
const MAX_RESPONSE_BYTES = 50 * 1024 * 1024;

type GuardedFetchInit = RequestInit & {
  /** 下载等场景强制全程同源；缺省时：带 Authorization 的请求跨源 redirect 一律拒绝 */
  requireSameOrigin?: boolean;
};

type FetchHeaders = RequestInit["headers"];

function headersHaveAuthorization(headers: FetchHeaders | undefined): boolean {
  if (!headers) return false;
  if (typeof Headers !== "undefined" && headers instanceof Headers) {
    return Boolean(headers.get("authorization"));
  }
  if (Array.isArray(headers)) {
    return headers.some((pair) => String(pair[0] ?? "").toLowerCase() === "authorization");
  }
  return Object.keys(headers as Record<string, string>).some(
    (k) => k.toLowerCase() === "authorization",
  );
}

function stripAuthorizationHeader(headers: FetchHeaders | undefined): FetchHeaders | undefined {
  if (!headers) return headers;
  if (typeof Headers !== "undefined" && headers instanceof Headers) {
    const next = new Headers(headers);
    next.delete("authorization");
    return next;
  }
  if (Array.isArray(headers)) {
    return headers.filter(
      (pair) => String(pair[0] ?? "").toLowerCase() !== "authorization",
    );
  }
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers as Record<string, string>)) {
    if (k.toLowerCase() === "authorization") continue;
    next[k] = String(v);
  }
  return next;
}

type PromptCacheEntry = {
  fileId: string;
  path: string;
  mtimeMs: number;
  expiresAt: number;
};

export type SpeechClientDeps = {
  fetchImpl?: typeof fetch;
  now?: () => number;
  readFile?: (path: string) => Promise<{ buffer: Buffer; mtimeMs: number } | null>;
  /** 注入 DNS 解析（默认 node:dns lookup all），便于单测 SSRF 场景 */
  lookupHost?: HostLookup;
};

export class LiberSpeechClient {
  readonly config: LiberSpeechConfig;
  private readonly fetchImpl: typeof fetch;
  /** 单测注入 fetch 时不强制 undici 钉死，避免绕过 mock */
  private readonly hasCustomFetch: boolean;
  private readonly now: () => number;
  private readonly readFile: SpeechClientDeps["readFile"];
  private readonly lookupHost?: HostLookup;
  private readonly promptCache = new Map<string, PromptCacheEntry>();
  private readonly baseOrigin: string;

  constructor(config: LiberSpeechConfig, deps: SpeechClientDeps = {}) {
    this.config = config;
    this.hasCustomFetch = Boolean(deps.fetchImpl);
    this.fetchImpl = deps.fetchImpl ?? fetch;
    this.now = deps.now ?? Date.now;
    this.readFile = deps.readFile;
    this.lookupHost = deps.lookupHost;
    assertLiteralUrlAllowedByPrivateNetworkPolicy(
      config.baseUrl,
      config.allowPrivateNetwork,
    );
    this.baseOrigin = new URL(config.baseUrl).origin;
  }

  private authHeaders(): Record<string, string> {
    if (!this.config.apiKey) return {};
    return { Authorization: `Bearer ${this.config.apiKey}` };
  }

  private secrets(): readonly string[] {
    return this.config.apiKey ? [this.config.apiKey] : [];
  }

  private async guardedFetch(url: string, init?: GuardedFetchInit): Promise<Response> {
    let current = url;
    let redirectCount = 0;
    let method = (init?.method ?? "GET").toUpperCase();
    let body = init?.body;
    let headers = init?.headers;
    const signal = init?.signal;
    const requireSameOrigin =
      init?.requireSameOrigin === true || headersHaveAuthorization(headers);
    const startOrigin = new URL(url).origin;

    while (true) {
      const target = await resolveUrlForPrivateNetworkPolicy(
        current,
        this.config.allowPrivateNetwork,
        this.lookupHost,
      );
      let res: Response;
      try {
        const requestInit: RequestInit = {
          ...init,
          method,
          headers,
          body,
          signal,
          redirect: "manual",
        };
        if (target.pinnedAddresses && !this.hasCustomFetch) {
          // allowPrivateNetwork=false：连接层钉死已校验 IP，避免 fetch 二次 DNS rebinding
          res = await fetchWithPinnedAddresses(
            current,
            requestInit,
            target.hostname,
            target.pinnedAddresses,
          );
        } else {
          res = await this.fetchImpl(current, requestInit);
        }
      } catch (err) {
        throw classifyFetchFailure(
          err,
          `HTTP ${method} ${current}`,
          this.secrets(),
        );
      }

      if (!REDIRECT_STATUSES.has(res.status)) {
        const finalUrl = typeof res.url === "string" && res.url ? res.url : current;
        await assertUrlAllowedByPrivateNetworkPolicy(
          finalUrl,
          this.config.allowPrivateNetwork,
          this.lookupHost,
        );
        return res;
      }

      redirectCount += 1;
      if (redirectCount > MAX_FETCH_REDIRECTS) {
        throw createLiberError(
          "VALIDATION_FAILED",
          `redirect 次数超过上限 ${MAX_FETCH_REDIRECTS}`,
          undefined,
          this.secrets(),
        );
      }
      const location = res.headers.get("location");
      if (!location) {
        throw createLiberError(
          "VALIDATION_FAILED",
          `redirect 响应缺少 Location（HTTP ${res.status}）`,
          undefined,
          this.secrets(),
        );
      }
      const nextUrl = new URL(location, current).toString();
      const nextOrigin = new URL(nextUrl).origin;
      if (requireSameOrigin && nextOrigin !== startOrigin) {
        throw createLiberError(
          "DOWNLOAD_FAILED",
          `拒绝跨源 redirect（${startOrigin} → ${nextOrigin}），已阻止携带凭证`,
          { from: startOrigin, to: nextOrigin },
          this.secrets(),
        );
      }
      // 即便未强制同源，跨源也绝不能继续携带 Authorization
      if (nextOrigin !== startOrigin) {
        headers = stripAuthorizationHeader(headers);
      }
      await assertUrlAllowedByPrivateNetworkPolicy(
        nextUrl,
        this.config.allowPrivateNetwork,
        this.lookupHost,
      );
      if (
        res.status === 303 ||
        ((res.status === 301 || res.status === 302) && method !== "GET" && method !== "HEAD")
      ) {
        method = "GET";
        body = undefined;
      }
      current = nextUrl;
    }
  }

  private async readBodyLimited(res: Response): Promise<Buffer> {
    const declared = res.headers.get("content-length");
    if (declared != null && declared !== "") {
      const n = Number(declared);
      if (Number.isFinite(n) && n > MAX_RESPONSE_BYTES) {
        throw createLiberError(
          "API_ERROR",
          `响应 Content-Length ${n} 超过上限 ${MAX_RESPONSE_BYTES} bytes`,
          undefined,
          this.secrets(),
        );
      }
    }
    if (!res.body || typeof res.body.getReader !== "function") {
      throw createLiberError(
        "API_ERROR",
        "响应体不可流式读取，拒绝整包缓冲",
        undefined,
        this.secrets(),
      );
    }
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > MAX_RESPONSE_BYTES) {
        try {
          await reader.cancel();
        } catch {
          /* ignore */
        }
        throw createLiberError(
          "API_ERROR",
          `响应体超过上限 ${MAX_RESPONSE_BYTES} bytes`,
          { size: total },
          this.secrets(),
        );
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks.map((c) => Buffer.from(c)));
  }

  private async readJson(res: Response): Promise<unknown> {
    const text = (await this.readBodyLimited(res)).toString("utf8");
    try {
      return JSON.parse(text);
    } catch {
      throw createLiberError("API_ERROR", "响应 JSON 解析失败", undefined, this.secrets());
    }
  }

  private async withRetries<T>(
    label: string,
    fn: () => Promise<T>,
    retries = 2,
  ): Promise<T> {
    let delay = 400;
    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastErr = err;
        if (isLiberSpeechError(err) && err.code === "API_ERROR") {
          const status = err.details?.status;
          if (typeof status === "number" && status >= 400 && status < 500) {
            throw err;
          }
        }
        if (attempt >= retries) break;
        await new Promise((r) => setTimeout(r, delay));
        delay *= 2;
      }
    }
    if (isLiberSpeechError(lastErr)) throw lastErr;
    throw classifyFetchFailure(lastErr, label, this.secrets());
  }

  private async assertOk(res: Response, context: string): Promise<void> {
    if (res.ok) return;
    let detail = "";
    try {
      const body = await this.readBodyLimited(res);
      detail = body.toString("utf8").slice(0, 400);
    } catch {
      /* ignore */
    }
    throw createLiberError(
      "API_ERROR",
      `${context} 失败（HTTP ${res.status}）: ${detail}`,
      { status: res.status },
      this.secrets(),
    );
  }

  private cacheVersion(version: "v1" | "v2"): void {
    VERSION_CACHE.set(this.baseOrigin, {
      version,
      expiresAt: this.now() + VERSION_CACHE_TTL_MS,
    });
  }

  async resolveApiVersion(): Promise<"v1" | "v2"> {
    if (this.config.apiVersion === "v1" || this.config.apiVersion === "v2") {
      return this.config.apiVersion;
    }
    const cached = VERSION_CACHE.get(this.baseOrigin);
    if (cached && cached.expiresAt > this.now()) return cached.version;

    try {
      const res = await this.guardedFetch(`${this.baseOrigin}/api/v2/help`, {
        method: "GET",
        headers: this.authHeaders(),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
      if (res.status === 200) {
        this.cacheVersion("v2");
        return "v2";
      }
      // 401/403：路由存在，仅鉴权失败 → 视为 v2，短 TTL 缓存
      if (res.status === 401 || res.status === 403) {
        this.cacheVersion("v2");
        return "v2";
      }
      // 仅 404 判定为无 v2
      if (res.status === 404) {
        this.cacheVersion("v1");
        return "v1";
      }
      // 5xx 等：本次回退 v1，但不污染缓存
      return "v1";
    } catch {
      // 网络瞬断：本次回退，不写缓存
      return "v1";
    }
  }

  /** 测试用：清空版本探测缓存 */
  static clearVersionCache(): void {
    VERSION_CACHE.clear();
  }

  async health(): Promise<unknown> {
    const res = await this.guardedFetch(`${this.baseOrigin}/api/v1/health`, {
      headers: this.authHeaders(),
      signal: AbortSignal.timeout(this.config.timeoutMs),
    });
    await this.assertOk(res, "health");
    return this.readJson(res);
  }

  async listModels(): Promise<ModelsCatalog> {
    const version = await this.resolveApiVersion();
    const res = await this.guardedFetch(`${this.baseOrigin}/api/${version}/models`, {
      headers: this.authHeaders(),
      signal: AbortSignal.timeout(this.config.timeoutMs),
    });
    // v1 models 无需鉴权时可能仍返回 200；失败则试 v1
    if (!res.ok && version === "v2") {
      const fallback = await this.guardedFetch(`${this.baseOrigin}/api/v1/models`, {
        headers: this.authHeaders(),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
      await this.assertOk(fallback, "models");
      return (await this.readJson(fallback)) as ModelsCatalog;
    }
    await this.assertOk(res, "models");
    return (await this.readJson(res)) as ModelsCatalog;
  }

  private async uploadFile(
    buffer: Buffer,
    fileName: string,
    timeoutMs: number,
  ): Promise<string> {
    const form = new FormData();
    form.append(
      "file",
      new Blob([buffer], { type: "application/octet-stream" }),
      fileName,
    );
    const res = await this.withRetries("file upload", async () => {
      const response = await this.guardedFetch(`${this.baseOrigin}/api/v2/files`, {
        method: "POST",
        headers: this.authHeaders(),
        body: form,
        signal: AbortSignal.timeout(timeoutMs),
      });
      await this.assertOk(response, "file upload");
      return response;
    });
    const json = (await this.readJson(res)) as { file_id?: string };
    if (!json.file_id?.trim()) {
      throw createLiberError("API_ERROR", "file upload 未返回 file_id", undefined, this.secrets());
    }
    return json.file_id.trim();
  }

  private deleteFileAsync(fileId: string): void {
    void this.guardedFetch(`${this.baseOrigin}/api/v2/files/${encodeURIComponent(fileId)}`, {
      method: "DELETE",
      headers: this.authHeaders(),
      signal: AbortSignal.timeout(this.config.timeoutMs),
    }).catch(() => {
      /* 清理失败不阻塞 */
    });
  }

  async transcribeAudio(opts: {
    buffer: Buffer;
    fileName: string;
    language?: string;
    model?: string;
    mode?: "v1-single-rtt" | "v2" | "auto";
    timeoutMs?: number;
  }): Promise<AsrResult> {
    if (!opts.buffer?.length) {
      throw createLiberError("EMPTY_AUDIO", "音频缓冲区为空", undefined, this.secrets());
    }
    const timeoutMs = opts.timeoutMs ?? this.config.asrTimeoutMs;
    const language = opts.language ?? this.config.asrLanguage;
    const model =
      opts.model && opts.model !== "default" ? opts.model : undefined;

    const mode =
      opts.mode ??
      (this.config.realtimeApiMode === "v1-single-rtt" ? "v1-single-rtt" : "auto");

    if (mode === "v1-single-rtt") {
      return this.transcribeV1(opts.buffer, opts.fileName, language, model, timeoutMs);
    }

    const version = mode === "v2" ? "v2" : await this.resolveApiVersion();
    if (version === "v1") {
      return this.transcribeV1(opts.buffer, opts.fileName, language, model, timeoutMs);
    }
    return this.transcribeV2(opts.buffer, opts.fileName, language, model, timeoutMs);
  }

  private async transcribeV1(
    buffer: Buffer,
    fileName: string,
    language: string,
    model: string | undefined,
    timeoutMs: number,
  ): Promise<AsrResult> {
    const form = new FormData();
    form.append("file", new Blob([buffer]), fileName);
    form.append("language", language);
    form.append("task", "transcribe");
    if (model) form.append("model", model);

    const res = await this.withRetries("asr v1", async () => {
      const response = await this.guardedFetch(
        `${this.baseOrigin}/api/v1/asr/transcribe`,
        {
          method: "POST",
          headers: this.authHeaders(),
          body: form,
          signal: AbortSignal.timeout(timeoutMs),
        },
      );
      await this.assertOk(response, "asr v1");
      return response;
    });
    const json = (await this.readJson(res)) as {
      text?: string;
      model?: string;
      language?: string;
    };
    return {
      text: typeof json.text === "string" ? json.text.trim() : "",
      model: json.model,
      language: json.language,
    };
  }

  private async transcribeV2(
    buffer: Buffer,
    fileName: string,
    language: string,
    model: string | undefined,
    timeoutMs: number,
  ): Promise<AsrResult> {
    const fileId = await this.uploadFile(buffer, fileName, timeoutMs);
    try {
      const body: Record<string, unknown> = {
        file_id: fileId,
        language,
        task: "transcribe",
        response_format: "json",
      };
      if (model) body.model = model;

      const res = await this.withRetries("asr v2", async () => {
        const response = await this.guardedFetch(
          `${this.baseOrigin}/api/v2/asr/transcribe`,
          {
            method: "POST",
            headers: {
              ...this.authHeaders(),
              "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(timeoutMs),
          },
        );
        await this.assertOk(response, "asr v2");
        return response;
      });
      const json = (await this.readJson(res)) as {
        text?: string;
        model?: string;
        language?: string;
      };
      return {
        text: typeof json.text === "string" ? json.text.trim() : "",
        model: json.model,
        language: json.language,
      };
    } finally {
      this.deleteFileAsync(fileId);
    }
  }

  private needsV2Tts(opts: {
    promptFileId?: string;
    speed?: number;
    exaggeration?: number;
    cfgWeight?: number;
    normalizeLoudness?: boolean;
  }): boolean {
    if (this.config.apiVersion === "v2") return true;
    if (this.config.apiVersion === "v1") return false;
    return Boolean(
      opts.promptFileId ||
        opts.speed != null ||
        opts.exaggeration != null ||
        opts.cfgWeight != null ||
        opts.normalizeLoudness,
    );
  }

  async synthesize(opts: {
    text: string;
    format: LiberTtsFormat;
    model?: string;
    language?: string;
    timeoutMs?: number;
    promptFileId?: string;
    speed?: number;
    exaggeration?: number;
    cfgWeight?: number;
    normalizeLoudness?: boolean;
    targetLufs?: number;
  }): Promise<TtsResult> {
    const text = opts.text.trim();
    if (!text) {
      throw createLiberError("VALIDATION_FAILED", "合成文本为空", undefined, this.secrets());
    }
    const timeoutMs = opts.timeoutMs ?? this.config.ttsTimeoutMs;
    const model = opts.model ?? this.config.ttsModel;
    const language = opts.language ?? this.config.ttsLanguage;
    const preferV2 = this.needsV2Tts(opts);
    const version = preferV2
      ? (await this.resolveApiVersion()) === "v1" && this.config.apiVersion !== "v2"
        ? "v1"
        : "v2"
      : "v1";

    // 若强制需要 v2 能力但探测为 v1，降级到无高级参数的 v1
    const useV2 = version === "v2" && (preferV2 || this.config.apiVersion !== "v1");

    if (useV2 && (await this.resolveApiVersion()) === "v2") {
      return this.synthesizeV2({
        text,
        format: opts.format,
        model,
        language,
        timeoutMs,
        promptFileId: opts.promptFileId,
        speed: opts.speed ?? this.config.ttsSpeed,
        exaggeration: opts.exaggeration ?? this.config.ttsExaggeration,
        cfgWeight: opts.cfgWeight ?? this.config.ttsCfgWeight,
        normalizeLoudness: opts.normalizeLoudness ?? this.config.normalizeLoudness,
        targetLufs: opts.targetLufs ?? this.config.targetLufs,
      });
    }

    return this.synthesizeV1({
      text,
      format: opts.format,
      model,
      language,
      timeoutMs,
    });
  }

  private async synthesizeV1(opts: {
    text: string;
    format: LiberTtsFormat;
    model: string;
    language: string;
    timeoutMs: number;
  }): Promise<TtsResult> {
    const form = new FormData();
    form.append("text", opts.text);
    form.append("model", opts.model);
    form.append("language", opts.language);
    form.append("format", opts.format);

    const res = await this.withRetries("tts v1", async () => {
      const response = await this.guardedFetch(
        `${this.baseOrigin}/api/v1/tts/synthesize`,
        {
          method: "POST",
          headers: this.authHeaders(),
          body: form,
          signal: AbortSignal.timeout(opts.timeoutMs),
        },
      );
      await this.assertOk(response, "tts v1");
      return response;
    });
    const json = (await this.readJson(res)) as { audio_url?: string };
    if (!json.audio_url) {
      throw createLiberError("API_ERROR", "tts v1 未返回 audio_url", undefined, this.secrets());
    }
    const audioBuffer = await this.downloadAudio(json.audio_url, opts.timeoutMs);
    return { audioBuffer, format: opts.format, audioUrl: json.audio_url };
  }

  private async synthesizeV2(opts: {
    text: string;
    format: LiberTtsFormat;
    model: string;
    language: string;
    timeoutMs: number;
    promptFileId?: string;
    speed?: number;
    exaggeration?: number;
    cfgWeight?: number;
    normalizeLoudness?: boolean;
    targetLufs?: number;
  }): Promise<TtsResult> {
    const body: Record<string, unknown> = {
      text: opts.text,
      model: opts.model,
      language: opts.language,
      format: opts.format,
    };
    if (opts.promptFileId) body.prompt_file_id = opts.promptFileId;
    if (opts.speed != null) body.speed = opts.speed;
    if (opts.exaggeration != null) body.exaggeration = opts.exaggeration;
    if (opts.cfgWeight != null) body.cfg_weight = opts.cfgWeight;
    if (opts.normalizeLoudness) {
      body.normalize_loudness = true;
      if (opts.targetLufs != null) body.target_lufs = opts.targetLufs;
    }

    const res = await this.withRetries("tts v2", async () => {
      const response = await this.guardedFetch(
        `${this.baseOrigin}/api/v2/tts/synthesize`,
        {
          method: "POST",
          headers: {
            ...this.authHeaders(),
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(opts.timeoutMs),
        },
      );
      await this.assertOk(response, "tts v2");
      return response;
    });
    const json = (await this.readJson(res)) as { audio_url?: string };
    if (!json.audio_url) {
      throw createLiberError("API_ERROR", "tts v2 未返回 audio_url", undefined, this.secrets());
    }
    const audioBuffer = await this.downloadAudio(json.audio_url, opts.timeoutMs);
    return { audioBuffer, format: opts.format, audioUrl: json.audio_url };
  }

  async downloadAudio(audioUrl: string, timeoutMs?: number): Promise<Buffer> {
    const absolute = assertSameOriginDownload(
      audioUrl,
      this.baseOrigin,
      this.config.allowPrivateNetwork,
    );
    // 仅同源才附带 Bearer；redirect 强制同源
    const res = await this.guardedFetch(absolute.toString(), {
      headers: this.authHeaders(),
      signal: AbortSignal.timeout(timeoutMs ?? this.config.ttsTimeoutMs),
      requireSameOrigin: true,
    });
    await this.assertOk(res, "audio download");
    const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
    if (contentType.includes("json")) {
      const text = (await this.readBodyLimited(res)).toString("utf8").slice(0, 300);
      throw createLiberError(
        "DOWNLOAD_FAILED",
        `下载返回 JSON 而非音频: ${text}`,
        undefined,
        this.secrets(),
      );
    }
    const buf = await this.readBodyLimited(res);
    if (!buf.length) {
      throw createLiberError("DOWNLOAD_FAILED", "下载的音频为空", undefined, this.secrets());
    }
    return buf;
  }

  /** 上传并缓存参考音频 prompt_file_id；文件缺失返回 undefined（降级无克隆） */
  async resolvePromptFileId(
    promptFilePath: string | undefined,
    timeoutMs?: number,
  ): Promise<string | undefined> {
    if (!promptFilePath?.trim()) return undefined;
    const path = promptFilePath.trim();
    const reader = this.readFile;
    if (!reader) {
      // 默认用 node:fs
      try {
        const fs = await import("node:fs/promises");
        const stat = await fs.stat(path);
        if (!stat.isFile()) return undefined;
        const buffer = Buffer.from(await fs.readFile(path));
        return this.cachePromptUpload(path, buffer, stat.mtimeMs, timeoutMs);
      } catch {
        return undefined;
      }
    }
    const file = await reader(path);
    if (!file) return undefined;
    return this.cachePromptUpload(path, file.buffer, file.mtimeMs, timeoutMs);
  }

  private async cachePromptUpload(
    path: string,
    buffer: Buffer,
    mtimeMs: number,
    timeoutMs?: number,
  ): Promise<string | undefined> {
    const cached = this.promptCache.get(path);
    const now = this.now();
    if (
      cached &&
      cached.mtimeMs === mtimeMs &&
      cached.expiresAt > now &&
      cached.path === path
    ) {
      return cached.fileId;
    }
    try {
      const fileId = await this.uploadFile(
        buffer,
        path.split(/[/\\]/).pop() || "prompt.wav",
        timeoutMs ?? this.config.ttsTimeoutMs,
      );
      this.promptCache.set(path, {
        fileId,
        path,
        mtimeMs,
        expiresAt: now + 50 * 60_000,
      });
      return fileId;
    } catch (err) {
      if (isLiberSpeechError(err) && err.details?.status === 404) {
        this.promptCache.delete(path);
      }
      return undefined;
    }
  }
}
