# Liber Speech Provider（`liber-speech`）

OpenClaw 语音提供商插件：一次注册三类能力，直连 Liber SpeechAPI（默认 `http://127.0.0.1:5555`）。

**后端仓库**：https://github.com/liberalchang/Liber_SpeechAPI  
**维护镜像仓**：https://github.com/liberalchang/liber_openclaw （子模块路径 `Liber_SpeechAPI/`）

| 能力 | 注册点 | 用途 |
|---|---|---|
| 实时听写 | `registerRealtimeTranscriptionProvider` | 聊天框麦克风 / Talk 输入（8 kHz `g711_ulaw` → WAV → ASR） |
| 上传语音转写 | `registerMediaUnderstandingProvider` | Webchat / 频道入站语音（仅 `audio`） |
| 语音合成 | `registerSpeechProvider` | `/tts`、频道 Opus 语音条、Talk 朗读 |

**不做**：VC、电话、Discord 补语音、其他 TTS 引擎、`registerRealtimeVoiceProvider`。

## 安装

```bash
# 在本插件目录
npm install
npm run build
```

将本目录加入 OpenClaw 插件搜索路径，或按宿主文档安装本地扩展。

## 配置（`~/.openclaw/openclaw.json`）

插件不会自动接管通道，需显式指向 `liber-speech`：

```json5
{
  plugins: {
    entries: {
      "liber-speech": {
        enabled: true,
        config: {
          baseUrl: "http://127.0.0.1:5555",
          apiKey: "${LIBER_API_KEY}",
          apiVersion: "auto",
          allowPrivateNetwork: true,
          asrModel: "default",
          asrLanguage: "zh",
          realtimeAsrModel: "default",
          realtimeApiMode: "v1-single-rtt",
          ttsModel: "multilingual_v3",
          ttsLanguage: "zh",
          defaultTtsFormat: "ogg_opus",
          voiceNoteFormat: "ogg_opus"
        }
      }
    }
  },
  messages: {
    tts: {
      provider: "liber-speech",
      auto: "off",
      providers: {
        "liber-speech": {
          model: "multilingual_v3",
          language: "zh"
        }
      }
    }
  },
  tools: {
    media: {
      audio: {
        enabled: true,
        models: [{ provider: "liber-speech", model: "default" }]
      }
    }
  },
  talk: {
    provider: "liber-speech",
    realtime: {
      mode: "stt-tts",
      // TalkRealtimeSchema（strictObject）键名是 provider，不是 transcriptionProvider
      provider: "liber-speech",
      providers: {
        "liber-speech": {
          language: "zh",
          // inputTranscriptionModel: "large-v3-turbo"
        }
      }
    },
    providers: {
      "liber-speech": {
        model: "multilingual_v3",
        language: "zh"
      }
    }
  }
}
```

环境变量：`LIBER_API_KEY`（后端未设密钥时可留空）。**不要**把真实密钥写入仓库。

若听写冷启动 > 7–10 秒，将 `realtimeAsrModel` 改为 `large-v3-turbo`。

## 开发命令

```bash
npm run typecheck
npm test
npm run build
```

## Day-0 SDK 备注（openclaw@2026.11.11）

- `synthesize`：`text` / `cfg` / `providerConfig` / `target` / `timeoutMs`
- 语音条宿主 `outputFormat`：`"opus"`；Liber 后端 `format: "ogg_opus"`，文件后缀 `.ogg`，`voiceCompatible: true`
- `RealtimeTranscriptionSession.close()` 为同步 `void`；最终文本经 `onTranscript` 异步送达
- contracts：`speechProviders` / `mediaUnderstandingProviders` / `realtimeTranscriptionProviders`
- 配置路径以 `messages.tts` + `talk.realtime.provider` 为准（勿写 `transcriptionProvider`）

## 排障

| 现象 | 处理 |
|---|---|
| 私网被拒 | 设 `allowPrivateNetwork: true` |
| 401 API Key 无效 | 检查 `apiKey` / `LIBER_API_KEY` |
| 听写超时 | `realtimeApiMode: "v1-single-rtt"` + `realtimeAsrModel: "large-v3-turbo"` |
| 上传语音落到 xAI/Google | 锁定 `tools.media.audio.models` 到 `liber-speech` |
