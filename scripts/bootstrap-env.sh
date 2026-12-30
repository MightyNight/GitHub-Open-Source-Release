#!/usr/bin/env bash
set -uo pipefail

DO_INSTALL=0
for arg in "$@"; do
  case "$arg" in
    --install) DO_INSTALL=1 ;;
    --check-only) DO_INSTALL=0 ;;
  esac
done

HAS_ERRORS=0

echo "========================================================"
echo "   GitHub-Open-Source-Release 本地环境自检与准备"
echo "========================================================"

install_pkg() {
  local label="$1"
  local brew_pkg="$2"
  local apt_pkg="$3"
  local hint_url="$4"

  if [ "$DO_INSTALL" -eq 0 ]; then
    echo "  [缺失] $label（默认仅检测；如需自动安装请加 --install，或手动安装: $hint_url）"
    return 1
  fi

  if command -v brew >/dev/null 2>&1; then
    brew install "$brew_pkg" && return 0
  elif command -v dnf >/dev/null 2>&1 && [ -n "$apt_pkg" ]; then
    sudo dnf install -y "$apt_pkg" && return 0
  elif command -v pacman >/dev/null 2>&1 && [ -n "$apt_pkg" ]; then
    sudo pacman -S --noconfirm "$apt_pkg" && return 0
  elif command -v apt-get >/dev/null 2>&1 && [ -n "$apt_pkg" ]; then
    sudo apt-get update -y && sudo apt-get install -y "$apt_pkg" && return 0
  fi

  echo "  [提示] 无法自动安装 $label，请参考手动安装: $hint_url"
  return 1
}

# 1. Git
if command -v git >/dev/null 2>&1; then
  echo "[1/5] Git: OK ($(git --version))"
else
  echo "[1/5] Git: 未安装"
  if ! install_pkg "Git" "git" "git" "https://git-scm.com/downloads"; then
    HAS_ERRORS=1
  fi
fi

# 2. Node.js >= 18
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR=$(node -p "parseInt(process.versions.node.split('.')[0], 10)")
  if [ "$NODE_MAJOR" -ge 18 ]; then
    echo "[2/5] Node.js: OK ($(node -v))"
  else
    echo "[2/5] Node.js 版本过低 ($(node -v) < v18)"
    if ! install_pkg "Node.js >= 18" "node" "" "https://nodejs.org/（Linux 推荐使用 NodeSource 或 nvm 安装 LTS）"; then
      HAS_ERRORS=1
    fi
  fi
else
  echo "[2/5] Node.js: 未安装（内置脚本需要 Node >= 18）"
  if ! install_pkg "Node.js >= 18" "node" "nodejs" "https://nodejs.org/（Linux 推荐使用 NodeSource 或 nvm 安装 LTS）"; then
    HAS_ERRORS=1
  fi
fi

# 3. GitHub CLI
if command -v gh >/dev/null 2>&1; then
  echo "[3/5] GitHub CLI: OK ($(gh --version | head -n 1))"
else
  echo "[3/5] GitHub CLI (gh): 未安装"
  if ! install_pkg "GitHub CLI" "gh" "" "https://cli.github.com/（Debian/Ubuntu 需先添加官方 APT 源）"; then
    HAS_ERRORS=1
  fi
fi

# 4. gh auth & scopes
echo "[4/5] 正在核验 GitHub CLI 授权与权限..."
if command -v gh >/dev/null 2>&1; then
  if AUTH_OUT="$(gh auth status 2>&1)"; then
    echo "  ✓ gh 已登录"
    echo "$AUTH_OUT" | sed 's/^/    /'
    if echo "$AUTH_OUT" | grep -q "Token scopes:"; then
      if echo "$AUTH_OUT" | grep -qE "\brepo\b" && echo "$AUTH_OUT" | grep -qE "\bworkflow\b"; then
        echo "  ✓ Token scopes 包含 repo 与 workflow"
      else
        echo "  ✗ 缺少 repo 或 workflow 权限，请执行: gh auth refresh -s repo,workflow"
        HAS_ERRORS=1
      fi
    fi
  else
    echo "  ✗ gh 尚未登录，请执行一次: gh auth login"
    HAS_ERRORS=1
  fi
else
  echo "  ✗ 无法核验 gh 授权（gh 未安装）"
  HAS_ERRORS=1
fi

# 5. Git identity
echo "[5/5] 正在核验 Git 提交身份..."
if command -v git >/dev/null 2>&1; then
  GIT_NAME="$(git config user.name 2>/dev/null || true)"
  GIT_EMAIL="$(git config user.email 2>/dev/null || true)"
  if [ -n "$GIT_NAME" ] && [ -n "$GIT_EMAIL" ]; then
    echo "  ✓ Git 提交身份: $GIT_NAME <$GIT_EMAIL>"
  else
    echo "  ✗ 未配置 Git user.name / user.email"
    HAS_ERRORS=1
  fi
  if [ "$(git rev-parse --is-inside-work-tree 2>/dev/null || true)" = "true" ]; then
    if ! git symbolic-ref -q HEAD >/dev/null 2>&1; then
      echo "  ⚠ 警告: 当前 Git 仓库处于 Detached HEAD 游离状态，推送 main 前请先切换分支。"
    fi
  fi
else
  echo "  ✗ 无法核验 Git 提交身份（git 未安装）"
  HAS_ERRORS=1
fi

echo "========================================================"
if command -v node >/dev/null 2>&1 && [ "${DISABLE_UPDATE_CHECK:-0}" != "1" ]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  if [ -f "$SCRIPT_DIR/check-update.mjs" ]; then
    node "$SCRIPT_DIR/check-update.mjs" || true
  fi
fi
if [ "$HAS_ERRORS" -ne 0 ]; then
  echo "结果: 环境自检未完全通过，请按上述提示处理。"
  exit 1
fi
echo "结果: 环境自检全部通过！"
exit 0
