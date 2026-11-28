import { definePluginEntry } from "./src/shims/plugin-entry.js";
import { PLUGIN_ID, PROVIDER_LABEL } from "./src/config/defaults.js";
import { buildRealtimeTranscriptionProvider } from "./src/providers/realtime-transcription.js";
import { buildMediaUnderstandingProvider } from "./src/providers/media-understanding.js";
import { buildSpeechProvider } from "./src/providers/speech-tts.js";
/**
 * OpenClaw Liber Speech 语音提供商插件。
 * 一次注册：实时听写 / 媒体转写 / TTS（含语音条与 Talk）。
 * 明确不注册 registerRealtimeVoiceProvider。
 */
const liberSpeechPlugin = definePluginEntry({
    id: PLUGIN_ID,
    name: "Liber Speech Provider",
    description: `${PROVIDER_LABEL}：聊天框听写、上传语音转写、/tts 与频道语音条、Talk 朗读`,
    register(api) {
        api.registerRealtimeTranscriptionProvider(buildRealtimeTranscriptionProvider());
        api.registerMediaUnderstandingProvider(buildMediaUnderstandingProvider());
        api.registerSpeechProvider(buildSpeechProvider());
    },
});
export default liberSpeechPlugin;
//# sourceMappingURL=index.js.map