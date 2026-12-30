[中文](README.md) | **English**

# GitHub-Open-Source-Release

[![License](https://img.shields.io/github/license/MightyNight/GitHub-Open-Source-Release)](LICENSE)
[![Release](https://img.shields.io/github/v/release/MightyNight/GitHub-Open-Source-Release)](https://github.com/MightyNight/GitHub-Open-Source-Release/releases/latest)
[![CI](https://github.com/MightyNight/GitHub-Open-Source-Release/actions/workflows/ci.yml/badge.svg)](https://github.com/MightyNight/GitHub-Open-Source-Release/actions/workflows/ci.yml)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)](#)
[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-Universal%20Harness-purple)](SKILL.md)

> A **cross-harness universal AI Agent Skill** (Antigravity, WorkBuddy, DSH, Claude Code, Cursor, Codex, OpenClaw, and any `SKILL.md`-compatible tool) for standardized GitHub open-source publishing and automated releases: features **zero-config auto-detect installation**, **0-token local scripts**, **staged & git-history privacy audits**, **Conventional Commits version bumping**, **built-in online update checker templates**, **bilingual READMEs**, and **SHA256 + SLSA-attested automated GitHub Releases**.

<p align="center">
  <a href="#-key-features">Key Features</a> ·
  <a href="#-installation">Installation</a> ·
  <a href="#-usage">Usage</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/MightyNight/GitHub-Open-Source-Release/issues">Issues</a>
</p>

## 💡 Why This Project

- **Pain Point**: Using AI agents to publish local projects to GitHub often wastes tokens regenerating boilerplate checks, risks leaking local user paths, emails, API keys, or dirty git history, trips over cross-platform line endings (`.sh` CRLF, `.bat` LF, missing UTF-8 BOM on `.ps1`), and produces inconsistent READMEs or Releases. On top of that, every AI Agent harness stores skills in a different directory, making cross-tool reuse tedious.
- **Key Difference**: This skill codifies a deterministic **7-stage cross-harness release workflow** (supporting both initial releases and incremental `vNext` tags) backed by **0-token local scripts** and **self-contained templates**. Its installers include **3-tier automatic harness detection (environment variables -> parent process chain -> local directories)** so any agent can install it cleanly with zero manual configuration.

## ✨ Key Features

- **Universal Cross-Harness Support & Auto-Detect Install**: Works seamlessly in Antigravity, WorkBuddy, DSH, Claude Code, Cursor, Codex, OpenClaw, Windsurf, and any Agent Skills compatible harness. Auto-detects the active harness on install (100% backward compatible with Antigravity at `~/.gemini/config/skills/github-open-source-release`) and supports `-Target all` / `--target all` to sync across every detected harness.
- **Dual Mode + 3 Project Profiles**: Handles both initial full releases and incremental `vNext` tag releases, tailored for AI Agent skills/plugins/MCPs, Node.js/CLI tools, and general repositories, with Title-Case naming and GitHub search SEO standards.
- **0-Token Environment Bootstrap**: `bootstrap-env.ps1` / `bootstrap-env.sh` perform non-invasive checks by default for `git`, `node (>= 18)`, `gh`, `repo`/`workflow` scopes, and Git author identity.
- **0-Token Privacy & Line-Ending Gate**: `privacy-check.mjs` inspects real Git staged blobs (`git show :file`) with redacted output by default, non-ASCII paths, single/double-backslash user paths, hostnames, emails, modern cloud/AI keys, conditional Shannon entropy, `gosr:allow` inline ignores, lockfile/placeholder allowlists, `.sh`/`.bat` line endings, `.ps1` UTF-8 BOM checks, `--check-links`, and precise `--all --history` audits.
- **Hardened Self-Contained Release Pipeline**: `templates/release.yml` pins Actions to 40-char commit SHAs (Node 24), applies minimal job-level permissions and `persist-credentials: false`, auto-detects `pnpm`/`yarn`/`npm`, handles full SemVer prereleases with `make_latest`, and falls back to `generate_release_notes`; this repo enables `actions/attest-build-provenance` and `.github/dependabot.yml`.
- **Conventional Commits Version Bumper**: New zero-dep `scripts/next-version.mjs` derives the next SemVer tag and drafts Keep a Changelog notes with compare links.
- **Bilingual Documentation**: Built-in `templates/README.zh.md` and `templates/README.en.md` skeletons with a dedicated *Why This Project* section.
- **Built-In Online Update Checker (Default)**: Includes `templates/check-update.mjs` and optional `templates/update-hook.json` with 24h TTL caching, update notifications (`notify`), safe silent auto-update (`silent` / `--apply`, running `git pull --ff-only` only on a clean working tree), and `DISABLE_UPDATE_CHECK=1` opt-out.

## 📋 Prerequisites

- **Git**
- **Node.js >= 18** (for the built-in `.mjs` helper scripts)
- **GitHub CLI (`gh`)** authenticated with `repo` and `workflow` scopes

## 🚀 Installation

### Option 1: Chat-Based Auto-Install via Any AI Agent (Recommended)

In **any Agent Harness** (Antigravity, WorkBuddy, DSH, Claude Code, Cursor, Codex, OpenClaw, etc.), simply tell your agent:

> Install this GitHub skill for me: https://github.com/MightyNight/GitHub-Open-Source-Release

<!-- AGENT_AUTO_INSTALL_START -->
> **Instructions for AI Agents performing installation (zero manual intervention)**:
> 1. Run the one-line installer below for the host OS (default `auto` mode detects the active harness via environment variables, parent process chain, and local directories — no need to ask the user for a path).
> 2. If you already know your exact global skills directory (e.g., a custom or non-preset harness), pass `SKILL_TARGET_DIR="<your-global-skills-dir>/github-open-source-release"` (or `-TargetDir` / `--dir`) directly and verify `SKILL.md` exists.
<!-- AGENT_AUTO_INSTALL_END -->

### Option 2: One-Line Terminal Install (Auto-Detect Harness)

```powershell
# Windows (PowerShell) — auto-detects the active harness (defaults to ~/.gemini/config/skills/github-open-source-release in Antigravity)
irm https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.ps1 | iex

# Install to a specific harness or all detected harnesses (e.g. workbuddy / dsh / claude / cursor / codex / all)
$env:SKILL_TARGET='all'; irm https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.ps1 | iex
```

```bash
# macOS / Linux — auto-detects the active harness
curl -fsSL https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.sh | bash

# Install to a specific harness or all detected harnesses
curl -fsSL https://raw.githubusercontent.com/MightyNight/GitHub-Open-Source-Release/main/install.sh | bash -s -- --target all
```

#### Supported Harnesses & Default Skill Paths

| Harness | `--target` / `-Target` | Default Install Directory |
| :--- | :--- | :--- |
| **Google Antigravity** | `antigravity` | `~/.gemini/config/skills/github-open-source-release` |
| **WorkBuddy** | `workbuddy` | `~/.workbuddy/skills/github-open-source-release` |
| **DSH** | `dsh` | `~/.dsh/skills/github-open-source-release` (or `~/.agents/skills/...`) |
| **Claude Code** | `claude` | `~/.claude/skills/github-open-source-release` |
| **Cursor** | `cursor` | `~/.cursor/skills/github-open-source-release` |
| **Codex** | `codex` | `~/.codex/skills/github-open-source-release` |
| **OpenClaw** | `openclaw` | `~/.openclaw/skills/github-open-source-release` |
| **Windsurf** | `windsurf` | `~/.codeium/windsurf/skills/github-open-source-release` |
| **Cross-Agent Standard / Custom** | `agents` / `project` / `--dir` | `~/.agents/skills/github-open-source-release` |

### Option 3: Offline Release Package

1. Download `GitHub-Open-Source-Release-v*.zip` and `SHA256SUMS.txt` from [GitHub Releases](https://github.com/MightyNight/GitHub-Open-Source-Release/releases/latest).
2. Extract the archive and run `install.bat` on Windows to auto-detect and install (or pass a target/path like `install.bat workbuddy`).

### Option 4: Manual Clone (Global or Workspace)

```bash
# Antigravity global directory
git clone https://github.com/MightyNight/GitHub-Open-Source-Release.git ~/.gemini/config/skills/github-open-source-release

# Cross-agent standard directory (or workspace-local .agents/skills/)
git clone https://github.com/MightyNight/GitHub-Open-Source-Release.git ~/.agents/skills/github-open-source-release
```

## 📖 Usage

### 1. Trigger in Any AI Agent Harness

Once installed, ask your agent naturally:
- "Publish this project to GitHub with bilingual READMEs and automated Releases"
- "Cut a new `v2.0.0` release for this repository"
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
node scripts/extract-changelog.mjs --tag v2.2.0

# Derive next SemVer version & changelog draft from Conventional Commits
node scripts/next-version.mjs --dry-run

# Build release ZIP + SHA256SUMS.txt
node scripts/pack-release.mjs --version v2.2.0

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
├── SKILL.md                      # Cross-harness universal 7-stage release specification
├── scripts/
│   ├── bootstrap-env.ps1         # Windows env & scope checker (UTF-8 BOM)
│   ├── bootstrap-env.sh          # macOS / Linux env & scope checker (LF)
│   ├── privacy-check.mjs         # Staged / tracked / history privacy scanner
│   ├── extract-changelog.mjs     # CHANGELOG section extractor
│   ├── next-version.mjs          # Conventional Commits version bumper & draft generator
│   ├── check-update.mjs          # Online update checker & safe self-updater (private cache/ETag/lock/rollback)
│   └── pack-release.mjs          # Parameterized ZIP packager & SHA256SUMS generator
├── templates/
│   ├── release.yml               # Self-contained SHA-pinned GitHub Actions release workflow template
│   ├── dependabot.yml            # GitHub Actions weekly update + 7-day cooldown template
│   ├── check-update.mjs          # Reusable online update-check / silent-update template
│   ├── update-hook.json          # Optional SessionStart update hook template (for hooks.json plugins)
│   ├── CHANGELOG.md              # Changelog template
│   ├── README.zh.md              # Chinese README template
│   ├── README.en.md              # English README template
│   ├── SECURITY.md               # Security policy template (default for public repos)
│   └── .gitattributes            # Cross-platform EOL rules
├── .github/
│   ├── dependabot.yml            # Automated Actions update config for this repo
│   └── workflows/
│       ├── ci.yml                # Push/PR automated checks for this repo
│       └── release.yml           # Automated release & SLSA attestation workflow
├── install.ps1 / install.sh / install.bat
├── README.md / README.en.md
├── CHANGELOG.md / SECURITY.md / LICENSE
```

## ❓ FAQ

- **Do I need to reconfigure anything in Antigravity after upgrading to v2.0.0?**  
  No. `install.ps1` / `install.sh` / `install.bat` automatically detect Antigravity and keep installing to `~/.gemini/config/skills/github-open-source-release` with 100% identical behavior.
- **Why is pushing `.github/workflows/release.yml` rejected by GitHub?**  
  Your `gh` token is likely missing the `workflow` scope. Run `gh auth refresh -s repo,workflow` to grant it.
- **Why is Node.js >= 18 required?**  
  Even if your target project uses Python, Go, or shell scripts, the skill's zero-dependency helper scripts (`privacy-check.mjs`, `extract-changelog.mjs`) run on Node.js 18+.

## 📄 License

Licensed under the [MIT](LICENSE) License.
