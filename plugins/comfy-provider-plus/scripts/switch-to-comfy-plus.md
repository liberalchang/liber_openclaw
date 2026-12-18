# 上线切换：`comfy` → `comfy-plus`

完整安装、配置和工作流导入见 [README.md](../README.md)。这里只保留切换时要改的配置。

目标：停用官方 `comfy`，启用 `comfy-plus`，默认图片模型改为 `comfy-plus/workflow`，并保留回退 `google/gemini-3.1-flash-image`。

`baseUrl` 写成你自己的 ComfyUI。下面用本机 `127.0.0.1:8188` 作示例；局域网改成你的地址，并保持 `allowPrivateNetwork: true`。

OpenClaw 2026.12.15 要求 `agents.entries` 至少包含一个智能体。已有配置请保留原有智能体列表，示例中的 `main` 仅供新建配置时参考。

```yaml
plugins:
  entries:
    comfy:
      enabled: false
    comfy-plus:
      enabled: true
      config:
        mode: local
        baseUrl: http://127.0.0.1:8188
        allowPrivateNetwork: true
        timeoutMs: 600000
        workflows:
          t2i: ~/.openclaw/workspace/workflows/comfy-plus/qwen-image-t2i.json
          edit: ~/.openclaw/workspace/workflows/comfy-plus/qwen-image-edit.json
          colorGrade: ~/.openclaw/workspace/workflows/comfy-plus/qwen-image-color-grade.json
          pose: ~/.openclaw/workspace/workflows/comfy-plus/qwen-image-pose.json
        operations:
          colorGrade:
            enabled: false
          pose:
            enabled: false

agents:
  entries:
    main: {}
  defaults:
    mediaModels:
      image:
        primary: comfy-plus/workflow
        fallbacks:
          - google/gemini-3.1-flash-image
```

## 步骤

1. 在插件目录执行 `node scripts/sync-workflows.mjs`，把包内 `workflows/*.json` 复制到 `~/.openclaw/workspace/workflows/comfy-plus/`。自备工作流时改用 ComfyUI 的 API Format 导出，见 README「导入工作流」。
2. `npm run build` 后执行 `openclaw plugins install -l .`（或安装已发布的 npm-pack）。
3. 写入上面的配置，关闭官方 `comfy` 并启用 `comfy-plus`。将 `agents.defaults.mediaModels.image.primary` 设为 `comfy-plus/workflow`，在同级 `fallbacks` 中保留 `google/gemini-3.1-flash-image`。
4. 重启 OpenClaw。无图请求应命中 `comfy-plus/workflow`。

`sync-workflows.mjs` 只复制工作流，不改 OpenClaw 主配置。
