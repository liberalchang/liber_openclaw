# liber_openclaw

@liberalchang 在 [ClawHub](https://clawhub.ai/liberalchang) 上发布的 OpenClaw skill 与插件本地维护仓。

**Liber Speech 后端仓库**：https://github.com/liberalchang/Liber_SpeechAPI  
**本仓（维护镜像）**：https://github.com/liberalchang/liber_openclaw （子模块路径 `Liber_SpeechAPI/`）  
语音插件 / Skill 默认连接地址：`http://127.0.0.1:5555`

## 目录

| 路径 | 说明 |
|------|------|
| `skills/@liberalchang/` | 自有 skill（`clawhub install` 拉取，含 `.clawhub` 追踪） |
| `plugins/liber-speech-provider/` | OpenClaw Liber Speech 语音插件（听写 / 上传转写 / TTS）；后端见 `Liber_SpeechAPI/` |
| `plugins/comfy-provider-plus/` | ClawHub 发布包解压结果 |
| `plugins/openclaw-memory-sag/` | OpenClaw `openclaw-memory-sag` 插件（独立仓库 [liberalchang/openclaw-memory-sag](https://github.com/liberalchang/openclaw-memory-sag) 的 git submodule） |
| `artifacts/` | 原始 ClawPack / npm-pack（`.tgz`） |
| `.clawhub/lock.json` | skill 版本锁定 |

> `comfy-provider-plus` 的 TypeScript 源码仍在 [LiberAstra](https://github.com/liberalchang/LiberAstra) 的 `plugins/comfy-provider-plus`；本仓插件目录以 ClawHub 发布产物为主。

## 常用命令

在仓库根目录：

```powershell
# 更新全部已追踪 skill
clawhub --workdir . update --all

# 安装 / 重装某个 skill
clawhub --workdir . --dir skills install @liberalchang/<slug>

# 下载最新插件包到 artifacts/
clawhub package download comfy-provider-plus -o .\artifacts --force
```

## 发布

- Skill：在对应 `skills/@liberalchang/<slug>` 目录改完后，用 `clawhub sync` / `clawhub skill publish`（以当前 CLI 为准）。
- 插件：在 LiberAstra 源码侧改码打包，再 `clawhub package publish`。

## 子仓库与参考项目

| 路径 | 远程 |
|------|------|
| `Liber_SpeechAPI/` | https://github.com/liberalchang/Liber_SpeechAPI （LiberAstra `services/speech` 语音服务生产树） |
| `plugins/openclaw-memory-sag/` | https://github.com/liberalchang/openclaw-memory-sag （OpenClaw 记忆插件源码主仓） |

- **参考项目原仓库**：https://github.com/liberalchang/Liber_SpeechAPI （当前 `main` 已切换为扁平生产树；早期分层参考树见该仓历史提交 `1ce00db` 及本地 LiberAstra `参考项目/Liber_SpeechAPI` 的 `src/liber_speech/` 结构）。
- **后端分层优化方案**：[Liber_SpeechAPI/docs/backend-layout-optimization.md](https://github.com/liberalchang/Liber_SpeechAPI/blob/main/docs/backend-layout-optimization.md)（含现状评估、`speech_service/` 与 VC 独立层级规划、上游引擎原仓表与 Phase 2 迁移步骤）。

克隆本仓时带上子模块：

```bash
git clone --recurse-submodules https://github.com/liberalchang/liber_openclaw.git
```
