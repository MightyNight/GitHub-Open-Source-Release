[中文](README.md) | **English**

# <PROJECT_NAME>

[![License](https://img.shields.io/github/license/<OWNER>/<REPO>)](LICENSE)
[![Release](https://img.shields.io/github/v/release/<OWNER>/<REPO>)](https://github.com/<OWNER>/<REPO>/releases/latest)
[![Release CI](https://github.com/<OWNER>/<REPO>/actions/workflows/release.yml/badge.svg)](https://github.com/<OWNER>/<REPO>/actions/workflows/release.yml)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)](#)

> One-line summary of what this project does and why it matters.

<p align="center">
  <a href="#-key-features">Key Features</a> ·
  <a href="#-installation">Installation</a> ·
  <a href="#-usage">Usage</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/<OWNER>/<REPO>/issues">Issues</a>
</p>

## 💡 Why This Project

- **Pain Point**: Describe the real-world problem this project solves.
- **Key Difference**: Explain how this differs from existing alternatives.

## ✨ Key Features

- Feature 1 (e.g., 0-token local execution)
- Feature 2
- Feature 3

<!-- Optional: uncomment when screenshots exist; delete this block if you have no images
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/demo-dark.png">
  <img alt="Demo" src="assets/demo-light.png">
</picture>
-->

## 📋 Prerequisites

- List runtime requirements (e.g., Git, Node.js >= 18, etc.).

## 🚀 Installation

### Option 1: One-Line Online Install

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/<OWNER>/<REPO>/main/install.ps1 | iex
```

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/<OWNER>/<REPO>/main/install.sh | bash
```

### Option 2: Offline Release Package

Download the archive and `SHA256SUMS.txt` from [GitHub Releases](https://github.com/<OWNER>/<REPO>/releases/latest).

### Option 3: Manual Clone

```bash
git clone https://github.com/<OWNER>/<REPO>.git
cd <REPO>
```

## 📖 Usage

Provide the most common commands or integration examples.

### Check & Update

```bash
# Check latest GitHub release (24h cached by default; pass --force to bypass cache)
node scripts/check-update.mjs --force

# Apply update safely (runs git pull --ff-only only on a clean git tree)
node scripts/check-update.mjs --apply

# Disable update check (optional)
# DISABLE_UPDATE_CHECK=1
```

## 📁 Project Structure

```text
<REPO>/
├── README.md
├── README.en.md
├── CHANGELOG.md
└── LICENSE
```

## ❓ FAQ

- **Question 1**: Brief answer.

## 📄 License

Licensed under the [MIT](LICENSE) License.
