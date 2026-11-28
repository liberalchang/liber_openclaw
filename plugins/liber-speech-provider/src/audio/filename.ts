/** 入站音频 MIME / 后缀归一化 */

const MIME_EXT: Record<string, string> = {
  "audio/ogg": ".ogg",
  "audio/opus": ".ogg",
  "audio/ogg; codecs=opus": ".ogg",
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/mp4": ".m4a",
  "audio/m4a": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/wave": ".wav",
  "audio/webm": ".webm",
  "audio/flac": ".flac",
  "audio/x-flac": ".flac",
};

const EXT_ALIASES: Record<string, string> = {
  ".oga": ".ogg",
  ".opus": ".ogg",
  ".ogg_opus": ".ogg",
};

function extensionOf(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx < 0) return "";
  return name.slice(idx).toLowerCase();
}

function baseName(name: string): string {
  const cleaned = name.replace(/[/\\]/g, "_").trim() || "audio";
  return cleaned.slice(0, 120);
}

/** 规范化上传文件名：补 MIME 后缀、.oga→.ogg */
export function normalizeAudioFileName(
  fileName: string | undefined,
  mime?: string,
): string {
  const raw = baseName(fileName ?? "audio");
  let ext = extensionOf(raw);
  if (ext && EXT_ALIASES[ext]) {
    const stem = raw.slice(0, raw.length - ext.length);
    return `${stem}${EXT_ALIASES[ext]}`;
  }
  if (ext) return raw;

  const mimeKey = (mime ?? "").trim().toLowerCase();
  const fromMime = MIME_EXT[mimeKey] ?? MIME_EXT[mimeKey.split(";")[0]!.trim()];
  return `${raw}${fromMime ?? ".wav"}`;
}
