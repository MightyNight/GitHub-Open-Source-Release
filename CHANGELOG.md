# Changelog

All notable changes to `GitHub-Open-Source-Release` will be documented in this file.

## v2.2.0 (2026-12-30)

### 安全与加固 (Security & Hardening)
- **GitHub Actions 供应链加固（`T3` + `R01`）**：`.github/workflows/release.yml` 与 `templates/release.yml` 全部 Action 锁定 40 位 Commit SHA（Node 24）、顶层 `permissions: {}`（最小权限下沉 job 级）、`persist-credentials: false`、完整 SemVer 预发布正则与 `make_latest` 防抢占；本仓库同步启用 `actions/attest-build-provenance`（SLSA 构建溯源）。
- **隐私扫描安全升级（`R02` + `R03` + `R09`）**：`privacy-check.mjs` 默认脱敏输出命中密钥（`--no-redact` 可选）、重写 `--history` 修复规则漏检与遇二进制整段跳过并精确输出 commit SHA 与文件路径、新增含中文 `.ps1` UTF-8 BOM 校验、新增 `gosr:allow` 行内忽略（`--strict-ignore` 审计）、内置锁文件/占位符/示例 Key 白名单、结合 Git 索引跳过 symlink，并扩充现代云/AI 密钥规则、关键词预过滤与条件式 Shannon 熵检测。
- **安装脚本安全加固（`R04`）**：`install.ps1` / `install.sh` 支持 `-Version`/`--version`（及 `SKILL_VERSION`）、强制 HTTPS + TLS 1.2、非 Git 安装优先拉取 Release 并校验 `SHA256SUMS.txt`、先解压校验再备份旧目录（修复 `install.sh` 先删旧目录风险）；`install.bat` 覆盖前备份并支持 `/nopause` 与 `CI` 跳过 `pause`。

### 新增与优化 (Added & Changed)
- **在线更新检测升级（`R05` + `R08`）**：`check-update.mjs`（含模板）缓存迁至用户私有目录（`owner__repo.json`）、增加 `CI`/`NO_UPDATE_NOTIFIER` 门控（保留 Hook/Agent 非 TTY 入口提示）、提示改输出 `stderr`、支持 `GITHUB_TOKEN`/`GH_TOKEN`、`ETag` (`304`) 省配额、并发目录锁、更新前 `prevHead` 回滚记录、动态可执行路径与标准 SemVer 2.0 比较。
- **发版与版本推导工具链（`R06` + `R10`）**：新增零依赖 `scripts/next-version.mjs`（Conventional Commits 版本推导 + 草稿生成）；`templates/release.yml` 按锁文件分流 `pnpm`/`yarn`/`npm` 并支持 `generate_release_notes` 兜底；`scripts/pack-release.mjs` 参数化通用化；`scripts/extract-changelog.mjs` 支持附加 `Full Changelog` Compare 链接。
- **社区质量、CI 与触发优化（`R07` + `R11` + `R12` + `R13` + `R14` + `R20`）**：新增 `templates/dependabot.yml` 与本仓库 `.github/dependabot.yml` / `.github/workflows/ci.yml`；`SECURITY.md` 升级为公开仓默认生成；`SKILL.md` 补充中文触发词、Negative Scope 与 `GH_PROMPT_DISABLED=1`；修复 `bootstrap-env.sh` `apt` 空包名与 `bootstrap-env.ps1` Node 升级后复验，并增加 Detached HEAD 告警；双语 README 模板增首屏导航、Workflow 徽章与暗色 `<picture>` 示例；`privacy-check.mjs` 支持 `--check-links` 相对链接校验；澄清 `v1.0.0` 关于隐私邮箱提示的历史表述。

## v2.1.0 (2026-12-28)

### 新增与优化 (Added & Changed)
- **增量发版强制核对 About 简介与 Topics**：修复此前 Incremental Re-release 快捷通道跳过阶段 6.3 导致线上描述与标签陈旧的问题；发版前自动对比 `gh repo view` 线上值与最新 `README.md` / `CHANGELOG.md`，并在发布确认门禁（阶段 6.1）中必填「About 变更预览」。
- **支持清理过期标签**：阶段 6.3 新增 `--remove-topic` 清理已移除组件/旧技术栈对应的历史标签，并将推荐 Topics 数量调整为 8~15 个高相关词。
- **消除 GitHub Actions Node.js 20 弃用警告**：升级本仓库 `.github/workflows/release.yml` 与通用模板 `templates/release.yml` 至最新主版本（`actions/checkout@v7`、`actions/setup-node@v7` / Node.js 24、`softprops/action-gh-release@v3`），并在 `SKILL.md` 增量发版与阶段 3 规范中明确最新主版本标准（含 `actions/setup-java@v6`）。

## v2.0.0 (2026-12-21)

### 新增与升级 (Added & Changed)
- **全面升级为跨 Harness 通用版 AI Agent Skill**：支持 Antigravity、WorkBuddy、DSH、Claude Code、Cursor、Codex、OpenClaw、Windsurf 及所有遵循 `SKILL.md` 开放标准的 Agent Harness，同时保持 Antigravity 100% 向下兼容（零配置迁移）。
- **智能自动识别安装（零人工介入）**：
  - 升级 `install.ps1`、`install.sh`、`install.bat`，内置「环境变量 → 父进程链 → 本机目录」三级自动探测机制；通过任意 Harness 对话调用安装时自动落位对应 Skills 目录，并支持 `-Target`/`--target`（含 `all` 多端同步）与 `-TargetDir`/`--dir`（及 `SKILL_TARGET` / `SKILL_TARGET_DIR` 环境变量）。
  - 在中英双语 README 中新增「AI Agent 对话自动安装」协议块与多 Harness 默认路径对照表，引导任意 Agent 一步完成零介入安装。
- **规范解耦与受限环境降级**：
  - 在 `SKILL.md` 顶部明确 `<SKILL_DIR>` 绝对路径解析规则、无 Shell/断网沙箱降级原则与非交互模式确认门禁；
  - 将 Profile A 泛化为跨 Harness 通用的 AI Agent Skill/插件/MCP，动态对齐实际存在的清单文件，并将 `update-hook.json` 调整为按钩子协议按需集成。

## v1.1.0 (2026-12-07)

### 新增 (Added)
- **在线更新检测与自更新标准（默认标配）**：
  - 新增可复用模板 `templates/check-update.mjs` 与 `templates/update-hook.json`，支持 GitHub Latest Release 检测、24 小时 `os.tmpdir()` 节流缓存、离线/超时静默容错及 `DISABLE_UPDATE_CHECK=1` 关闭开关。
  - 支持 `notify`（默认，输出版本对比、更新摘要与一键更新指令）与 `silent` / `--apply`（仅在干净 Git 工作区执行 `git pull --ff-only`，存在未提交修改时自动降级为提醒，绝不覆盖本地改动）。
  - 本 Skill 已同步集成 `scripts/check-update.mjs`，并在 `bootstrap-env.ps1` / `bootstrap-env.sh` 中非阻塞接入自动检测。

## v1.0.1 (2026-12-04)

### 优化 (Changed)
- **实意词首字母大写命名规范**：在 `SKILL.md` 阶段 0 新增 Title-Case 命名标准，GitHub 仓库、展示标题与 Release 包名统一采用实意词首字母大写（如 `GitHub-Open-Source-Release`），同时明确保留 Antigravity `SKILL.md` `name` 与本地 Skill 目录的小写兼容例外。
- **GitHub 搜索匹配性（SEO）规范**：在 `SKILL.md` 阶段 6 补充 About 简介长度（80~220 字符）、生态词/痛点词/产物词三要素嵌入及 6~10 个英文 Topics 矩阵规范。
- **仓库更名与脚本健壮性**：将 GitHub 仓库与发行包正式更名为 `GitHub-Open-Source-Release`，并增强 `install.ps1` / `install.sh` 对解压目录的自适应匹配。

## v1.0.0 (2026-12-02)

### 新增 (Added)
- **7 阶段标准发布规范**：支持「首次发布」与「增量发版（vNext）」双模式，以及 Antigravity 插件/Skill、Node.js/CLI、通用仓库三类项目分级。
- **0 Token 本地工具链**：
  - `scripts/bootstrap-env.ps1` / `bootstrap-env.sh`：非侵入式检测 `git`、`node >= 18`、`gh`、Token 权限（`repo` + `workflow`）与 Git 身份（注：`v1.0.1` 起已调整为默认直接沿用本地 Git 身份，不再提示隐私邮箱）。
  - `scripts/privacy-check.mjs`：基于暂存区真实 Blob 扫描（支持中文路径、单/双反斜杠个人路径、设备名、邮箱、各类 API Key/Token、敏感文件名、`.sh`/`.bat` 换行符），支持 `--all --history` 审计历史提交。
  - `scripts/extract-changelog.mjs` & `scripts/pack-release.mjs`：自动提取版本说明、生成离线 ZIP 与 `SHA256SUMS.txt`。
- **可复用模板库（`templates/`）**：内置自包含 `.github/workflows/release.yml`、`CHANGELOG.md`、`.gitattributes`、`SECURITY.md` 与中英双语 README 模板。
- **开箱即用安装与发版**：提供 `install.ps1`、`install.sh`、`install.bat`、双语 README 与自动化 GitHub Release 流水线。
