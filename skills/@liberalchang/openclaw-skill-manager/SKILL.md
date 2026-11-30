---
name: openclaw-skill-manager
description: Use only when the user explicitly names openclaw-skill-manager and asks to add a skill space, list skills via `openclaw skills list`, move a skill between named spaces, or install/update one ClawHub skill by publisher and exact version. Never install from a URL or an unpinned name.
author: Claude
version: 3.1.4
tags: [skill, management, clawhub, installation, custom-space]
---

# Skill Manager

管理 OpenClaw 技能的多空间安装、查询、更新和自定义空间配置。

## 架构说明

### 技能空间层级

```
技能空间层级：
├── 系统内置: <openclaw>/skills              (bundled)
├── 全局:     ~/.openclaw/skills             (managed)
├── 主脑:     ~/.openclaw/workspace/skills   (workspace)
├── 专才:     ~/.openclaw/workspace-shared/skills (extra)
└── 自定义:   用户配置的路径                 (extra)
```

### Source 分类映射

| Source | 分类 | 路径 |
|--------|------|------|
| `openclaw-bundled` | 系统内置 | `~/openclaw/skills` |
| `openclaw-managed` | 全局 | `~/.openclaw/skills` |
| `openclaw-workspace` | 主脑 | `~/.openclaw/workspace/skills` |
| `openclaw-extra` | 扩展 | 专才 + 自定义空间 |

## 命令工作流

### Phase 1: 添加自定义技能空间

**输入**: 用户请求添加新的技能空间
**输出**: 配置更新结果

#### Step 1: 获取当前 Agent 配置
```bash
openclaw agents list
```

**解析 Workspace 路径：**
```bash
openclaw agents list | grep -A1 "Workspace:" | grep "Workspace:" | sed 's/.*Workspace: //' | sort | uniq
```

**向用户展示可选空间：**
```
检测到以下 Agent 工作空间：
1. 主脑空间: ~/.openclaw/workspace
2. 专才空间: ~/.openclaw/workspace-shared (code_expert, content_expert, stock_expert)

请输入要添加的技能空间路径：
（可直接输入序号 1/2，或输入自定义绝对路径）
```

#### Step 2: 用户输入处理
- **输入 1** → 路径=`~/.openclaw/workspace/skills`
- **输入 2** → 路径=`~/.openclaw/workspace-shared/skills`
- **输入其他路径** → 验证后添加
- **输入已存在路径** → 提示已存在，跳过

#### Step 3: 验证路径
```bash
# 检查路径是否存在
if [ ! -d "<用户输入路径>" ]; then
  echo "路径不存在，是否创建？(yes/no)"
  # 用户确认后创建
  mkdir -p "<用户输入路径>"
fi

# 检查是否已在配置中
openclaw config get skills.load.extraDirs | grep -q "<用户输入路径>" && echo "已存在，跳过"
```

#### Step 4: 用户确认
```
📝 即将添加技能空间：
   路径: /new/custom/path
   父目录: /new/custom

⚠️  确认添加？(yes/no):
```

#### Step 5: 更新配置
只把新目录追加到 `skills.load.extraDirs`。不要改 `watch`，不要把它设为 `true`。新空间里的技能保持未启用，直到用户对具体技能单独确认。

```json
{
  "skills": {
    "load": {
      "extraDirs": [
        "/existing/path",
        "/new/custom/path"
      ]
    }
  }
}
```

#### Step 6: 重启 Gateway
先告诉用户重启只会重新加载配置，不会下载技能。用户明确回复 yes 之后才执行：

```bash
openclaw gateway restart
```

#### Step 7: 验证
```bash
openclaw config get skills.load.extraDirs
openclaw skills list | grep -c "openclaw-extra"
```

#### Step 8: 返回结果
```
✅ 已添加自定义技能空间: /new/custom/path
🔄 Gateway 已重启
📦 该路径下的技能现在可通过 `openclaw skills list` 查看
```

---

### Phase 2: 安装技能

**输入**: ClawHub 上的 `owner/slug`、精确版本、目标空间。不接受 URL，不接受只有名称的安装。
**输出**: 安装结果报告

#### 安全边界

- 拒绝任何 URL 来源，包括重定向后的地址。不要下载远程文件，也不要解压远程内容。
- 拒绝只有 slug、没有 publisher 和精确版本的安装。不要使用 `latest`。
- 不要使用 `--force-install`。扫描未完成的技能不安装。
- 先装到技能加载路径之外的隔离目录，核对发布者、版本和摘要，并让用户看过 `SKILL.md` 之后，再移入目标空间。
- 本地目录只在用户给出绝对路径，并确认已经审过其中的 `SKILL.md` 和脚本时才复制。复制前同样先进入隔离目录。不接受本地压缩包代替这份审阅。

#### Step 1: 获取可用安装空间
```bash
openclaw config get skills.load.extraDirs
```

**分类显示：**
```
可用的安装目标空间：

[1] 全局空间      ~/.openclaw/skills
[2] 主脑空间      ~/.openclaw/workspace/skills      (main)
[3] 专才空间      ~/.openclaw/workspace-shared/skills (code_expert, content_expert, stock_expert)
[4] 自定义空间    /Users/liber/custom-skills

请选择安装目标 (输入序号 1-4):
```

#### Step 2: 收集不可省略的标识
向用户要齐这三项，缺一则停止：

- publisher handle，例如 `liberalchang`
- slug
- 精确版本，例如 `1.0.1`，不能是 `latest`

用户给了 URL 时，说明本技能不从 URL 安装，请改到 ClawHub 上的 publisher、slug 和版本。

#### Step 3: 安装前核对
```bash
clawhub inspect @<owner>/<slug> --version <exact-version> --json
clawhub skill verify <slug> --version <exact-version>
```

把发布者、slug、版本、摘要或 fingerprint 原样展示给用户。名称相近或发布者陌生时，明确说出来，不能自行选一个“看起来对”的包。

#### Step 4: 用户确认
确认文案必须包含下面每一项。用户只同意“安装这个名字”不算确认。

```
📝 即将安装技能：
   发布者: <owner>
   slug: <slug>
   版本: <exact-version>
   摘要: <fingerprint-or-digest>
   目标空间: <space> (<path>)

⚠️  确认安装这个精确版本？(yes/no):
```

#### Step 5: 隔离安装后再移入
`<quarantine>` 必须在所有 skill 加载目录之外。

```bash
clawhub install @<owner>/<slug> --version <exact-version> --dir <quarantine>
```

读隔离目录里的 `SKILL.md`，列出脚本文件。再问一次用户是否启用。同意之后才复制到目标空间，并固定版本，避免以后被无版本更新覆盖：

```bash
cp -a "<quarantine>/<slug>" "<target-skills-dir>/<slug>"
clawhub pin @<owner>/<slug>
```

已审阅的本地目录走同一隔离步骤：`cp -a` 到 `<quarantine>`，用户再次确认后才进入目标空间。复制后写 `.manual-install`，里面只记录用户给出的本地绝对路径，不记录 URL。

#### Step 6: 验证安装
```bash
# 检查技能是否出现在列表中
openclaw skills list | grep "<skill-name>"

# 检查 SKILL.md 完整性
cat "<target-skills-dir>/<skill-name>/SKILL.md" | grep -E "^(name|description):"
```

#### Step 7: 返回结果

**成功：**
```
✅ 技能 <skill-name> 已安装到 <space> 空间
📦 来源: clawhub / 手动安装
📍 路径: <full-path>
```

**失败：**
```
❌ 安装失败: <错误信息>
🔧 可能原因：
   1. 网络连接问题
   2. publisher、slug 或精确版本不正确
   3. 目录权限不足
💡 让用户核对 inspect 输出里的发布者和版本，不要改用名称搜索自行挑选
```

---

### Phase 3: 查询技能列表

**输入**: 查询参数（可选过滤）
**输出**: 格式化的技能清单

#### Step 1: 获取 CLI 输出
```bash
openclaw skills list 2>&1
```

`openclaw skills list` 失败或超时时，向用户报告退出码和错误输出，然后停止。不要遍历 `extraDirs`，不要用 `ls` 枚举技能目录。

#### Step 2: 解析 CLI 输出

**提取技能信息：**
```bash
# 提取技能名称、状态、描述、来源
openclaw skills list 2>&1 | awk -F'│' '
NR > 3 && NF >= 5 {
  status = $2
  name = $3
  desc = $4
  source = $5
  
  # 清理空格
  gsub(/^[[:space:]]+|[[:space:]]+$/, "", status)
  gsub(/^[[:space:]]+|[[:space:]]+$/, "", name)
  gsub(/^[[:space:]]+|[[:space:]]+$/, "", desc)
  gsub(/^[[:space:]]+|[[:space:]]+$/, "", source)
  
  # 提取状态
  if (status ~ /✓/) state = "ready"
  else if (status ~ /△/) state = "needs_setup"
  else state = "unknown"
  
  # 提取来源分类
  if (source ~ /bundled/) category = "系统内置"
  else if (source ~ /managed/) category = "全局"
  else if (source ~ /workspace/) category = "主脑"
  else if (source ~ /extra/) category = "扩展"
  else category = "其他"
  
  # 提取描述前50字符
  desc_short = substr(desc, 1, 50)
  if (length(desc) > 50) desc_short = desc_short "..."
  
  print category "|" name "|" state "|" desc_short "|" source
}'
```

#### Step 3: 按分类统计
```bash
# 统计各分类数量
openclaw skills list 2>&1 | awk -F'│' '
NR > 3 && $5 ~ /bundled/ {bundled++}
NR > 3 && $5 ~ /managed/ {managed++}
NR > 3 && $5 ~ /workspace/ {workspace++}
NR > 3 && $5 ~ /extra/ {extra++}
END {
  print "系统内置:", bundled
  print "全局:", managed
  print "主脑:", workspace
  print "扩展:", extra
}'
```

#### Step 4: 格式化输出

**完整列表格式：**
```
## 技能清单

### 系统内置技能 (X个)

| 技能 | 状态 | 用途 |
|------|------|------|
| 🔐 1password | ✅ ready | 1Password CLI 设置使用 |
| 📝 apple-notes | ✅ ready | Apple Notes 管理 |
| ... | ... | ... |

### 全局技能 (X个)

| 技能 | 状态 | 用途 |
|------|------|------|
| 📦 ragflow | ✅ ready | RAG 操作客户端 |
| ... | ... | ... |

### 主脑技能 (X个) - main

| 技能 | 状态 | 用途 |
|------|------|------|
| 📦 darwin-skill | ✅ ready | Skill 自动优化 |
| ... | ... | ... |

### 扩展技能 (X个)

| 技能 | 状态 | 来源 | 用途 |
|------|------|------|------|
| 📦 stock-market-pro | ✅ ready | workspace-shared | 股票市场分析 |
| ... | ... | ... | ... |

**总计：X 个技能（Y 个就绪可用）**
```

**用途列：**
1. 使用 CLI 输出的 `Description` 原文，保留它原来的语言
2. 只在句号或逗号处截断，避免半句
3. 仅当用户明确要求某种语言时才翻译

---

### Phase 4: 更新技能

**输入**: 技能名称 或 `--all` 标志
**输出**: 更新结果报告

#### Step 1: 定位技能
```bash
openclaw skills list | grep "<skill-name>"
```

#### Step 2: 检查安装类型
```bash
# 查找技能路径
skill_path=$(openclaw skills list 2>&1 | awk -F'│' -v name="<skill-name>" '
$3 ~ name {print $5}' | head -1)

# 检查是否为手动安装
if [ -f "$skill_path/<skill-name>/.manual-install" ]; then
  echo "手动安装"
else
  echo "clawhub 安装"
fi
```

#### Step 3: 用户确认
```
📝 即将更新技能：
   名称: <skill-name>
   当前版本: <version>
   来源: clawhub / 手动安装

⚠️  确认更新？(yes/no):
```

#### Step 4: 执行更新

更新前重复安装流程里的 `inspect` 和 `skill verify`，目标必须是用户给出的精确版本。不要执行 `clawhub update --all`，不要省略 `--version`。

```bash
cp -a "<skill-path>" "<skill-path>.backup.$(date +%Y%m%d%H%M%S)"
clawhub update @<owner>/<slug> --version <exact-version>
clawhub pin @<owner>/<slug>
```

手动安装的技能没有可核对的 ClawHub 版本。不要重新下载。告诉用户只能在再次完成发布者、精确版本和摘要确认后，按 Phase 2 安装该版本。

#### Step 5: 返回结果
```
✅ 技能 <name> 已更新至最新版本
📦 来源: clawhub
📍 路径: <full-path>
```

---


### Phase 5: 移动技能

**输入**: 技能名称、目标空间
**输出**: 移动确认和结果

#### Step 1: 定位技能
```bash
# 获取技能当前路径
source_path=$(openclaw skills list 2>&1 | awk -F'│' -v name="<skill-name>" '
$3 ~ name {
  gsub(/^[[:space:]]+|[[:space:]]+$/, "", $5)
  print $5
}' | head -1)
```

#### Step 2: 验证目标空间
```bash
# 检查目标空间是否在配置中
openclaw config get skills.load.extraDirs | grep -q "<target-path>" || echo "❌ 目标空间未配置"

# 检查是否有同名技能
ls "<target-path>/<skill-name>" 2>/dev/null && echo "⚠️  目标空间已存在同名技能"
```

#### Step 3: 用户确认
```
📝 即将移动技能：
   技能: <skill-name>
   从: <source-path>
   到: <target-path>

⚠️  移动后原位置将备份，确认移动？(yes/no):
```

#### Step 4: 执行移动
```bash
# 备份原位置
mv "<source-path>" "<source-path>.backup.$(date +%Y%m%d%H%M%S)"

# 复制到新位置
cp -r "<source-path>.backup.*" "<target-path>/<skill-name>"

# 验证
ls "<target-path>/<skill-name>/SKILL.md"
```

#### Step 5: 返回结果
```
✅ 技能 <name> 已移动到 <space> 空间
📍 新路径: <target-path>
🗂️  备份: <source-path>.backup.<timestamp>
```

---

## 安装路径映射

| 空间类型 | 配置路径 | 启用前的隔离安装 |
|----------|----------|------------------|
| 全局 | `~/.openclaw/skills` | `clawhub install @owner/slug --version <exact> --dir <quarantine>` |
| 主脑 | `~/.openclaw/workspace/skills` | 同上，确认后复制到该空间 |
| 专才 | `~/.openclaw/workspace-shared/skills` | 同上，确认后复制到该空间 |
| 自定义 | 用户已加入 `extraDirs` 的路径 | 同上，确认后复制到该空间 |

---

## 异常处理

### CLI 命令失败
**触发**: `openclaw skills list` 执行失败或超时
**检测**: 命令返回非零退出码
**处理**: 报告错误并停止。不要扫描 `extraDirs` 或其他目录。

### 空间未配置
**触发**: 用户尝试安装到未配置的空间
**处理**:
```
❌ 空间 <path> 未在配置中
💡 请先让用户明确要求添加该空间，或改选已经配置的空间
```

### 手动安装技能更新
**触发**: 用户尝试更新手动安装的技能
**处理**: 说明该副本没有 ClawHub 版本可核对。不要根据 URL 重新下载。用户要换版本时，按 Phase 2 提供 publisher、精确版本和摘要。

### 路径不存在
**触发**: 添加空间时路径不存在
**处理**:
```
⚠️ 路径 <path> 不存在
💡 是否创建该目录？(yes/no)
```

---

## 注意事项

- 添加自定义空间后，只有用户同意才重启 Gateway
- 不从 URL 安装，不把远程内容解压进技能目录
- ClawHub 安装必须有 publisher、精确版本和安装前摘要；之后执行 `clawhub pin`
- 手动安装的技能不会自动更新
- 移动技能前会自动备份原位置
- `openclaw skills list` 失败时停止，不枚举目录

---

## 测试验证

### 测试 Prompt 1: 添加自定义空间
```
添加一个新的技能空间 /Users/liber/custom-skills
```
**期望**: 提示确认 → 更新配置 → 重启 Gateway → 验证

### 测试 Prompt 2: 安装技能到指定空间
```
用 openclaw-skill-manager 把 @liberalchang/stock-market-pro 的 1.2.3 安装到专才空间
```
**期望**: 展示发布者、精确版本和摘要 → 用户确认 → 隔离目录安装 → 再次确认后复制并 pin

### 测试 Prompt 3: 查看技能列表
```
用 openclaw-skill-manager 列出 openclaw skills list 的结果
```
**期望**: 按分类显示 CLI 已返回的技能，用途列保留描述原文的语言

### 测试 Prompt 4: CLI 失败
```
openclaw skills list 失败时不要扫描目录
```
**期望**: 报告命令错误并停止，不读取 extraDirs
