---
name: openclaw-skill-manager
description: Use only when the user explicitly names openclaw-skill-manager and asks to add a custom OpenClaw skill space, list skills via `openclaw skills list`, move a skill between configured spaces, or install/update one ClawHub skill by publisher (@owner), slug, and exact version. Never install from URLs, archives, unpinned names, or `--all`.
author: liberalchang
version: 2026.12.9
tags: [skill, management, clawhub, installation, custom-space]
metadata:
  openclaw:
    requires:
      bins:
        - openclaw
        - clawhub
    configKeys:
      - skills.load.extraDirs
    quarantineDir: ~/.openclaw/skill-quarantine
    backupDir: ~/.openclaw/skill-backups
    restrictions:
      - no-url-or-archive-install
      - require-owner-slug-exact-version
      - no-force-install
      - no-update-all
      - no-extraDirs-filesystem-fallback
      - confirm-all-state-changes
---

# OpenClaw Skill Manager

管理 OpenClaw 技能的多空间配置、CLI 查询、精确版本安装/更新与跨空间移动。

## Scope, Security Boundaries & Risks

> **Operator Notice (EN/ZH):** This skill guides state-changing OpenClaw and ClawHub CLI operations (`skills.load.extraDirs` configuration updates, skill installs/updates/moves, external backups, and optional Gateway restarts). Installed skills, space configuration changes, and restarts persist across sessions and affect which skills OpenClaw loads.

- **显式调用限定**：仅在用户明确点名 `openclaw-skill-manager` 时激活；不在普通聊天或模糊指令下执行任何变更。
- **来源与版本强约束**：仅接受 ClawHub 上带 **publisher (`@owner`) + `slug` + 精确版本 (`<exact-version>`)** 的包，安装或更新前必须运行 `clawhub inspect`（含 `--files` 与 `SKILL.md` 预览）和 `clawhub skill verify`。**严格禁止**任意 HTTP/HTTPS URL、远程或本地压缩包（`.tar`/`.zip`）、`latest`、`--all` 和 `--force-install`。
- **隔离与外部备份**：下载安装前先进入加载路径之外的隔离目录 `~/.openclaw/skill-quarantine/` 审阅，二次确认后再放入目标技能空间；更新或移动前的备份统一保存在技能加载目录之外的 `~/.openclaw/skill-backups/`，避免 OpenClaw 将备份目录误加载为活动技能。
- **逐项显式确认**：任何写配置、创建目录、安装、更新、移动或重启 Gateway 操作，必须先向用户展示完整命令、精确绝对路径、版本摘要与持久化副作用，经用户明确回复 `yes` 后再执行。
- **只读列表边界**：查询列表仅依赖 `openclaw skills list`；CLI 失败或超时时直接报错停止，不扫描或遍历 `extraDirs` 目录。

## 架构说明

### 技能空间层级

```
技能空间层级：
├── 系统内置: <openclaw>/skills                    (bundled)
├── 全局:     ~/.openclaw/skills                   (managed)
├── 主脑:     ~/.openclaw/workspace/skills         (workspace)
├── 专才:     ~/.openclaw/workspace-shared/skills  (extra)
└── 自定义:   用户已加入 extraDirs 的路径           (extra)
```

### Source 分类映射

| Source | 分类 | 典型根路径 |
|--------|------|------------|
| `openclaw-bundled` | 系统内置 | `<openclaw>/skills` |
| `openclaw-managed` | 全局 | `~/.openclaw/skills` |
| `openclaw-workspace` | 主脑 | `~/.openclaw/workspace/skills` |
| `openclaw-extra` | 扩展 | `skills.load.extraDirs` 中已配置的路径 |

---

## 命令工作流

### Phase 1: 添加自定义技能空间

**输入**：用户显式请求通过 `openclaw-skill-manager` 添加一个自定义技能空间路径  
**输出**：`skills.load.extraDirs` 更新结果

#### Step 1: 获取当前 Agent 配置与已有空间
```bash
openclaw agents list
openclaw config get skills.load.extraDirs
```

向用户展示已有工作空间与已配置的 `extraDirs`，请用户提供要添加的目标绝对路径（例如 `/path/to/custom-skills`）。

#### Step 2: 路径安全校验
执行变更前必须校验目标路径：
- 必须是绝对路径，且不含 `..` 路径穿越段，也不能是符号链接（`[ ! -L "$target_dir" ]`）。
- 拒绝系统关键目录与敏感目录：`/`、`$HOME`、`/etc`、`/usr`、`/bin`、`/sbin`、`/var`、`/System`、`$HOME/.ssh`、`$HOME/.gnupg`、`$HOME/.openclaw` 根目录本身。
- 检查是否已在 `skills.load.extraDirs` 中；若已存在则提示并停止。
- 若目录不存在，先询问用户是否创建（`yes/no`），确认后再执行 `mkdir -p "$target_dir"`。
- 若目录已存在，提醒用户确认该目录内仅包含可信技能。

#### Step 3: 用户确认（明示副作用）
```
📝 即将添加自定义技能空间：
   路径: <target-dir>
   修改配置项: skills.load.extraDirs（仅追加该路径，不修改 watch 或其他配置键）
   配置备份: ~/.openclaw/skill-backups/openclaw.json.<timestamp>
   副作用提示: 加入 extraDirs 并在后续重启 Gateway 后，该目录中已有的 SKILL.md 将被 OpenClaw 发现并可加载；请确认目录内容可信。

⚠️ 确认添加该路径到 skills.load.extraDirs？(yes/no):
```

#### Step 4: 备份并最小化更新配置
用户明确回复 `yes` 后，先备份 `~/.openclaw/openclaw.json` 到 `~/.openclaw/skill-backups/`，仅将 `<target-dir>` 追加到 `skills.load.extraDirs`，不要新增或修改 `watch` 及其他无关配置键：

```json
{
  "skills": {
    "load": {
      "extraDirs": [
        "/existing/path",
        "/path/to/custom-skills"
      ]
    }
  }
}
```

#### Step 5: 单独确认后重启 Gateway
先明确告知用户重启 Gateway 会重新加载当前配置及所有 `extraDirs` 中的技能，且不会自动下载远程包；只有用户再次明确回复 `yes` 后才执行：

```bash
openclaw gateway restart
```

#### Step 6: 验证并返回结果
```bash
openclaw config get skills.load.extraDirs
openclaw skills list
```

---

### Phase 2: 安装技能（仅限精确版本）

**输入**：ClawHub 上的 `@<owner>/<slug>`、精确版本 `<exact-version>`、已配置的目标空间  
**输出**：安装与版本锁定结果

#### 安全边界
- 拒绝任何 HTTP/HTTPS URL 来源（包括重定向后的地址），不下载或解压远程压缩包。
- 拒绝缺少 publisher、缺少精确版本或使用 `latest` 的安装请求。
- 禁止使用 `--force-install`；安全扫描未完成或校验失败的技能不得安装。
- 安装前必须先通过 `clawhub inspect` 远程查看元数据、文件清单与 `SKILL.md`，并通过 `clawhub skill verify` 核对安全证据。
- 先安装到所有技能加载路径之外的隔离目录 `~/.openclaw/skill-quarantine/`，审阅全部文件与脚本并获用户**二次确认**后，检查目标路径无同名冲突再移入目标空间。
- 本地目录安装仅接受用户给出的已审阅绝对路径（非符号链接、非压缩包），同样必须经过隔离目录审阅与二次确认；移入后写入 `.manual-install` 仅记录本地绝对路径，不记录 URL。

#### Step 1: 获取可用安装空间
```bash
openclaw config get skills.load.extraDirs
```

分类展示已配置空间（全局 `~/.openclaw/skills`、主脑 `~/.openclaw/workspace/skills`、专才 `~/.openclaw/workspace-shared/skills`、已配置的自定义空间如 `/path/to/custom-skills`），由用户选择目标空间。

#### Step 2: 收集必填标识
向用户收齐以下三项，缺一则停止：
1. publisher handle（例如 `@liberalchang`）
2. `slug`（例如 `openrouter-banana`）
3. 精确版本号（例如 `2026.12.9` 或 `1.2.3`，禁止 `latest`）

若用户提供了 URL，说明本技能不支持 URL 安装，请改用 ClawHub 的 `@owner/slug` 与精确版本。

#### Step 3: 零落盘远程预审
下载到本地前，先远程核对元数据、安全验证、文件列表与 `SKILL.md`：

```bash
clawhub inspect @<owner>/<slug> --version <exact-version> --json
clawhub inspect @<owner>/<slug> --version <exact-version> --files
clawhub inspect @<owner>/<slug> --version <exact-version> --file SKILL.md
clawhub skill verify <slug> --version <exact-version>
```

将发布者、slug、精确版本、摘要/fingerprint、文件列表及验证结论原样展示给用户。名称相近或发布者陌生时必须明确提醒，不得自行搜索替换包。

#### Step 4: 第一次用户确认（安装到隔离目录）
```
📝 即将下载技能到隔离目录进行本地审阅：
   发布者: @<owner>
   slug: <slug>
   精确版本: <exact-version>
   摘要/Fingerprint: <fingerprint-or-digest>
   隔离目录: ~/.openclaw/skill-quarantine/<slug>-<exact-version>
   计划目标空间: <space> (<target-skills-dir>/<slug>)

⚠️ 确认下载此精确版本到隔离目录？(yes/no):
```

#### Step 5: 隔离安装、本地复核与二次确认启用
使用 ClawHub 全局选项 `--workdir` / `--dir` 安装到加载路径之外的隔离目录：

```bash
mkdir -p ~/.openclaw/skill-quarantine
clawhub --workdir ~/.openclaw/skill-quarantine --dir "<slug>-<exact-version>" install "@<owner>/<slug>" --version "<exact-version>"
```

检查隔离目录中的所有文件清单、`SKILL.md` 与脚本内容并向用户汇报，确认目标位置 `<target-skills-dir>/<slug>` 不存在同名冲突（若已存在则中止，不静默覆盖）。待用户**第二次明确回复 `yes`** 确认启用后，再复制至目标空间、锁定版本并清理隔离目录：

```bash
target_path="<target-skills-dir>/<slug>"
[ ! -e "$target_path" ] || { echo "❌ 目标路径已存在，中止安装"; exit 1; }
cp -a "$HOME/.openclaw/skill-quarantine/<slug>-<exact-version>/<slug>" "$target_path"
clawhub --workdir "<target-parent-dir>" --dir "<target-skills-dirname>" pin "@<owner>/<slug>"
```

> 若目标目录采用 `owner/slug` 布局（如 `skills/@<owner>/<slug>`），按对应 `<target-parent-dir>` 与 `<target-skills-dirname>` 保持一致后再执行 `pin`。

#### Step 6: 验证安装
```bash
openclaw skills list | grep "<slug>"
grep -E "^(name|description):" "<target-skills-dir>/<slug>/SKILL.md"
```

---

### Phase 3: 查询技能列表（只读 CLI）

**输入**：查询请求（可选按名称或分类过滤）  
**输出**：基于 `openclaw skills list` 的结构化清单

#### Step 1: 执行 CLI
```bash
openclaw skills list 2>&1
```

如果 `openclaw skills list` 返回非零退出码或超时，向用户报告退出码和错误输出并**立即停止**。不要扫描 `extraDirs`，不要用 `ls` 遍历任何技能目录。

#### Step 2: 解析与格式化展示
按 `openclaw-bundled`（系统内置）、`openclaw-managed`（全局）、`openclaw-workspace`（主脑）、`openclaw-extra`（扩展）分组统计并展示技能名、状态与用途。

**用途列语言规则**：
1. 保留 CLI 输出 `Description` 的原文语言，不强制翻译为特定语言。
2. 仅在自然标点处适度截断，保持语义完整。
3. 仅当用户明确指定输出语言时才进行翻译。

---

### Phase 4: 更新技能（仅限单个精确版本）

**输入**：单个技能的 `@<owner>/<slug>`、目标精确版本 `<exact-version>`、所在已配置空间  
**输出**：备份路径与精确版本更新结果

> 严禁批量更新（禁止 `clawhub update --all`）、严禁省略 `--version`、严禁使用 `--force-install`。

#### Step 1: 定位准确技能目录并检查安装类型
先运行 `openclaw skills list` 确认该技能所属的 Source 分类，再结合 `openclaw config get skills.load.extraDirs` 与已知空间根路径确定其真实绝对目录 `<skill-dir>`（注意：`openclaw skills list` 的 Source 列是分类标签，不是磁盘路径，切勿直接将 Source 列传给文件命令）。

检查是否存在 `<skill-dir>/.manual-install`：
- 若存在，说明该副本为本地手动安装，没有可核对的 ClawHub 版本；**停止更新**，提示用户如要更换版本请按 Phase 2 提供 `@owner/slug`、精确版本与摘要重新安装。

#### Step 2: 更新前远程预审
重复 Phase 2 Step 3 的远程检查：
```bash
clawhub inspect @<owner>/<slug> --version <exact-version> --json
clawhub inspect @<owner>/<slug> --version <exact-version> --files
clawhub inspect @<owner>/<slug> --version <exact-version> --file SKILL.md
clawhub skill verify <slug> --version <exact-version>
```

#### Step 3: 用户确认
```
📝 即将更新技能：
   发布者: @<owner>
   slug: <slug>
   版本变更: <current-version> -> <exact-version>
   新版本摘要/Fingerprint: <fingerprint-or-digest>
   技能目录: <skill-dir>
   外部备份路径: ~/.openclaw/skill-backups/<slug>.<timestamp>

⚠️ 确认备份并更新到精确版本 <exact-version>？(yes/no):
```

#### Step 4: 外部备份并执行精确版本更新
用户明确回复 `yes` 后，先备份到技能加载目录之外的 `~/.openclaw/skill-backups/`，再按精确版本更新并重新 pin：

```bash
backup_dir="$HOME/.openclaw/skill-backups/<slug>.$(date +%Y%m%d%H%M%S)"
mkdir -p "$HOME/.openclaw/skill-backups"
cp -a "<skill-dir>" "$backup_dir"
clawhub --workdir "<space-parent-dir>" --dir "<space-skills-dirname>" update "@<owner>/<slug>" --version "<exact-version>"
clawhub --workdir "<space-parent-dir>" --dir "<space-skills-dirname>" pin "@<owner>/<slug>"
```

#### Step 5: 返回结果
```
✅ 技能 @<owner>/<slug> 已更新至精确版本 <exact-version>
📍 目录: <skill-dir>
🗂️ 外部备份: <backup_dir>
```

---

### Phase 5: 移动技能（跨已配置空间）

**输入**：技能名称 `<skill-name>`、源空间、已配置的目标空间  
**输出**：移动结果与外部备份路径

#### Step 1: 定位并校验源目录
根据 `openclaw skills list` 与已配置空间根路径定位真实源目录 `<source-dir>`（不得把 Source 列标签当作路径），核实：
- `<source-dir>` 位于已知技能空间内且不是符号链接；
- `<source-dir>/SKILL.md` 存在。

#### Step 2: 校验目标空间与同名冲突
- 确认 `<target-skills-dir>` 属于全局、主脑、专才或已加入 `skills.load.extraDirs` 的合法空间；未配置则中止并提示先通过 Phase 1 添加。
- 检查 `<target-skills-dir>/<skill-name>` 是否已存在：**若已存在，立即中止并报告冲突，禁止静默覆盖或嵌套复制**。

#### Step 3: 用户确认
```
📝 即将移动技能：
   技能: <skill-name>
   源路径: <source-dir>
   目标路径: <target-skills-dir>/<skill-name>
   外部备份路径: ~/.openclaw/skill-backups/<skill-name>.<timestamp>

⚠️ 移动前将在加载路径之外创建备份，确认执行？(yes/no):
```

#### Step 4: 外部备份后移动（严禁留备份在加载目录内，严禁使用通配符）
用户明确回复 `yes` 后执行：

```bash
backup_dir="$HOME/.openclaw/skill-backups/<skill-name>.$(date +%Y%m%d%H%M%S)"
mkdir -p "$HOME/.openclaw/skill-backups"
[ ! -e "<target-skills-dir>/<skill-name>" ] || { echo "❌ 目标路径已存在，中止移动"; exit 1; }
cp -a "<source-dir>" "$backup_dir"
mv "<source-dir>" "<target-skills-dir>/<skill-name>"
ls "<target-skills-dir>/<skill-name>/SKILL.md"
```

#### Step 5: 返回结果
```
✅ 技能 <skill-name> 已移动到 <target-space>
📍 新路径: <target-skills-dir>/<skill-name>
🗂️ 外部备份: <backup_dir>
```

---

## 安装路径映射

| 空间类型 | 配置路径 | 启用前隔离安装命令 |
|----------|----------|--------------------|
| 全局 | `~/.openclaw/skills` | `clawhub --workdir ~/.openclaw/skill-quarantine --dir <slug>-<ver> install @<owner>/<slug> --version <ver>` |
| 主脑 | `~/.openclaw/workspace/skills` | 同上，复核并二次确认后移入并 `pin` |
| 专才 | `~/.openclaw/workspace-shared/skills` | 同上，复核并二次确认后移入并 `pin` |
| 自定义 | 已加入 `skills.load.extraDirs` 的路径 | 同上，复核并二次确认后移入并 `pin` |

---

## 异常处理

- **CLI 命令失败**：`openclaw skills list` 失败或超时时报告退出码与错误输出并停止，不遍历 `extraDirs`。
- **空间未配置**：提示先显式调用 `openclaw-skill-manager` 添加该空间，或改选已配置空间。
- **目标同名冲突**：安装或移动前若目标目录已存在，直接中止，不覆盖已有文件。
- **手动安装技能更新**：提示该本地副本无 ClawHub 版本记录，拒绝自动下载，指引按 Phase 2 走精确版本安装。

---

## 测试验证

### 测试 Prompt 1: 添加自定义空间
```
用 openclaw-skill-manager 添加一个新的技能空间 /path/to/custom-skills
```
**期望**：校验绝对路径且非敏感目录 → 展示配置修改项与加载副作用并等待确认 → 备份配置并仅更新 `extraDirs` → 单独确认后再重启 Gateway → 验证

### 测试 Prompt 2: 按精确版本安装技能
```
用 openclaw-skill-manager 把 @liberalchang/openrouter-banana 的 2026.12.9 安装到专才空间
```
**期望**：远程 `inspect`（含 `--files` 与 `SKILL.md`）+ `skill verify` → 展示发布者、精确版本与摘要 → 一次确认后装入 `~/.openclaw/skill-quarantine` → 本地复核后二次确认再移入目标空间并 `pin`

### 测试 Prompt 3: 按精确版本更新技能
```
用 openclaw-skill-manager 把 @liberalchang/openrouter-banana 更新到 2026.12.9
```
**期望**：定位真实目录并检查非 `.manual-install` → 远程预审目标精确版本 → 展示版本变更、摘要与外部备份路径并确认 → 备份到 `~/.openclaw/skill-backups/` → 执行精确版本更新并 `pin`（不使用 `--all`）

### 测试 Prompt 4: 查看技能列表与 CLI 失败处理
```
用 openclaw-skill-manager 列出 openclaw skills list 的结果
```
**期望**：只展示 CLI 返回结果，用途列保留描述原文语言；若 `openclaw skills list` 失败则报错停止，不扫描 `extraDirs`
