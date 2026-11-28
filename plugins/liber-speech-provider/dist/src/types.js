/**
 * OpenClaw 三类语音能力的精简契约类型。
 *
 * Day-0 核对来源：npm `openclaw@2026.11.11` + GitHub `openclaw/openclaw` 主线类型：
 * - Speech：`src/tts/provider-types.ts` / `tts-runtime-types.ts`
 * - Realtime STT：`src/realtime-transcription/provider-types.ts`
 * - Media：`src/media-understanding/provider-types.ts` + common types
 *
 * 锁定结论：
 * 1. synthesize 入参：`text` / `cfg` / `providerConfig` / `target` / `timeoutMs`
 *    （无 `req.outputFormat` / `req.channel`；格式由 `target` + 插件配置决定）
 * 2. 宿主语音条 outputFormat 枚举采用 `"opus"`（Google/OpenAI 同款），
 *    文件后缀对 Liber 后端 `ogg_opus` 使用 `.ogg`
 * 3. RealtimeTranscriptionSession.close() 为同步 `void`；回调无官方 `onClose`，
 *    最终文本靠 `onTranscript` 异步送达（浏览器最多等 10s）
 * 4. contracts 键名：`speechProviders` / `mediaUnderstandingProviders` /
 *    `realtimeTranscriptionProviders`
 * 5. 配置路径采用 `messages.tts` + `talk.realtime`（文档与官方示例一致；
 *    个别旧文档顶层 `tts` 可能并存，README 以 messages.tts 为准）
 */
export {};
//# sourceMappingURL=types.js.map