**中文** | [English](README.en.md)

# GitHub-Open-Source-Release

[![License](https://img.shields.io/github/license/MightyNight/GitHub-Open-Source-Release)](LICENSE)
[![Release](https://img.shields.io/github/v/release/MightyNight/GitHub-Open-Source-Release)](https://github.com/MightyNight/GitHub-Open-Source-Release/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)](#)
[![Antigravity](https://img.shields.io/badge/Antigravity-Skill-purple)](SKILL.md)

> 面向 **Antigravity** 的 GitHub 开源项目标准发布与自动化发版 Skill：集 **0 Token 本地脚本**、**强制隐私/Git 历史审计**、**可复用模板库**、**双语 README** 与 **SHA256 自动化 Release** 于一体。

## 💡 项目初衷

- **痛点背景**：让 AI 助手把本地项目发布到 GitHub 时，往往会反复出现几个典型问题——每次都要消耗大量 Token 手写环境检测与发版脚本；一不小心把本机绝对路径、个人邮箱、API Key 甚至带密钥的 Git 历史推上公网；跨平台换行符（`.sh` 被写成 CRLF、`.bat` 写成 LF、含中文 `.ps1` 缺 UTF-8 BOM）导致脚本跑不起来；以及缺少中英双语 README、Changelog 与仓库 About 元数据。
- **方案差异**：本 Skill 将发布流程沉淀为确定性的 **7 阶段规范（支持首次发布与增量发版）**，并把环境自检、隐私扫描、Changelog 提取、ZIP 打包与 SHA256 校验全部下沉为 **0 Token 本地脚本 + 可复用 `templates/` 模板**，既省 Token 又守住安全红线。

## ✨ 核心特性

- **双模式 + 三级项目适配**：支持「首次完整发布」与「增量发版（vNext）」，并针对 Antigravity 插件/Skill、Node.js/CLI、通用仓库自动裁剪产物；内置实意词首字母大写（Title-Case）命名规范与 GitHub 搜索 SEO（About/Topics）优化标准。
- **0 Token 本地环境自检**：`bootstrap-env.ps1` / `bootstrap-env.sh` 默认非侵入式检查 `git`、`node (>= 18)`、`gh`、`repo`/`workflow` 权限与 Git 提交身份，仅在显式传 `-Install`/`--install` 时补装。
- **0 Token 隐私与安全门禁**：`privacy-check.mjs` 直接读取 Git 暂存区真实 Blob（支持中文路径、单/双反斜杠个人路径、设备名、邮箱、主流 API Key/Token、敏感文件名及 `.sh`/`.bat` 换行符），支持 `--all --history` 审计 Git 历史。
- **自包含云端发版模板**：`templates/release.yml` 内联 Changelog 提取与 `SHA256SUMS.txt` 生成逻辑，支持 `-alpha`/`-beta`/`-rc` 自动标记为 Pre-release，不依赖本地 Skill 目录。
- **中英双语规范**：内置 `templates/README.zh.md` 与 `templates/README.en.md` 骨架，突出「项目初衷」与清晰的安装指引。
- **在线更新检测与自更新（默认标配）**：内置 `templates/check-update.mjs` 与 `templates/update-hook.json`，支持 24 小时节流缓存、提醒更新（`notify`）、安全静默更新（`silent` / `--apply`，仅在干净 Git 工作区执行 `git pull --ff-only`）以及 `DISABLE_UPDATE_CHECK=1` 关闭开关。

## 📋 前置要求

- **Git**
- **Node.js >= 18**（运行内置 `.mjs` 辅助脚本）
- **GitHub CLI (`gh`)**（已登录且具备 `repo` 与 `workflow` 权限）

## 🚀 安装方式

### 方式一：一键在线安装（推荐）

默认安装到全局目录 `~/.gemini/config/skills/github-open-source-release`：

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.ps1 | iex
```

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.sh | bash
```

### 方式二：Release 离线安装包

1. 前往 [GitHub Releases](https://github.com/MightyNight/GitHub-Open-Source-Release/releases/latest) 下载 `GitHub-Open-Source-Release-v*.zip` 与 `SHA256SUMS.txt`；
2. 解压后，Windows 用户双击运行 `install.bat` 即可自动部署到 `%USERPROFILE%\.gemini\config\skills\github-open-source-release`。

### 方式三：手动克隆（全局或项目级）

```bash
# 全局安装（所有项目生效）
git clone https://github.com/MightyNight/GitHub-Open-Source-Release.git ~/.gemini/config/skills/github-open-source-release

# 或仅安装到当前工作区
git clone https://github.com/MightyNight/GitHub-Open-Source-Release.git .agents/skills/github-open-source-release
```

## 📖 使用说明

### 1. 在 Antigravity 中触发

安装后，直接对 Antigravity 说出以下任一需求即可自动激活本 Skill：
- 「帮我把这个项目规范发布到 GitHub，补充双语 README 和自动 Release」
- 「给这个仓库发一个新版本 `v1.2.0`」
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
node scripts/extract-changelog.mjs --tag v1.0.0

# 本地打包 Release ZIP 与 SHA256SUMS.txt
node scripts/pack-release.mjs --version v1.1.0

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
├── SKILL.md                      # 7 阶段标准发布规范（主入口）
├── scripts/
│   ├── bootstrap-env.ps1         # Windows 环境与权限自检脚本（UTF-8 BOM）
│   ├── bootstrap-env.sh          # macOS / Linux 环境与权限自检脚本（LF）
│   ├── privacy-check.mjs         # 暂存区 / 全量 / Git 历史隐私与换行扫描
│   ├── extract-changelog.mjs     # CHANGELOG 版本正文提取工具
│   ├── check-update.mjs          # 在线版本检测与安全自更新工具
│   └── pack-release.mjs          # 离线 ZIP 打包与 SHA256SUMS 生成器
├── templates/
│   ├── release.yml               # 自包含 GitHub Actions 发版工作流模板
│   ├── check-update.mjs          # 可复用在线更新检测 / 静默更新模板
│   ├── update-hook.json          # Antigravity 插件 SessionStart 更新钩子模板
│   ├── CHANGELOG.md              # 版本日志模板
│   ├── README.zh.md              # 中文 README 模板
│   ├── README.en.md              # 英文 README 模板
│   ├── SECURITY.md               # 安全漏洞反馈模板
│   └── .gitattributes            # 跨平台换行符规范模板
├── .github/workflows/release.yml # 本仓库自身的自动化发版工作流
├── install.ps1 / install.sh / install.bat
├── README.md / README.en.md
├── CHANGELOG.md / SECURITY.md / LICENSE
```

## ❓ 常见问题 (FAQ)

- **为什么推送 `.github/workflows/release.yml` 时被 GitHub 拒绝？**  
  通常是因为当前 `gh` 登录 Token 缺少 `workflow` scope。运行 `gh auth refresh -s repo,workflow` 重新授权即可。
- **为什么需要 Node.js >= 18？**  
  即使你的目标项目是 Python/Go/纯脚本，本 Skill 自带的零依赖辅助脚本（`privacy-check.mjs`、`extract-changelog.mjs`）也运行在 Node.js 18+ 上。

## 📄 开源协议

基于 [MIT](LICENSE) 协议开源。
