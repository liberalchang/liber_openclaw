import { MIN_DICTATION_BYTES, PROVIDER_ID, PROVIDER_LABEL, ULAW_BYTES_PER_SECOND, ULAW_SILENCE_BYTES, } from "../config/defaults.js";
import { isLiberSpeechConfigured, resolveLiberSpeechConfig } from "../config/schema.js";
import { LiberSpeechClient } from "../client/speech-client.js";
import { createLiberError } from "../client/errors.js";
import { ulawToWav } from "../audio/ulaw-to-wav.js";
function isAllSilence(buf) {
    if (!buf.length)
        return true;
    for (let i = 0; i < buf.length; i++) {
        if (!ULAW_SILENCE_BYTES.has(buf[i]))
            return false;
    }
    return true;
}
class LiberRealtimeTranscriptionSession {
    chunks = [];
    totalBytes = 0;
    truncated = false;
    connected = false;
    closing = false;
    closed = false;
    maxBytes;
    req;
    finalizePromise = null;
    constructor(req) {
        this.req = req;
        const config = resolveLiberSpeechConfig({
            cfg: req.cfg,
            providerConfig: req.providerConfig,
        });
        this.maxBytes = config.maxDictationSeconds * ULAW_BYTES_PER_SECOND;
    }
    async connect() {
        this.req.assertCurrent?.();
        this.connected = true;
        this.chunks = [];
        this.totalBytes = 0;
        this.truncated = false;
        this.closing = false;
        this.closed = false;
    }
    sendAudio(audio) {
        if (!this.connected || this.closing || this.closed)
            return;
        try {
            this.req.assertCurrent?.();
        }
        catch {
            return;
        }
        if (!audio?.length)
            return;
        if (this.truncated)
            return;
        const remaining = this.maxBytes - this.totalBytes;
        if (remaining <= 0) {
            this.truncated = true;
            console.warn(`[liber-speech] 听写已达上限 ${this.maxBytes} bytes，后续音频截断`);
            return;
        }
        const slice = audio.length > remaining ? audio.subarray(0, remaining) : audio;
        this.chunks.push(Buffer.from(slice));
        this.totalBytes += slice.length;
        if (audio.length > remaining) {
            this.truncated = true;
            console.warn(`[liber-speech] 听写已达上限 ${this.maxBytes} bytes，后续音频截断`);
        }
    }
    isConnected() {
        return this.connected && !this.closed;
    }
    close() {
        if (this.closing || this.closed)
            return;
        this.closing = true;
        this.connected = false;
        // close() 官方签名为同步 void；异步 finalize 后派发 onTranscript
        this.finalizePromise = this.finalize();
        void this.finalizePromise;
    }
    /** 测试用：等待 finalize 完成 */
    async waitClosed() {
        if (this.finalizePromise)
            await this.finalizePromise;
    }
    async finalize() {
        const emitClose = () => {
            this.closed = true;
            this.closing = false;
            try {
                this.req.onClose?.();
            }
            catch {
                /* ignore */
            }
        };
        try {
            this.req.assertCurrent?.();
        }
        catch {
            // assertCurrent 失败：静默中止，不报 onError
            emitClose();
            return;
        }
        const ulaw = this.chunks.length ? Buffer.concat(this.chunks) : Buffer.alloc(0);
        this.chunks = [];
        if (ulaw.length < MIN_DICTATION_BYTES || isAllSilence(ulaw)) {
            emitClose();
            return;
        }
        try {
            const config = resolveLiberSpeechConfig({
                cfg: this.req.cfg,
                providerConfig: this.req.providerConfig,
                overlay: "realtime",
            });
            const client = new LiberSpeechClient(config);
            const wav = ulawToWav(ulaw);
            const result = await client.transcribeAudio({
                buffer: wav,
                fileName: "dictation.wav",
                language: config.asrLanguage,
                model: config.realtimeAsrModel,
                mode: config.realtimeApiMode === "v2" ? "v2" : "v1-single-rtt",
                timeoutMs: config.asrTimeoutMs,
            });
            // ASR 返回后再验一次，失败则丢弃文本且不报错
            try {
                this.req.assertCurrent?.();
            }
            catch {
                return;
            }
            const text = result.text.trim();
            // 严格：不发 onPartial，仅一次最终文本
            if (text) {
                this.req.onTranscript?.(text);
            }
        }
        catch (err) {
            const error = err instanceof Error
                ? err
                : createLiberError("API_ERROR", String(err));
            this.req.onError?.(error);
        }
        finally {
            // 必须先 onTranscript / onError，再 onClose，避免网关丢弃迟到文本
            emitClose();
        }
    }
}
export function createRealtimeTranscriptionSession(req) {
    return new LiberRealtimeTranscriptionSession(req);
}
export function buildRealtimeTranscriptionProvider() {
    return {
        id: PROVIDER_ID,
        label: PROVIDER_LABEL,
        defaultModel: "default",
        isConfigured: ({ cfg, providerConfig }) => isLiberSpeechConfigured({ cfg, providerConfig }),
        isConfiguredAsync: async ({ cfg, providerConfig }) => isLiberSpeechConfigured({ cfg, providerConfig }),
        createSession: (req) => createRealtimeTranscriptionSession(req),
    };
}
export { LiberRealtimeTranscriptionSession };
//# sourceMappingURL=realtime-transcription.js.map