# `comfy-provider-plus`（插件 id：`comfy-plus`）

独立 OpenClaw 图片插件，把本机或局域网里的 ComfyUI 当作出图后端。基于官方 `@openclaw/comfy-provider@2026.11.10` 二次开发，**不修改**官方 `~/.openclaw/extensions/comfy`，也不兼容官方单图旧配置键。

| 能力 | 工作流 | 说明 |
|---|---|---|
| 文生图（Text-to-Image，0 张参考图） | `workflows/qwen-image-t2i.json` | 无 `LoadImage` |
| 图生图（1–16 张参考图） | `workflows/qwen-image-edit.json` | 动态 `LoadImage`，接入 `images.image_1` … `images.image_16` |
| 调色 / 换姿 | `qwen-image-color-grade.json` / `qwen-image-pose.json` | 默认 `enabled: false`，验证通过后再打开 |

插件会做提示词槽位规范化（纯规则，不调用 LLM），并用显式 `nodeId + inputName` 写入采样参数。默认超时 `600000` ms。图片模型引用为 `comfy-plus/workflow`。

## 前置条件

- Node.js `>= 22`
- OpenClaw `>= 2026.11.10`
- 一台你自己能访问的 ComfyUI，HTTP 端口一般为 `8188`
- ComfyUI 里已有工作流要加载的模型。包内预设工作流默认使用：
  - `qwen-image-2.1-UC-int8_convrot.safetensors`
  - `qwen3vl_8b_int8_convrot.safetensors`
  - `qwen_image_2.1_vae_bf16.safetensors`
  - `qwen-image-2.1-uncensored-lora.safetensors`

模型文件名以你的 ComfyUI `models` 目录为准。对不上时改配置里的 `defaults.*Name`，或改工作流 JSON 里对应节点的输入。

`baseUrl` 必须写成**你的** ComfyUI 地址，例如本机 `http://127.0.0.1:8188`，或局域网 `http://<你的主机>:<端口>`。插件源码里的默认地址只给开发回落用，安装后请在配置里显式覆盖，不要照搬别人环境里的主机名。

局域网或本机回环地址需要 `allowPrivateNetwork: true`（默认已是 `true`）。公网地址可设为 `false`。

## 安装

在插件目录构建后，用 OpenClaw 做本地安装（local install）：

```bash
cd plugins/comfy-provider-plus
npm install
npm run build
openclaw plugins install -l .
```

`-l` 是链接安装，改源码后重新 `npm run build` 即可。若要复制一份、不链源码：

```bash
openclaw plugins install .
```

从已发布的 ClawHub 包装：

```bash
clawhub package download comfy-provider-plus -o ./artifacts --force
openclaw plugins install npm-pack:./artifacts/comfy-provider-plus-<version>.tgz
```

安装后插件默认不启用。按下一节写入 `~/.openclaw/openclaw.json`，并停用官方 `comfy`，避免两个图片 provider 同时候选。

## 导入工作流

插件只接受 **ComfyUI API Prompt JSON**（每个节点有 `class_type` 和 `inputs`）。ComfyUI 界面里的画布 JSON（只有 `nodes` / `links`）不能直接用。以 `_` 开头的键会被丢掉，可用来写备注。

### 1. 使用包内预设（推荐起步）

把包内 `workflows/*.json` 复制到 OpenClaw 工作区。在插件目录执行：

```bash
node scripts/sync-workflows.mjs
```

脚本只复制文件，不改 OpenClaw 主配置。目标目录：

`~/.openclaw/workspace/workflows/comfy-plus/`

然后在配置的 `workflows` 里指向这些路径（见下方示例）。`t2i` 和 `edit` 必填。

### 2. 从 ComfyUI 导出你自己的工作流

1. 在 ComfyUI 里打开工作流，菜单选择 **Save (API Format)**（保存为 API 格式），不要只保存画布文件。
2. 把 JSON 放到任意可读路径，例如  
   `~/.openclaw/workspace/workflows/comfy-plus/my-t2i.json`。
3. 在配置里把 `workflows.t2i` 或 `workflows.edit` 改成该路径。
4. 核对 `nodeBindings`：配置里的每个 `nodeId` 必须存在于这份 JSON。包内预设的绑定如下，节点号变了就要改绑定，否则加载时报「工作流缺少配置声明的节点」。

文生图（`nodeBindings.t2i`）默认节点：

| 作用 | nodeId | 输入 |
|---|---|---|
| UNET / CLIP / VAE | `1` / `2` / `3` | `unet_name` / `clip_name` / `vae_name` |
| LoRA | `200` | `lora_name`、`strength_model`；上游模型节点 `4`，下游接到采样器 `7.model` |
| 提示词 / 负面词 / resolution | `5` | `prompt`、`negative_prompt`、`resolution` |
| 空 latent 宽高 | `6` | `width`、`height` |
| 采样 | `7` | `seed`、`steps`、`cfg`、`latent_image` |
| 输出 | `9` | `images` |

图生图（`nodeBindings.edit`）采样器是节点 `6`，输出是节点 `8`，编码节点 `5` 使用 `images.image_` 前缀。参考图的 `LoadImage` 由插件按上传顺序动态创建为节点 `101`–`116`，模板里不必预放 `LoadImage`。

自定义绑定示例（只列出要改的项，其余仍用默认值）：

```json5
nodeBindings: {
  t2i: {
    prompt: { nodeId: "12", inputName: "text" },
    output: { nodeId: "20", outputKey: "images" }
  }
}
```

调色、换姿工作流同样用 API JSON。对应 `operations.colorGrade.enabled` / `operations.pose.enabled` 默认关闭，路径分别是 `workflows.colorGrade` 和 `workflows.pose`。

## 配置

编辑 `~/.openclaw/openclaw.json`（或用 OpenClaw 的配置命令写入，避免未校验的手改副本）。`baseUrl` 换成你的 ComfyUI。

OpenClaw 2026.12.15 要求 `agents.entries` 至少包含一个智能体。示例使用 `main`，已有配置请保留原有智能体列表，只合并 `agents.defaults.mediaModels.image` 和下方插件配置。

```json5
{
  plugins: {
    entries: {
      comfy: {
        enabled: false
      },
      "comfy-plus": {
        enabled: true,
        config: {
          mode: "local",
          // 本机 ComfyUI。局域网改成你的地址，并保持 allowPrivateNetwork: true
          baseUrl: "http://127.0.0.1:8188",
          allowPrivateNetwork: true,
          timeoutMs: 600000,
          pollIntervalMs: 1500,
          maxUploadBytes: 26214400,
          workflows: {
            t2i: "~/.openclaw/workspace/workflows/comfy-plus/qwen-image-t2i.json",
            edit: "~/.openclaw/workspace/workflows/comfy-plus/qwen-image-edit.json",
            colorGrade: "~/.openclaw/workspace/workflows/comfy-plus/qwen-image-color-grade.json",
            pose: "~/.openclaw/workspace/workflows/comfy-plus/qwen-image-pose.json"
          },
          operations: {
            colorGrade: { enabled: false },
            pose: { enabled: false }
          },
          defaults: {
            unetName: "qwen-image-2.1-UC-int8_convrot.safetensors",
            clipName: "qwen3vl_8b_int8_convrot.safetensors",
            vaeName: "qwen_image_2.1_vae_bf16.safetensors",
            loraName: "qwen-image-2.1-uncensored-lora.safetensors",
            loraStrength: 1,
            loraEnabled: true,
            steps: 25,
            cfg: 1,
            width: 1024,
            height: 1024,
            resolution: 1024,
            negativePrompt: "",
            samplerName: "euler",
            scheduler: "simple"
          }
        }
      }
    }
  },
  agents: {
    entries: { main: {} },
    defaults: {
      mediaModels: {
        image: {
          primary: "comfy-plus/workflow",
          fallbacks: ["google/gemini-3.1-flash-image"]
        }
      }
    }
  }
}
```

| 字段 | 作用 |
|---|---|
| `baseUrl` | ComfyUI 根地址，不要带末尾 `/` |
| `allowPrivateNetwork` | 是否允许回环和私网地址 |
| `timeoutMs` | 单次出图超时，默认 10 分钟 |
| `workflows.t2i` / `edit` | API 工作流路径，必填 |
| `defaults` | 模型文件名和采样默认值，请求里可覆盖 |
| `operations.*.enabled` | 调色、换姿开关，默认关 |

不要再写官方单图旧键（`workflowPath`、`promptNodeId`、`inputImageNodeId` 等），插件会直接拒绝。

改完配置后重启 OpenClaw。无参考图的请求应走文生图工作流；带 1–16 张图走编辑工作流。

### 请求里可覆盖的参数（`providerOptions`）

OpenClaw 图片请求没有一等字段承载这些项时，通过 `providerOptions` 传入：

`operation`、`steps`、`cfg`、`negativePrompt`、`seed`、`loraEnabled`、`loraStrength`、`loraName`、`unetName`、`clipName`、`vaeName`、`width`、`height`、`resolution`、`imageRoles`、`imageCount`

宽高也可从请求的 `size`（如 `1024x768`）解析。

## 实机联调（可选）

单元测试默认不访问 ComfyUI。要对你自己的实例做一次文生图和单图编辑，在插件目录执行。

PowerShell：

```powershell
$env:COMFY_BASE_URL = "http://127.0.0.1:8188"
$env:RUN_COMFY_140 = "1"
npm test -- test/integration-140.test.ts
```

bash：

```bash
export COMFY_BASE_URL=http://127.0.0.1:8188
export RUN_COMFY_140=1
npm test -- test/integration-140.test.ts
```

`RUN_COMFY_140=1` 只是打开实机用例的开关，名字不代表地址。地址只认 `COMFY_BASE_URL`，请设成你自己的 ComfyUI。未设置时会回落到源码默认地址，别人的环境会连不上。用例最长等待 600 秒，ComfyUI 需已加载预设工作流里的模型。

## 开发

```bash
npm install
npm test
npm run build
```
