[中文](README.md) | **English**

# GitHub-Open-Source-Release

[![License](https://img.shields.io/github/license/MightyNight/GitHub-Open-Source-Release)](LICENSE)
[![Release](https://img.shields.io/github/v/release/MightyNight/GitHub-Open-Source-Release)](https://github.com/MightyNight/GitHub-Open-Source-Release/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)](#)
[![Antigravity](https://img.shields.io/badge/Antigravity-Skill-purple)](SKILL.md)

> A standardized GitHub open-source release skill for **Antigravity** featuring **0-token local scripts**, **staged & git-history privacy audits**, **reusable templates**, **bilingual READMEs**, and **SHA256-verified automated GitHub Releases**.

## 💡 Why This Project

- **Pain Point**: Using AI agents to publish local projects to GitHub often wastes tokens regenerating boilerplate checks, risks leaking local user paths, emails, API keys, or dirty git history, trips over cross-platform line endings (`.sh` CRLF, `.bat` LF, missing UTF-8 BOM on `.ps1`), and produces inconsistent READMEs or Releases.
- **Key Difference**: This skill codifies a deterministic **7-stage release workflow** (supporting both initial releases and incremental `vNext` tags) backed by **0-token local scripts** and **self-contained templates**, keeping your context lean and your public repositories clean.

## ✨ Key Features

- **Dual Mode + 3 Project Profiles**: Handles both initial full releases and incremental `vNext` tag releases, tailored for Antigravity plugins/skills, Node.js/CLI tools, and general repositories, with Title-Case naming and GitHub search SEO standards.
- **0-Token Environment Bootstrap**: `bootstrap-env.ps1` / `bootstrap-env.sh` perform non-invasive checks by default for `git`, `node (>= 18)`, `gh`, `repo`/`workflow` scopes, and Git author identity.
- **0-Token Privacy & Line-Ending Gate**: `privacy-check.mjs` inspects real Git staged blobs (`git show :file`) with full support for non-ASCII paths, single/double-backslash user paths, hostnames, emails, API keys/tokens, sensitive filenames, and `.sh`/`.bat` line endings, plus `--all --history` for git history audits.
- **Self-Contained Release Templates**: `templates/release.yml` embeds inline Changelog extraction, `SHA256SUMS.txt` generation, and automatic prerelease detection (`-alpha`/`-beta`/`-rc`).
- **Bilingual Documentation**: Built-in `templates/README.zh.md` and `templates/README.en.md` skeletons with a dedicated *Why This Project* section.
- **Built-In Online Update Checker (Default)**: Includes `templates/check-update.mjs` and `templates/update-hook.json` with 24h TTL caching, update notifications (`notify`), safe silent auto-update (`silent` / `--apply`, running `git pull --ff-only` only on a clean working tree), and `DISABLE_UPDATE_CHECK=1` opt-out.

## 📋 Prerequisites

- **Git**
- **Node.js >= 18** (for the built-in `.mjs` helper scripts)
- **GitHub CLI (`gh`)** authenticated with `repo` and `workflow` scopes

## 🚀 Installation

### Option 1: One-Line Online Install (Recommended)

Installs to `~/.gemini/config/skills/github-open-source-release` by default:

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.ps1 | iex
```

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.sh | bash
```

### Option 2: Offline Release Package

1. Download `GitHub-Open-Source-Release-v*.zip` and `SHA256SUMS.txt` from [GitHub Releases](https://github.com/MightyNight/GitHub-Open-Source-Release/releases/latest).
2. Extract the archive and run `install.bat` on Windows to install into `%USERPROFILE%\.gemini\config\skills\github-open-source-release`.

### Option 3: Manual Clone (Global or Workspace)

```bash
# Global (available in all workspaces)
git clone https://github.com/MightyNight/GitHub-Open-Source-Release.git ~/.gemini/config/skills/github-open-source-release

# Or workspace-local
git clone https://github.com/MightyNight/GitHub-Open-Source-Release.git .agents/skills/github-open-source-release
```

## 📖 Usage

### 1. Trigger in Antigravity

Once installed, ask Antigravity naturally:
- "Publish this project to GitHub with bilingual READMEs and automated Releases"
- "Cut a new `v1.2.0` release for this repository"
- "Run a pre-release privacy and secret audit before pushing"

### 2. Run 0-Token Scripts Directly

```bash
# Check environment (pass -Install on Windows or --install on macOS/Linux to auto-install)
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/bootstrap-env.ps1

# Scan staged files for secrets, personal paths, and line endings
node scripts/privacy-check.mjs --strict-empty

# Audit all tracked files + full git history
node scripts/privacy-check.mjs --all --history

# Extract release notes for a tag
node scripts/extract-changelog.mjs --tag v1.0.0

# Build release ZIP + SHA256SUMS.txt
node scripts/pack-release.mjs --version v1.1.0

# Check latest GitHub release (24h cached by default; pass --force to bypass cache)
node scripts/check-update.mjs --force

# Apply update safely (runs git pull --ff-only only on a clean git tree)
node scripts/check-update.mjs --apply

# Optional: silent mode or disable update check
# node scripts/check-update.mjs --mode silent
# DISABLE_UPDATE_CHECK=1
```

## 📁 Project Structure

```text
GitHub-Open-Source-Release/
├── SKILL.md                      # 7-stage release specification
├── scripts/
│   ├── bootstrap-env.ps1         # Windows env & scope checker (UTF-8 BOM)
│   ├── bootstrap-env.sh          # macOS / Linux env & scope checker (LF)
│   ├── privacy-check.mjs         # Staged / tracked / history privacy scanner
│   ├── extract-changelog.mjs     # CHANGELOG section extractor
│   ├── check-update.mjs          # Online update checker & safe self-updater
│   └── pack-release.mjs          # ZIP packager & SHA256SUMS generator
├── templates/
│   ├── release.yml               # Self-contained GitHub Actions release workflow
│   ├── check-update.mjs          # Reusable online update-check / silent-update template
│   ├── update-hook.json          # Antigravity plugin SessionStart update hook template
│   ├── CHANGELOG.md              # Changelog template
│   ├── README.zh.md              # Chinese README template
│   ├── README.en.md              # English README template
│   ├── SECURITY.md               # Security policy template
│   └── .gitattributes            # Cross-platform EOL rules
├── .github/workflows/release.yml # Automated release workflow for this repo
├── install.ps1 / install.sh / install.bat
├── README.md / README.en.md
├── CHANGELOG.md / SECURITY.md / LICENSE
```

## ❓ FAQ

- **Why is pushing `.github/workflows/release.yml` rejected by GitHub?**  
  Your `gh` token is likely missing the `workflow` scope. Run `gh auth refresh -s repo,workflow` to grant it.
- **Why is Node.js >= 18 required?**  
  Even if your target project uses Python, Go, or shell scripts, the skill's zero-dependency helper scripts (`privacy-check.mjs`, `extract-changelog.mjs`) run on Node.js 18+.

## 📄 License

Licensed under the [MIT](LICENSE) License.
