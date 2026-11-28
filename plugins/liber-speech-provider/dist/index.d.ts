/**
 * OpenClaw Liber Speech 语音提供商插件。
 * 一次注册：实时听写 / 媒体转写 / TTS（含语音条与 Talk）。
 * 明确不注册 registerRealtimeVoiceProvider。
 */
declare const liberSpeechPlugin: {
    id: string;
    name: string;
    description: string;
    register(api: import("./src/types.js").PluginApi): void;
};
export default liberSpeechPlugin;
//# sourceMappingURL=index.d.ts.map