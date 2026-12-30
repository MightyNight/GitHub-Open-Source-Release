**中文** | [English](README.en.md)

# <PROJECT_NAME>

[![License](https://img.shields.io/github/license/<OWNER>/<REPO>)](LICENSE)
[![Release](https://img.shields.io/github/v/release/<OWNER>/<REPO>)](https://github.com/<OWNER>/<REPO>/releases/latest)
[![Release CI](https://github.com/<OWNER>/<REPO>/actions/workflows/release.yml/badge.svg)](https://github.com/<OWNER>/<REPO>/actions/workflows/release.yml)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)](#)

> 一句话概括项目定位与核心价值。

<p align="center">
  <a href="#-核心特性">核心特性</a> ·
  <a href="#-安装方式">快速安装</a> ·
  <a href="#-使用说明">使用说明</a> ·
  <a href="CHANGELOG.md">更新日志</a> ·
  <a href="https://github.com/<OWNER>/<REPO>/issues">问题反馈</a>
</p>

## 💡 项目初衷

- **痛点背景**：说明你在日常开发/工作流中遇到了什么具体问题。
- **方案差异**：说明本项目与现有替代方案的本质区别。

## ✨ 核心特性

- 特性 1（如：0 Token 本地运行，不消耗大模型上下文）
- 特性 2
- 特性 3

<!-- 可选：有截图时取消注释并替换路径；无图时请直接删除此块，避免残留占位符
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/demo-dark.png">
  <img alt="Demo" src="assets/demo-light.png">
</picture>
-->

## 📋 前置要求

- 列出运行环境依赖（如 Git、Node.js >= 18 等）。

## 🚀 安装方式

### 方式一：一键在线安装

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/<OWNER>/<REPO>/main/install.ps1 | iex
```

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/<OWNER>/<REPO>/main/install.sh | bash
```

### 方式二：Release 离线包

前往 [GitHub Releases](https://github.com/<OWNER>/<REPO>/releases/latest) 下载压缩包与 `SHA256SUMS.txt` 校验后解压使用。

### 方式三：手动克隆

```bash
git clone https://github.com/<OWNER>/<REPO>.git
cd <REPO>
```

## 📖 使用说明

给出最常用命令或集成示例。

### 检查与更新

```bash
# 检查线上最新版本（默认 24 小时缓存提醒，加 --force 强制检查）
node scripts/check-update.mjs --force

# 一键安全更新（仅在干净 Git 工作区执行 git pull --ff-only）
node scripts/check-update.mjs --apply

# 关闭更新检测（可选）
# DISABLE_UPDATE_CHECK=1
```

## 📁 目录结构

```text
<REPO>/
├── README.md
├── README.en.md
├── CHANGELOG.md
└── LICENSE
```

## ❓ 常见问题 (FAQ)

- **问题 1**：简要解答。

## 📄 开源协议

基于 [MIT](LICENSE) 协议开源。
