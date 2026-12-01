# Changelog

All notable changes to `github-open-source-release` will be documented in this file.

## v1.0.0 (2026-12-02)

### 新增 (Added)
- **7 阶段标准发布规范**：支持「首次发布」与「增量发版（vNext）」双模式，以及 Antigravity 插件/Skill、Node.js/CLI、通用仓库三类项目分级。
- **0 Token 本地工具链**：
  - `scripts/bootstrap-env.ps1` / `bootstrap-env.sh`：非侵入式检测 `git`、`node >= 18`、`gh`、Token 权限（`repo` + `workflow`）与 Git 身份，并提示使用 GitHub 隐私邮箱。
  - `scripts/privacy-check.mjs`：基于暂存区真实 Blob 扫描（支持中文路径、单/双反斜杠个人路径、设备名、邮箱、各类 API Key/Token、敏感文件名、`.sh`/`.bat` 换行符），支持 `--all --history` 审计历史提交。
  - `scripts/extract-changelog.mjs` & `scripts/pack-release.mjs`：自动提取版本说明、生成离线 ZIP 与 `SHA256SUMS.txt`。
- **可复用模板库（`templates/`）**：内置自包含 `.github/workflows/release.yml`、`CHANGELOG.md`、`.gitattributes`、`SECURITY.md` 与中英双语 README 模板。
- **开箱即用安装与发版**：提供 `install.ps1`、`install.sh`、`install.bat`、双语 README 与自动化 GitHub Release 流水线。
