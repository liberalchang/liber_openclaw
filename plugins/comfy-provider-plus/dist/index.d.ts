/**
 * OpenClaw 宿主若提供 `openclaw/plugin-sdk/plugin-entry`，可在安装环境替换本 shim。
 * 插件契约：id=`comfy-plus`，provider=`comfy-plus`，默认模型 `workflow`。
 */
declare const comfyPlusPlugin: {
    id: string;
    name: string;
    description: string;
    register(api: import("./src/shims/plugin-entry.js").PluginApi): void;
};
export default comfyPlusPlugin;
