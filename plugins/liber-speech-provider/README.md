# Liber Speech Provider（`liber-speech`）

OpenClaw 语音提供商插件：一次注册三类能力，直连 Liber SpeechAPI（默认 `http://127.0.0.1:5555`）。

**ClawHub 包**：[`liber-speech-provider`](https://clawhub.ai/liberalchang/liber-speech-provider)  
**后端与参考项目原仓库**：https://github.com/liberalchang/Liber_SpeechAPI （当前 `main` 为扁平生产树；分层参考树见历史提交 `1ce00db` / LiberAstra `参考项目/Liber_SpeechAPI`）  
**维护镜像仓**：https://github.com/liberalchang/liber_openclaw （子模块路径 `Liber_SpeechAPI/`；后端分层优化方案见 [backend-layout-optimization.md](https://github.com/liberalchang/Liber_SpeechAPI/blob/main/docs/backend-layout-optimization.md)）

| 能力 | 注册点 | 用途 |
|---|---|---|
| 实时听写 | `registerRealtimeTranscriptionProvider` | 聊天框麦克风 / Talk 输入（8 kHz `g711_ulaw` → WAV → ASR） |
| 上传语音转写 | `registerMediaUnderstandingProvider` | Webchat / 频道入站语音（仅 `audio`） |
| 语音合成 | `registerSpeechProvider` | `/tts`、频道 Opus 语音条、Talk 朗读 |

**不做**：VC、电话、Discord 补语音、其他 TTS 引擎、`registerRealtimeVoiceProvider`。

## 安装

### 1) ClawHub / OpenClaw 宿主（推荐）

发布名：`liber-speech-provider`（插件运行时 id：`liber-speech`）。

```bash
# 显式 ClawHub 源（兼容已发布 OpenClaw；推荐写法）
openclaw plugins install clawhub:liber-speech-provider@latest

# 新版宿主也可省略前缀（仍建议加 @latest，避免与内置快捷名冲突）
openclaw plugins install liber-speech-provider@latest

# 固定版本
openclaw plugins install clawhub:liber-speech-provider@2026.11.29
```

安装前可检查元数据与扫描状态：

```bash
clawhub package inspect liber-speech-provider
```

安装后在 `~/.openclaw/openclaw.json` 按下方「配置」启用并指向本提供商（插件默认不自动接管通道）。

### 2) 本地路径 / 解压 / npm pack（备选）

```bash
# 本仓库开发目录
cd plugins/liber-speech-provider
npm install
npm run build
openclaw plugins install -l .
# 或复制安装（不链源码）
openclaw plugins install .
```

从 ClawHub 下载产物再装：

```bash
clawhub package download liber-speech-provider -o ./artifacts --force
# 得到 liber-speech-provider-*.tgz 后：
openclaw plugins install npm-pack:./artifacts/liber-speech-provider-2026.11.29.tgz
```

也可自行打包：

```bash
npm pack
# 或
clawhub package pack .
openclaw plugins install npm-pack:./liber-speech-provider-2026.11.29.tgz
```

## 配置（`~/.openclaw/openclaw.json`）

插件不会自动接管通道，需显式指向 `liber-speech`。

### 环境变量

| 变量 / 配置 | 说明 |
|---|---|
| `LIBER_API_KEY` | 后端 API Key；后端未设密钥时可留空。配置里可用 `"apiKey": "${LIBER_API_KEY}"` |
| `baseUrl` | Liber SpeechAPI 根地址，默认 `http://127.0.0.1:5555`。远程示例：`http://192.168.1.20:5555` 或 `https://speech.example.com` |

**不要**把真实密钥写入仓库或提交进 git。

### 完整示例

```json5
{
  plugins: {
    entries: {
      "liber-speech": {
        enabled: true,
        config: {
          // 本机默认；远程后端改成实际 host/port（须可达）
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

若听写冷启动 > 7–10 秒，将 `realtimeAsrModel` 改为 `large-v3-turbo`。

## 验收清单

后端先就绪（见 [Liber_SpeechAPI](https://github.com/liberalchang/Liber_SpeechAPI)），默认 `http://127.0.0.1:5555`：

1. **health**：`curl http://127.0.0.1:5555/api/v1/health`（及可选 `curl http://127.0.0.1:5555/api/v1/models`）
2. **听写**：OpenClaw 聊天框麦克风或 Talk 输入，确认 `talk.realtime.provider` 为 `liber-speech`
3. **`/tts`**：消息通道执行 `/tts`，确认 `messages.tts.provider` 为 `liber-speech`
4. **语音条**：频道 outbound Opus 语音条可播放；确认 `voiceNoteFormat: "ogg_opus"`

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
| 连不上后端 | 确认 `baseUrl`、防火墙与后端 `docker compose up`；本机默认 `127.0.0.1:5555` |
