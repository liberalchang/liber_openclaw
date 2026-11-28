export type LiberSpeechErrorCode =
  | "VALIDATION_FAILED"
  | "NETWORK_UNREACHABLE"
  | "REQUEST_TIMEOUT"
  | "API_ERROR"
  | "DOWNLOAD_FAILED"
  | "EMPTY_AUDIO";

const ERROR_CODES = new Set<string>([
  "VALIDATION_FAILED",
  "NETWORK_UNREACHABLE",
  "REQUEST_TIMEOUT",
  "API_ERROR",
  "DOWNLOAD_FAILED",
  "EMPTY_AUDIO",
]);

const AUTH_SCHEME_RE = /Authorization\s*:\s*(?:Bearer|Basic|Token)\s+\S+/gi;
const BARE_AUTH_RE = /\b(?:Bearer|Basic|Token)\s+[A-Za-z0-9._\-+/=]{8,}/gi;
const URL_CRED_RE = /:\/\/[^/\s:@]+:[^/\s@]+@/gi;
const SECRET_KV_RE =
  /(?:api[_-]?key|x-api-key|access[_-]?token|client[_-]?secret|token|secret|password|authorization)\s*[:=]\s*["']?[^\s"',}\]]+/gi;
const SENSITIVE_KEY_RE =
  /^(?:api[_-]?key|x-api-key|access[_-]?token|client[_-]?secret|token|secret|password|authorization|bearer|auth)$/i;
const PATH_RE =
  /(?:(?<![A-Za-z0-9_])[A-Za-z]:(?:\\|\/(?!\/))[^\s"'`,}\]]+|\\\\[^\s"'`,}\]]+|\/(?:Users|home|root|var|tmp|private|etc|opt|srv|mnt|Volumes)\/[^\s"'`,}\]]+)/g;

export type LiberSpeechError = Error & {
  code: LiberSpeechErrorCode;
  details?: Record<string, unknown>;
};

export function isLiberSpeechError(err: unknown): err is LiberSpeechError {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  return typeof code === "string" && ERROR_CODES.has(code);
}

/** 精确替换已知密钥后再跑正则脱敏 */
export function redactSensitive(
  text: string,
  extraSecrets?: readonly string[],
): string {
  let out = text;
  for (const secret of extraSecrets ?? []) {
    if (typeof secret !== "string" || !secret) continue;
    // 按字面量全局替换，避免裸回显 apiKey 漏网
    out = out.split(secret).join("[REDACTED_SECRET]");
  }
  return out
    .replace(AUTH_SCHEME_RE, "[REDACTED_SECRET]")
    .replace(BARE_AUTH_RE, "[REDACTED_SECRET]")
    .replace(URL_CRED_RE, "://[REDACTED_SECRET]@")
    .replace(SECRET_KV_RE, "[REDACTED_SECRET]")
    .replace(PATH_RE, "[REDACTED_PATH]")
    .replace(/\n\s*at\s+[^\n]+/g, "")
    .trim();
}

function redactValue(value: unknown, extraSecrets?: readonly string[]): unknown {
  if (typeof value === "string") return redactSensitive(value, extraSecrets);
  if (Array.isArray(value)) return value.map((v) => redactValue(v, extraSecrets));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE_KEY_RE.test(k)
        ? "[REDACTED_SECRET]"
        : redactValue(v, extraSecrets);
    }
    return out;
  }
  return value;
}

export function createLiberError(
  code: LiberSpeechErrorCode,
  message: string,
  details?: Record<string, unknown>,
  extraSecrets?: readonly string[],
): LiberSpeechError {
  const err = new Error(redactSensitive(message, extraSecrets)) as LiberSpeechError;
  err.code = code;
  if (details) {
    err.details = redactValue(details, extraSecrets) as Record<string, unknown>;
  }
  return err;
}

export function classifyFetchFailure(
  err: unknown,
  context: string,
  extraSecrets?: readonly string[],
): LiberSpeechError {
  const msg = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : "";
  const lower = msg.toLowerCase();
  if (
    name === "TimeoutError" ||
    name === "AbortError" ||
    lower.includes("aborted") ||
    lower.includes("timeout") ||
    lower.includes("timed out")
  ) {
    return createLiberError(
      "REQUEST_TIMEOUT",
      `${context} 超时: ${msg}`,
      undefined,
      extraSecrets,
    );
  }
  if (
    lower.includes("econnrefused") ||
    lower.includes("enotfound") ||
    lower.includes("fetch failed") ||
    lower.includes("network") ||
    lower.includes("unreachable") ||
    lower.includes("econnreset")
  ) {
    return createLiberError(
      "NETWORK_UNREACHABLE",
      `Liber SpeechAPI 不可达（${context}）: ${msg}`,
      undefined,
      extraSecrets,
    );
  }
  return createLiberError("API_ERROR", `${context}: ${msg}`, undefined, extraSecrets);
}
