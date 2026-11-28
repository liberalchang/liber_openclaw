import { PROVIDER_ID } from "../config/defaults.js";
import { isLiberSpeechConfigured, resolveLiberSpeechConfig } from "../config/schema.js";
import { LiberSpeechClient } from "../client/speech-client.js";
import { createLiberError } from "../client/errors.js";
import { normalizeAudioFileName } from "../audio/filename.js";
import type {
  AudioTranscriptionConfigContext,
  AudioTranscriptionRequest,
  AudioTranscriptionResult,
  MediaUnderstandingProvider,
  Result,
} from "../types.js";

async function runTranscribe(
  req: AudioTranscriptionRequest & Partial<AudioTranscriptionConfigContext>,
): Promise<AudioTranscriptionResult> {
  if (!req.buffer?.length) {
    throw createLiberError("EMPTY_AUDIO", "上传音频缓冲区为空");
  }

  const config = resolveLiberSpeechConfig({
    cfg: req.cfg,
    providerConfig: {
      baseUrl: req.baseUrl,
      // 媒体理解路径可能通过 auth/apiKey 传入密钥
      apiKey:
        req.auth?.kind === "api-key"
          ? req.auth.apiKey
          : req.apiKey || undefined,
    },
  });

  // 请求级 apiKey / baseUrl 优先
  if (req.baseUrl?.trim()) {
    config.baseUrl = req.baseUrl.trim().replace(/\/$/, "");
  }
  if (req.auth?.kind === "api-key" && req.auth.apiKey) {
    config.apiKey = req.auth.apiKey;
  } else if (typeof req.apiKey === "string" && req.apiKey.trim()) {
    config.apiKey = req.apiKey.trim();
  }

  const fileName = normalizeAudioFileName(req.fileName, req.mime);
  const client = new LiberSpeechClient(config, {
    fetchImpl: req.fetchFn,
  });

  const model =
    req.model && req.model !== "default" ? req.model : config.asrModel;

  const result = await client.transcribeAudio({
    buffer: req.buffer,
    fileName,
    language: req.language ?? config.asrLanguage,
    model,
    mode: "auto",
    timeoutMs: req.timeoutMs || config.asrTimeoutMs,
  });

  return {
    text: result.text,
    model: result.model ?? (model !== "default" ? model : undefined),
  };
}

export async function transcribeAudio(
  req: AudioTranscriptionRequest,
): Promise<AudioTranscriptionResult> {
  return runTranscribe(req);
}

export async function transcribeAudioWithContext(
  req: AudioTranscriptionRequest & AudioTranscriptionConfigContext,
): Promise<Result<AudioTranscriptionResult, unknown>> {
  try {
    if (!req.buffer?.length) {
      return { ok: false, error: createLiberError("EMPTY_AUDIO", "上传音频缓冲区为空") };
    }
    const value = await runTranscribe(req);
    return { ok: true, value };
  } catch (error) {
    // Result.error 仅表示上传前拒绝；HTTP 失败必须 throw 以停止自动选型
    // 此处已进入上传/HTTP 路径，因此重新抛出
    throw error;
  }
}

export function buildMediaUnderstandingProvider(): MediaUnderstandingProvider {
  return {
    id: PROVIDER_ID,
    /** 只声明 audio，绝不声明 image/video */
    capabilities: ["audio"],
    defaultModels: { audio: "default" },
    autoPriority: { audio: 10 },
    isAudioConfigured: (context) =>
      isLiberSpeechConfigured({
        cfg: context.cfg,
        providerConfig: { baseUrl: context.baseUrl },
      }),
    transcribeAudio,
    transcribeAudioWithContext,
  };
}
