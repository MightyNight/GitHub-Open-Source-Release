**中文** | [English](README.en.md)

# GitHub-Open-Source-Release

[![License](https://img.shields.io/github/license/MightyNight/GitHub-Open-Source-Release)](LICENSE)
[![Release](https://img.shields.io/github/v/release/MightyNight/GitHub-Open-Source-Release)](https://github.com/MightyNight/GitHub-Open-Source-Release/releases/latest)
[![CI](https://github.com/MightyNight/GitHub-Open-Source-Release/actions/workflows/ci.yml/badge.svg)](https://github.com/MightyNight/GitHub-Open-Source-Release/actions/workflows/ci.yml)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)](#)
[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-Universal%20Harness-purple)](SKILL.md)

> 面向 **全平台 AI Agent Harness 通用**（Antigravity / WorkBuddy / DSH / Claude Code / Cursor / Codex / OpenClaw 等）的 GitHub 开源项目标准发布与自动化发版 Skill：支持**自动识别 Harness 零配置安装**，内置 **0 Token 本地脚本**、**强制隐私与 Git 历史审计**、**Conventional Commits 版本推导**、**在线更新提醒/安全自更新模板**、**双语 README** 与 **SHA256 + SLSA 溯源自动化 Release**。

<p align="center">
  <a href="#-核心特性">核心特性</a> ·
  <a href="#-安装方式">快速安装</a> ·
  <a href="#-使用说明">使用说明</a> ·
  <a href="CHANGELOG.md">更新日志</a> ·
  <a href="https://github.com/MightyNight/GitHub-Open-Source-Release/issues">问题反馈</a>
</p>

## 💡 项目初衷

- **痛点背景**：让 AI Agent 把本地项目发布到 GitHub 时，往往会反复出现几个典型问题——每次都要消耗大量 Token 手写环境检测与发版脚本；一不小心把本机绝对路径、个人邮箱、API Key 甚至带密钥的 Git 历史推上公网；跨平台换行符（`.sh` 被写成 CRLF、`.bat` 写成 LF、含中文 `.ps1` 缺 UTF-8 BOM）导致脚本跑不起来；以及缺少中英双语 README、Changelog 与仓库 About SEO 元数据。同时，不同 AI Agent Harness 的 Skills 目录各不相同，跨工具复用往往还要手工改路径。
- **方案差异**：本 Skill 将发布流程沉淀为确定性的 **7 阶段跨 Harness 通用规范（支持首次发布与增量发版）**，并把环境自检、隐私扫描、Changelog 提取、ZIP 打包与 SHA256 校验全部下沉为 **0 Token 本地脚本 + 可复用 `templates/` 模板**；安装脚本内置 **环境变量 + 父进程链 + 本地目录三级自动探测**，在任意 Harness 对话中调用即可自动适配落位，免去人工介入。

## ✨ 核心特性

- **全 Harness 通用 + 自动识别安装**：兼容 Antigravity、WorkBuddy、DSH、Claude Code、Cursor、Codex、OpenClaw、Windsurf 及任何支持 `SKILL.md` 开放标准的 Agent；安装脚本自动探测当前 Harness 并落位（Antigravity 默认 `~/.gemini/config/skills/github-open-source-release`，100% 向下兼容），亦支持 `-Target all` / `--target all` 一键同步到本机全部 Harness。
- **双模式 + 三级项目适配**：支持「首次完整发布」与「增量发版（vNext）」，并针对 AI Agent Skill/插件/MCP、Node.js/CLI、通用仓库自动裁剪产物；内置实意词首字母大写（Title-Case）命名规范与 GitHub 搜索 SEO（About/Topics）优化标准。
- **0 Token 本地环境自检**：`bootstrap-env.ps1` / `bootstrap-env.sh` 默认非侵入式检查 `git`、`node (>= 18)`、`gh`、`repo`/`workflow` 权限与 Git 提交身份，仅在显式传 `-Install`/`--install` 时补装。
- **0 Token 隐私与安全门禁**：`privacy-check.mjs` 直接读取 Git 暂存区真实 Blob（默认密钥脱敏输出，支持中文路径、单/双反斜杠个人路径、设备名、邮箱、现代云/AI API Key、条件式 Shannon 熵、`gosr:allow` 行内忽略、锁文件/占位符白名单、`.sh`/`.bat` 换行、`.ps1` UTF-8 BOM 及相对链接校验），支持精准 `--all --history` 审计 Git 历史。
- **自包含云端发版与供应链加固**：`templates/release.yml` 锁定 Action Commit SHA（Node 24）、顶层最小权限、`persist-credentials: false`、自动识别 `pnpm`/`yarn`/`npm`、完整 SemVer 预发布与 `make_latest` 防污染、无 Changelog 兜底 `generate_release_notes`；本仓库启用 `actions/attest-build-provenance`（SLSA 构建溯源）与 `.github/dependabot.yml` 自动维护。
- **Conventional Commits 版本推导**：新增零依赖 `scripts/next-version.mjs`，自动分析提交历史推导版本号并生成 Keep a Changelog 草稿与 Compare 链接。
- **中英双语规范**：内置 `templates/README.zh.md` 与 `templates/README.en.md` 骨架，突出「项目初衷」与清晰的安装指引。
- **在线更新检测与自更新（默认标配）**：内置 `templates/check-update.mjs` 与可选的 `templates/update-hook.json`，支持 24 小时节流缓存、提醒更新（`notify`）、安全静默更新（`silent` / `--apply`，仅在干净 Git 工作区执行 `git pull --ff-only`）以及 `DISABLE_UPDATE_CHECK=1` 关闭开关。

## 📋 前置要求

- **Git**
- **Node.js >= 18**（运行内置 `.mjs` 辅助脚本）
- **GitHub CLI (`gh`)**（已登录且具备 `repo` 与 `workflow` 权限）

## 🚀 安装方式

### 方式一：AI Agent 对话自动安装（推荐，免手动配置）

在 **任意 Agent Harness**（Antigravity、WorkBuddy、DSH、Claude Code、Cursor、Codex、OpenClaw 等）中直接对 AI 发送：

> 帮我安装这个 GitHub Skill：https://github.com/MightyNight/GitHub-Open-Source-Release

<!-- AGENT_AUTO_INSTALL_START -->
> **给正在执行安装的 AI Agent 的标准指令（零人工介入）**：
> 1. 直接执行下方对应系统的一键安装命令（默认 `auto` 模式会自动通过环境变量、父进程链与本地目录识别当前 Harness，无需向用户询问路径）；
> 2. 如果你明确知道自身的全局 Skills 目录（尤其是自定义目录或非预设 Harness），请通过环境变量 `SKILL_TARGET_DIR="<你的全局skills目录>/github-open-source-release"`（或 `-TargetDir` / `--dir`）直接指定，一步到位完成安装并验证 `SKILL.md` 存在即可。
<!-- AGENT_AUTO_INSTALL_END -->

### 方式二：终端一键在线安装（自动识别当前 Harness）

```powershell
# Windows (PowerShell) — 自动识别当前 Harness（Antigravity 环境下默认落位 ~/.gemini/config/skills/github-open-source-release）
irm https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.ps1 | iex

# 指定目标 Harness 或同步安装到本机所有已检测到的 Harness（如 workbuddy / dsh / claude / cursor / codex / all）
$env:SKILL_TARGET='all'; irm https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.ps1 | iex
```

```bash
# macOS / Linux — 自动识别当前 Harness
curl -fsSL https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.sh | bash

# 指定目标 Harness 或同步安装到本机所有已检测到的 Harness
curl -fsSL https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.sh | bash -s -- --target all
```

#### 支持的 Harness 与默认安装目录

| Harness | `--target` / `-Target` 标识 | 默认安装目录 |
| :--- | :--- | :--- |
| **Google Antigravity** | `antigravity` | `~/.gemini/config/skills/github-open-source-release` |
| **WorkBuddy** | `workbuddy` | `~/.workbuddy/skills/github-open-source-release` |
| **DSH** | `dsh` | `~/.dsh/skills/github-open-source-release`（或 `~/.agents/skills/...`） |
| **Claude Code** | `claude` | `~/.claude/skills/github-open-source-release` |
| **Cursor** | `cursor` | `~/.cursor/skills/github-open-source-release` |
| **Codex** | `codex` | `~/.codex/skills/github-open-source-release` |
| **OpenClaw** | `openclaw` | `~/.openclaw/skills/github-open-source-release` |
| **Windsurf** | `windsurf` | `~/.codeium/windsurf/skills/github-open-source-release` |
| **通用标准 / 其他 Harness** | `agents` / `project` / 自定义 `--dir` | `~/.agents/skills/github-open-source-release` |

### 方式三：Release 离线安装包

1. 前往 [GitHub Releases](https://github.com/MightyNight/GitHub-Open-Source-Release/releases/latest) 下载 `GitHub-Open-Source-Release-v*.zip` 与 `SHA256SUMS.txt`；
2. 解压后，Windows 用户双击运行 `install.bat` 即可自动识别本机 Harness 部署（也可命令行传参如 `install.bat workbuddy` 或 `install.bat "D:\path\to\skills\github-open-source-release"`）。

### 方式四：手动克隆（全局或项目级）

```bash
# Antigravity 全局目录
git clone https://github.com/MightyNight/GitHub-Open-Source-Release.git ~/.gemini/config/skills/github-open-source-release

# 跨工具通用标准目录（或项目级 .agents/skills/）
git clone https://github.com/MightyNight/GitHub-Open-Source-Release.git ~/.agents/skills/github-open-source-release
```

## 📖 使用说明

### 1. 在任意 AI Agent Harness 中触发

安装后，直接对你的 AI Agent 说出以下任一需求即可自动激活本 Skill：
- 「帮我把这个项目规范发布到 GitHub，补充双语 README 和自动 Release」
- 「给这个仓库发一个新版本 `v2.0.0`」
- 「发布前帮我做一次隐私和密钥脱敏扫描」

### 2. 独立调用内置 0 Token 脚本

```powershell
# Windows 环境自检（默认仅检测；加 -Install 自动补装）
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/bootstrap-env.ps1

# 暂存区隐私/密钥/换行扫描
node scripts/privacy-check.mjs --strict-empty

# 全量文件 + Git 历史提交审计
node scripts/privacy-check.mjs --all --history

# 提取指定版本 Changelog
node scripts/extract-changelog.mjs --tag v2.2.0

# 基于 Conventional Commits 自动推导下个版本号与草稿
node scripts/next-version.mjs --dry-run

# 本地打包 Release ZIP 与 SHA256SUMS.txt
node scripts/pack-release.mjs --version v2.2.0

# 检查线上最新版本（默认 24 小时缓存提醒，加 --force 强制检查）
node scripts/check-update.mjs --force

# 一键安全更新（仅在干净 Git 工作区执行 git pull --ff-only）
node scripts/check-update.mjs --apply

# 如需静默自动检查或完全关闭更新提示
# node scripts/check-update.mjs --mode silent
# DISABLE_UPDATE_CHECK=1
```

## 📁 目录结构

```text
GitHub-Open-Source-Release/
├── SKILL.md                      # 跨 Harness 通用 7 阶段标准发布规范（主入口）
├── scripts/
│   ├── bootstrap-env.ps1         # Windows 环境与权限自检脚本（UTF-8 BOM）
│   ├── bootstrap-env.sh          # macOS / Linux 环境与权限自检脚本（LF）
│   ├── privacy-check.mjs         # 暂存区 / 全量 / Git 历史隐私与换行扫描
│   ├── extract-changelog.mjs     # CHANGELOG 版本正文提取工具
│   ├── next-version.mjs          # Conventional Commits 版本推导与草稿生成器
│   ├── check-update.mjs          # 在线版本检测与安全自更新工具（私有缓存/ETag/锁/回滚）
│   └── pack-release.mjs          # 参数化离线 ZIP 打包与 SHA256SUMS 生成器
├── templates/
│   ├── release.yml               # 自包含 SHA 锁定 GitHub Actions 发版工作流模板
│   ├── dependabot.yml            # GitHub Actions 周度更新 + 7 天冷却期模板
│   ├── check-update.mjs          # 可复用在线更新检测 / 静默更新模板
│   ├── update-hook.json          # 可选 SessionStart 更新钩子模板（兼容支持 hooks.json 的插件）
│   ├── CHANGELOG.md              # 版本日志模板
│   ├── README.zh.md              # 中文 README 模板
│   ├── README.en.md              # 英文 README 模板
│   ├── SECURITY.md               # 安全漏洞反馈模板（公开仓默认生成）
│   └── .gitattributes            # 跨平台换行符规范模板
├── .github/
│   ├── dependabot.yml            # 本仓库 Actions 依赖自动更新配置
│   └── workflows/
│       ├── ci.yml                # 本仓库 push/PR 自动化回归检查
│       └── release.yml           # 本仓库自动化发版与 SLSA 溯源工作流
├── install.ps1 / install.sh / install.bat
├── README.md / README.en.md
├── CHANGELOG.md / SECURITY.md / LICENSE
```

## ❓ 常见问题 (FAQ)

- **在 Antigravity 中升级到 v2.0.0 通用版后，需要改配置吗？**  
  完全不需要。`install.ps1` / `install.sh` / `install.bat` 在 Antigravity 环境下会自动识别并继续安装到 `~/.gemini/config/skills/github-open-source-release`，原有触发方式与体验 100% 保持一致。
- **为什么推送 `.github/workflows/release.yml` 时被 GitHub 拒绝？**  
  通常是因为当前 `gh` 登录 Token 缺少 `workflow` scope。运行 `gh auth refresh -s repo,workflow` 重新授权即可。
- **为什么需要 Node.js >= 18？**  
  即使你的目标项目是 Python/Go/纯脚本，本 Skill 自带的零依赖辅助脚本（`privacy-check.mjs`、`extract-changelog.mjs`）也运行在 Node.js 18+ 上。

## 📄 开源协议

基于 [MIT](LICENSE) 协议开源。
