---
name: github-open-source-release
description: >-
  Cross-harness AI Agent skill (Antigravity, WorkBuddy, DSH, Claude Code, Cursor,
  Codex, OpenClaw, and any Agent Skills compatible tool) for publishing,
  open-sourcing, releasing, or re-releasing (vNext tag) projects, scripts, CLI
  tools, or AI Agent skills/plugins/MCPs to GitHub. Trigger on: "发布到 GitHub",
  "开源发布", "发版", "更新发布", "增量发版", "上传 GitHub", "publish to GitHub",
  "open-source release", "cut a release". Covers pre-release privacy and git-history
  audits, 0-token environment checks, Conventional Commits version bumping, built-in
  GitHub online update checking (notify / safe silent auto-update), bilingual README
  generation, SHA256-verified automated GitHub Releases, and repository About SEO
  metadata setup. Do NOT trigger for routine local commits, branch merges, or normal
  PR creation/reviews.
---

# GitHub 开源项目标准发布与自动化发版规范（跨 Harness 通用版）

当用户要求将项目、脚本、CLI 工具或 AI Agent Skill/插件/MCP 上传到 GitHub 公开发布，或为已有仓库发布新版本（Tag Release）时，按本规范执行。

> **跨 Harness 路径与环境约定（必读）**：
> 1. **`<SKILL_DIR>` 解析规则**：本文中的 `<SKILL_DIR>` 指**当前被读取的 `SKILL.md` 文件所在的绝对目录**。执行任何脚本或读取模板前，必须先替换为该真实绝对路径，**严禁将 `<SKILL_DIR>` 字面量直接传入 Shell**。
> 2. **受限环境降级原则**：若当前 Harness 无本地 Shell 权限、处于断网沙箱或未安装 `gh`，不要强行重试或绕过限制——完成本地文件生成与静态检查后，将剩余的 `git` / `gh` 命令清单清晰输出给用户在本机终端执行。
> 3. **非交互/无人值守门禁**：若当前处于无人工确认的自动化流水线，流程在 **阶段 6.1** 门禁处默认止步于本地提交，**严禁未经用户明确确认直接向公网 `push` 或建仓**。

---

## 模式分流与项目分级

### 1. 发布模式（Mode Routing）
- **首次发布（Full Release）**：目标目录尚未建仓或首次规范化开源 ➔ 完整执行 **阶段 0 ~ 阶段 6**。
- **增量发版（Incremental Re-release）**：已有 GitHub 仓库发新版本（如 `v2.0.0`）➔ 走快捷通道：
  1. 确认新版本号、Changelog 要点与是否有 `alpha`/`beta`/`rc` 预发布标识；
  2. 同步 `package.json` / `plugin.json` 等版本号（若存在），并更新 `CHANGELOG.md`；
  3. **核对仓库 About 与 Topics 是否过期**：运行 `gh repo view --json description,homepageUrl,repositoryTopics` 读取线上当前值，与本次 `README.md` / `CHANGELOG.md` 对比；若存在新增核心能力、替换/移除关键组件或生态词变更，须拟定新版 `--description` 及 `--add-topic` / `--remove-topic`（若无实质变化则在门禁中注明“保持不变”）；
  4. **核对 CI 动作主版本**：检查 `.github/workflows/release.yml` 是否存在 Node.js 20 等旧版 Action 弃用提醒，必要时同步升级（`actions/checkout@v7`、`actions/setup-node@v7` / Node.js 24、`actions/setup-java@v6`、`softprops/action-gh-release@v3`）；
  5. 执行 **阶段 5**（隐私扫描 + 本地冒烟验证）；
  6. 输出发布摘要清单（含 About 变更预览）确认后，推送代码与 Tag，**如有变更则同步执行阶段 6.3**，最后执行 **阶段 6.4** 验收（并用 `gh repo view` 复核生效）。

### 2. 项目类型分级（Project Profiles）
- **Profile A（AI Agent Skill / 插件 / MCP，跨 Harness 通用）**：按目标仓库实际存在的清单文件动态对齐名称与版本（如 `SKILL.md`、`plugin.json`、`package.json`、`mcp_config.json` / `mcp.json`、`hooks.json`）；提供跨 Harness 自动识别安装脚本（`install.ps1` / `install.sh` / `install.bat`）与打包脚本。
- **Profile B（Node.js / 前端 / CLI 工具）**：按需提供 `npm` / 一键安装脚本 / Release 离线 ZIP，复用标准 `release.yml`。
- **Profile C（Python / Go / Rust / 纯脚本 / 通用仓库）**：尊重原生生态（如 `pip`/`uv`、`go install`、`cargo` 或直接下载脚本），**不强求生成 `pack-release.mjs` 或 `.bat`**。

---

## 阶段 0：前置对齐与统一命名确认（第一步必做）

在创建文件或建仓之前，若首轮对话未明确，向用户简短确认：
1. **发布模式与项目类型**：首次发布还是增量发版？属于 Profile A / B / C 哪一类？
2. **统一项目名称与大小写规范**：确认 GitHub 仓库名、README 展示标题与 Release 压缩包名称，统一采用**实意单词首字母大写（Title-Case）连字符规范**：
   - 实意词首字母大写，虚词（`in`、`for`、`of`、`to`、`and`、`the`）除非位于首位否则保持小写，专有名词/缩写保持官方大小写（如 `GitHub`、`AI`、`MCP`、`CLI`、`CN`），例如 `GitHub-Open-Source-Release`、`Antigravity-CN`、`Gemini-Web-in-Antigravity`。
   - **平台强制小写例外**：AI Agent `SKILL.md` 的 frontmatter `name`、本地 Skill 安装目录（如 `<harness-skills-dir>/<skill-id>`，涵盖 Antigravity / WorkBuddy / DSH / Claude Code / Cursor / Codex / OpenClaw 等）及 npm `package.json` 的 `name` 字段须保留全小写连字符格式（如 `github-open-source-release`），确保各 Harness 发现机制与包管理器正常解析。
3. **项目初衷与核心痛点**：提炼「为什么做这个项目」以及「与同类方案的本质差异」，写入 README。
4. **版本、协议与可见性**：确认目标版本号（如 `v1.0.0`）、简要中文更新说明、开源协议（默认 `MIT`）与仓库可见性（默认 `Public`，也可指定 `Private`）。
5. **在线更新策略（默认标配）**：默认集成 `notify` 模式（24 小时缓存提醒更新 + 一键 `--apply` 更新）；如用户希望改为安全静默自动更新（`silent`）或关闭（`off`），在此步骤一并确认。

---

## 阶段 1：0 Token 本地环境自检与准备

**不要手写重复的环境检查命令浪费 Token**，直接运行内置脚本（默认仅做非侵入式检测）：
- **Windows**：`powershell -NoProfile -ExecutionPolicy Bypass -File "<SKILL_DIR>/scripts/bootstrap-env.ps1"`
- **macOS / Linux**：`bash "<SKILL_DIR>/scripts/bootstrap-env.sh"`

脚本会自动核验并按退出码（`0` 通过 / `非 0` 阻塞）反馈：
1. `git`、`node (>= 18)`（供内置 `.mjs` 工具使用）、`gh` 是否就绪；如用户明确同意自动补装，可追加 `-Install`（Windows）或 `--install`（macOS/Linux）。
2. `gh auth status` 是否已登录，且 Token 是否包含 `repo` 与 **`workflow`** 权限（缺少 `workflow` 无法推送 `.github/workflows/*.yml`，需执行 `gh auth refresh -s repo,workflow`）。
3. `git config user.name / user.email` 是否配置（**默认直接沿用本地已配置的 Git 提交身份，无需因非 noreply 邮箱额外询问用户**）。
4. **所有非交互 Git/GH 推送命令**统一设置 `GIT_TERMINAL_PROMPT=0`、`GCM_INTERACTIVE=never` 与 `GH_PROMPT_DISABLED=1`，**严禁在无交互终端挂起等待弹窗**；如处于 Git 仓库且检测到 Detached HEAD，脚本会给出告警提醒。

---

## 阶段 2：仓库初始化与合规基础文件

1. **`LICENSE`**：默认生成 MIT License（当前年份，版权归属用户 GitHub 账号名）。
2. **`.gitignore`**：屏蔽 `node_modules/`、`.data/`、`dist/`、`*.log`、`temp_*`、`*.bak`、`.env`、`.env.*`（保留 `.env.example`）、`.DS_Store`、`Thumbs.db`。
3. **`.gitattributes`**：直接复用 `<SKILL_DIR>/templates/.gitattributes`，从 Git 层固化跨平台换行规则（`.sh`/`.mjs`/`.yml`/`.md` 强制 LF，`.bat`/`.cmd` 强制 CRLF）。
4. **元数据对齐**（Profile A/B）：按目标仓库实际存在的元数据文件，确保 `plugin.json`、`package.json`、`mcp_config.json`/`mcp.json`、`hooks.json`、`SKILL.md` 中的名称、版本号、`repository`、`homepage`、`license` 一致。
5. **社区安全与依赖更新文件**：
   - **`SECURITY.md`**：**所有公开仓库默认生成**（复用 `<SKILL_DIR>/templates/SECURITY.md`），补齐 GitHub Community Standards 与 OpenSSF Scorecard `Security-Policy`。
   - **`.github/dependabot.yml`**：复用 `<SKILL_DIR>/templates/dependabot.yml`（默认仅监控 `github-actions` 每周检查 + 7 天 `cooldown`），配合 Action SHA 锁定保持依赖最新且避免业务依赖 PR 轰炸。

---

## 阶段 3：安装脚本、Changelog 与自包含自动发版流水线

1. **安装与打包（按 Profile 适配）**：
   - 若提供在线一键安装（`install.ps1` / `install.sh`）：优先 `git clone`/`git pull`，无 `git` 时自动降级下载 GitHub `main.zip` / `main.tar.gz` 解压；Profile A 的通用 Skill 建议内置自动识别当前 Harness 的目标目录探测逻辑（支持 `-Target`/`--target` 与 `-TargetDir`/`--dir`）。
   - 若提供 Windows 离线安装脚本，优先使用英文 ASCII 文件名（如 `install.bat`），避免非中文系统路径转义或解压乱码。
   - **编码与换行硬性红线**：
     - `.sh` 脚本 **必须为 LF (`\n`)**；
     - `.bat` / `.cmd` **必须为 CRLF (`\r\n`)**，使用 `chcp 65001 >nul` 与 `goto` 错误分支（禁止在 `if (...)` 块内书写未转义括号）；
     - 含中文字符的 `.ps1` **必须保存为 UTF-8 with BOM (`EF BB BF`)**，兼容 Windows PowerShell 5.1。
2. **版本日志（`CHANGELOG.md`）**：
   - 复用 `<SKILL_DIR>/templates/CHANGELOG.md` 结构，按 `## vX.Y.Z` 章节记录简要中文更新要点；增量发版可先跑 `node "<SKILL_DIR>/scripts/next-version.mjs" --dry-run` 基于 Conventional Commits 自动推导版本号并生成草稿。
3. **云端自动发版（`.github/workflows/release.yml`）**：
   - 直接复用 `<SKILL_DIR>/templates/release.yml`（自包含内联 Changelog 提取脚本，**不依赖本机 `<SKILL_DIR>`**）；
   - 顶层 `permissions: {}`，在 `jobs.release` 中声明最小权限 `contents: write`；全部 Action 锁定 40 位 Commit SHA（Node 24 兼容：`checkout@v7` + `persist-credentials: false`、`setup-node@v7`、`softprops/action-gh-release@v3`）；
   - 自动识别 `pnpm`/`yarn`/`npm` 锁文件、完整 SemVer prerelease 正则与 `make_latest` 防污染、无 Changelog 匹配时自动回退 `generate_release_notes: true`；公开仓可按模板注释启用 `actions/attest-build-provenance`。
4. **在线更新检测与自更新机制（默认标配）**：
   - 复制 `<SKILL_DIR>/templates/check-update.mjs` 至目标仓库 `scripts/check-update.mjs`，替换 `REPO_OWNER`、`REPO_NAME` 及 `DEFAULT_MODE`（默认 `notify`，可选 `silent` / `off`）；
   - 核心保障：基于 GitHub Latest Release API + `24h` 用户私有缓存（`%LOCALAPPDATA%` / `~/.cache` 按 `owner__repo.json` 隔离）+ `ETag` (`304`) 省配额 + `GITHUB_TOKEN`/`GH_TOKEN` 读取 + `CI`/`NO_UPDATE_NOTIFIER` 门控（保留 Hook/Agent 非 TTY 入口提示）+ `stderr` 输出 + 并发目录锁与 `prevHead` 回滚记录 + `DISABLE_UPDATE_CHECK=1` 开关；`silent` 模式仅在干净 Git 工作区执行 `git pull --ff-only`，存在未提交修改时自动降级为 `notify` 提醒，**绝不覆盖用户本地改动**；
   - 按 Profile 集成：
     - **Profile A（通用 Skill / CLI / 插件）**：在自检或入口脚本中非阻塞调用 `scripts/check-update.mjs`，并在 README 给出手动检查与 `--apply` 一键更新命令；**仅当目标仓库包含 `hooks.json` 或面向支持 `SessionStart` + `${PLUGIN_ROOT}` 钩子协议的插件（如 Antigravity 插件）时**，才合并 `<SKILL_DIR>/templates/update-hook.json`；
     - **Profile B（Node.js / CLI）**：在入口/自检命令中非阻塞调用 `scripts/check-update.mjs`；
     - **Profile C（其他语言 / 通用仓库）**：按需直接复用 `scripts/check-update.mjs` 或按同协议提供原生版本检测。

---

## 阶段 4：中英双语 README（默认中文）+「项目初衷」

直接基于 `<SKILL_DIR>/templates/README.zh.md` 与 `<SKILL_DIR>/templates/README.en.md` 生成：
1. **`README.md`（默认中文）**：
   - 顶部语言切换栏：`**中文** | [English](README.en.md)`；
   - 标题、徽章（License / Latest Release / Platform）；
   - **💡 项目初衷**（痛点背景 + 方案差异）；
   - 核心特性、效果截图（有图使用 `<picture>` 暗色/亮色自适应，**无图时直接省略该段落，严禁残留空占位符**）、前置要求、安装方式（按 Profile 裁剪；Profile A 建议包含 AI Agent 对话自动安装说明）、使用说明（含「检查与更新」命令及 `DISABLE_UPDATE_CHECK=1` 关闭说明）、目录结构、FAQ、开源协议。
2. **`README.en.md`（同步英文版）**：
   - 顶部语言切换栏：`[中文](README.md) | **English**`；
   - 与中文版结构完全对应的英文文档（含 `Why This Project`）。

---

## 阶段 5：0 Token 强制隐私审查与本地冒烟验证

在 `git commit` 与 `git push` 之前，**必须**完成以下两项检查：

1. **隐私、密钥与换行符扫描**：
   ```bash
   # 扫描真实暂存区（git show :file），默认密钥脱敏输出，含中文路径、单反斜杠个人路径、现代 API Key/高熵、敏感文件名、.sh/.bat EOL、.ps1 BOM 与相对链接校验
   node "<SKILL_DIR>/scripts/privacy-check.mjs" --strict-empty --check-links
   ```
   - 合法示例或占位符误报可在行尾或上一行添加 `gosr:allow`（兼容 `gitleaks:allow` / `pragma: allowlist secret`）豁免；需要复查被忽略项时加 `--strict-ignore`。
   - 若目标仓库**原本已有本地 Git 历史**，必须额外审计历史提交与全量跟踪文件：
     ```bash
     node "<SKILL_DIR>/scripts/privacy-check.mjs" --all --history --check-links
     ```
   - 若发现历史泄漏，**严禁直接推送**，需先引导用户清理历史或重新初始化干净仓库。
   - 确认 **0 泄漏（exit 0）** 后才允许提交推送。

2. **本地冒烟验证**：
   - 校验 `node "<SKILL_DIR>/scripts/extract-changelog.mjs" --tag vX.Y.Z` 可正常提取非空中文说明；
   - 如已集成 `scripts/check-update.mjs`，执行 `node scripts/check-update.mjs --current v0.0.1 --force --json` 验证版本比较与离线容错正常；
   - 如有打包脚本（如 `scripts/pack-release.mjs`），本地试跑一次并检查 ZIP 目录清单与 `SHA256SUMS.txt`，验证后清理临时 `dist/` 产物。

---

## 阶段 6：确认门禁、建仓推送、About 补全与 Release 验收

1. **公开推送前确认门禁（Gate）**：
   向用户展示简明发布摘要：**仓库名、可见性（Public/Private）、目标 Tag、文件数、隐私扫描结果、About 简介/Topics 变更（保持不变 / 拟更新对比）、Release Notes 预览**，确认无误后再执行远程操作。
2. **建仓与推送**：
   - 远程仓库不存在时：`gh repo create <owner>/<repo> --public`（或 `--private`）并推送 `main`。
   - 已有远程仓库时：安全合并后推送 `main`。
3. **补全仓库右侧 About 信息与可搜索匹配性（GitHub SEO）**：
   使用 `gh repo edit <owner>/<repo>` 设置：
   - `--description`（默认中文，与 `README.md` / `CHANGELOG.md` 保持一致；若用户要求面向纯英文受众可改用英文或中英双语），并遵循以下**搜索匹配优化规范**：
     - **长度控制**：建议 **80~220 字符**（上限 350），在 GitHub 搜索结果卡片中信息密度高且不易截断；
     - **三类核心关键词自然嵌入**：① **生态/平台词**（按项目实际归属填写，如 `AI Agent`、`Agent Skills`、`GitHub`、`Antigravity`、`Claude Code`、`WorkBuddy` 等）；② **核心能力与痛点词 + 中英互补词**（如 `开源发布`、`隐私脱敏/密钥扫描`、`GitHub Actions`、`双语 README`、`SHA256`、`0 Token`）；③ **产物形态词**（如 `Skill`、`MCP`、`CLI`）；
     - **去虚词**：避免“强大/神器/极致”等空泛修饰，全部使用可被检索的具体功能词。
   - `--homepage`（优先项目官网/文档 URL，无官网时设为 `https://github.com/<owner>/<repo>/releases/latest`）
   - **8~15 个 `--add-topic`（增量发版同步 `--remove-topic`）**：补充描述中未展开的英文同义词与生态标签（如 `secret-scanning`、`github-actions`、`release-automation`、`agent-skills`），与中文简介形成中英双语检索矩阵；若增量发版移除了某核心组件或旧技术栈，须同步执行 `--remove-topic <old-topic>` 清理过期标签。
4. **打标签并验收 Release**：
   - `git tag -a vX.Y.Z -m "vX.Y.Z"` & `git push origin vX.Y.Z` 触发云端 Release。
   - 如需本地补录/更新已有 Release 正文，可用 `node "<SKILL_DIR>/scripts/extract-changelog.mjs" --tag vX.Y.Z --out release-notes.md` 后执行 `gh release edit`。
   - 等待 Actions 完成后，使用 `gh repo view` 与 `gh release view vX.Y.Z` 验收：确认 About 信息已生效、中文 Release Notes、附件与 `SHA256SUMS.txt` 均已就绪。
