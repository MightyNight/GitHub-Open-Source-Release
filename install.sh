#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="github-open-source-release"
REPO_OWNER="MightyNight"
REPO_NAME="GitHub-Open-Source-Release"
REPO_URL="https://github.com/$REPO_OWNER/$REPO_NAME.git"
TAR_URL="https://github.com/$REPO_OWNER/$REPO_NAME/archive/refs/heads/main.tar.gz"
API_LATEST_URL="https://api.github.com/repos/$REPO_OWNER/$REPO_NAME/releases/latest"

TARGET="${SKILL_TARGET:-auto}"
TARGET_DIR="${SKILL_TARGET_DIR:-${GOSR_TARGET_DIR:-}}"
VERSION="${SKILL_VERSION:-${GOSR_VERSION:-}}"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --dir)
      TARGET_DIR="$2"
      shift 2
      ;;
    --target)
      TARGET="$2"
      shift 2
      ;;
    --version)
      VERSION="$2"
      shift 2
      ;;
    *)
      shift
      ;;
  esac
done

TARGET="$(printf '%s' "$TARGET" | tr '[:upper:]' '[:lower:]')"

get_harness_dir() {
  case "$1" in
    antigravity)
      if [ -n "${GEMINI_CONFIG_DIR:-}" ]; then
        printf '%s\n' "$GEMINI_CONFIG_DIR/skills/$SKILL_ID"
      else
        printf '%s\n' "$HOME/.gemini/config/skills/$SKILL_ID"
      fi
      ;;
    workbuddy) printf '%s\n' "$HOME/.workbuddy/skills/$SKILL_ID" ;;
    dsh)
      if [ -d "$HOME/.dsh" ]; then
        printf '%s\n' "$HOME/.dsh/skills/$SKILL_ID"
      else
        printf '%s\n' "$HOME/.agents/skills/$SKILL_ID"
      fi
      ;;
    claude)    printf '%s\n' "$HOME/.claude/skills/$SKILL_ID" ;;
    cursor)    printf '%s\n' "$HOME/.cursor/skills/$SKILL_ID" ;;
    codex)     printf '%s\n' "$HOME/.codex/skills/$SKILL_ID" ;;
    openclaw)  printf '%s\n' "$HOME/.openclaw/skills/$SKILL_ID" ;;
    windsurf)  printf '%s\n' "$HOME/.codeium/windsurf/skills/$SKILL_ID" ;;
    agents)    printf '%s\n' "$HOME/.agents/skills/$SKILL_ID" ;;
    project)   printf '%s\n' "$(pwd)/.agents/skills/$SKILL_ID" ;;
    *)
      echo "[ERROR] Unsupported target: '$1'. Supported: auto, antigravity, workbuddy, dsh, claude, cursor, codex, openclaw, windsurf, agents, project, all (or --dir <path>)." >&2
      exit 1
      ;;
  esac
}

detect_harness_env() {
  local env_dump
  env_dump="$(env | cut -d= -f1)"
  if printf '%s\n' "$env_dump" | grep -qE '^(ANTIGRAVITY|AGY_|GEMINI_CONFIG_DIR)'; then
    printf 'antigravity\n'; return 0
  fi
  if printf '%s\n' "$env_dump" | grep -qE '^WORKBUDDY'; then
    printf 'workbuddy\n'; return 0
  fi
  if printf '%s\n' "$env_dump" | grep -qE '^DSH_'; then
    printf 'dsh\n'; return 0
  fi
  if printf '%s\n' "$env_dump" | grep -qE '^(CLAUDECODE|CLAUDE_CODE)'; then
    printf 'claude\n'; return 0
  fi
  if printf '%s\n' "$env_dump" | grep -qE '^CURSOR_'; then
    printf 'cursor\n'; return 0
  fi
  if printf '%s\n' "$env_dump" | grep -qE '^CODEX_'; then
    printf 'codex\n'; return 0
  fi
  if printf '%s\n' "$env_dump" | grep -qE '^OPENCLAW_'; then
    printf 'openclaw\n'; return 0
  fi
  if printf '%s\n' "$env_dump" | grep -qE '^(WINDSURF_|CODEIUM_)'; then
    printf 'windsurf\n'; return 0
  fi
  return 1
}

detect_harness_parent() {
  local pid="$$"
  local i=0
  while [ "$i" -lt 8 ]; do
    local ppid comm
    ppid="$(ps -o ppid= -p "$pid" 2>/dev/null | tr -d ' ' || true)"
    if [ -z "$ppid" ] || [ "$ppid" = "0" ] || [ "$ppid" = "1" ] || [ "$ppid" = "$pid" ]; then
      break
    fi
    comm="$(ps -o comm= -p "$ppid" 2>/dev/null | tr '[:upper:]' '[:lower:]' || true)"
    case "$comm" in
      *antigravity*) printf 'antigravity\n'; return 0 ;;
      *workbuddy*)   printf 'workbuddy\n'; return 0 ;;
      *dsh*)         printf 'dsh\n'; return 0 ;;
      *claude*)      printf 'claude\n'; return 0 ;;
      *cursor*)      printf 'cursor\n'; return 0 ;;
      *codex*)       printf 'codex\n'; return 0 ;;
      *openclaw*)    printf 'openclaw\n'; return 0 ;;
      *windsurf*)    printf 'windsurf\n'; return 0 ;;
    esac
    pid="$ppid"
    i=$((i + 1))
  done
  return 1
}

detect_installed_harnesses() {
  local list=""
  [ -d "$HOME/.gemini/config" ] && list="$list antigravity"
  [ -d "$HOME/.workbuddy" ]     && list="$list workbuddy"
  [ -d "$HOME/.dsh" ]           && list="$list dsh"
  [ -d "$HOME/.claude" ]        && list="$list claude"
  [ -d "$HOME/.cursor" ]        && list="$list cursor"
  [ -d "$HOME/.codex" ]         && list="$list codex"
  [ -d "$HOME/.openclaw" ]      && list="$list openclaw"
  [ -d "$HOME/.codeium/windsurf" ] && list="$list windsurf"
  [ -d "$HOME/.agents" ]        && list="$list agents"
  printf '%s\n' "$list" | xargs
}

install_to_dir() {
  local dest="$1"
  local label="$2"
  echo ""
  echo "-> Installing for [$label]: $dest"

  mkdir -p "$(dirname "$dest")"

  if command -v git >/dev/null 2>&1; then
    if [ -d "$dest/.git" ]; then
      echo "   [1/2] Updating existing repository via git..."
      if [ -n "$VERSION" ]; then
        git -C "$dest" fetch --tags origin
        git -C "$dest" checkout --detach "$VERSION"
      else
        git -C "$dest" pull --ff-only
      fi
    else
      if [ -d "$dest" ]; then
        local backup="${dest}.bak-$(date +%Y%m%d%H%M%S)"
        echo "   [1/2] Backing up existing directory to $backup ..."
        mv "$dest" "$backup"
      fi
      echo "   [1/2] Cloning repository..."
      if [ -n "$VERSION" ]; then
        git clone --branch "$VERSION" --depth 1 "$REPO_URL" "$dest"
      else
        git clone "$REPO_URL" "$dest"
      fi
    fi
  else
    echo "   [1/2] git not found, downloading verified Release archive from GitHub..."
    local tmp_dir
    tmp_dir="$(mktemp -d)"
    local rel_tag="$VERSION"
    if [ -z "$rel_tag" ]; then
      rel_tag="$(curl --proto '=https' --tlsv1.2 -fsSL -H 'Accept: application/vnd.github+json' "$API_LATEST_URL" 2>/dev/null | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1 || true)"
    fi

    local extracted=""
    if [ -n "$rel_tag" ]; then
      case "$rel_tag" in
        v*) ;;
        *) rel_tag="v$rel_tag" ;;
      esac
      local asset_name="$REPO_NAME-$rel_tag.zip"
      local asset_url="https://github.com/$REPO_OWNER/$REPO_NAME/releases/download/$rel_tag/$asset_name"
      local sums_url="https://github.com/$REPO_OWNER/$REPO_NAME/releases/download/$rel_tag/SHA256SUMS.txt"
      echo "   Downloading $asset_name ..."
      curl --proto '=https' --tlsv1.2 -fsSL "$asset_url" -o "$tmp_dir/$asset_name"
      curl --proto '=https' --tlsv1.2 -fsSL "$sums_url" -o "$tmp_dir/SHA256SUMS.txt"
      local expected actual
      expected="$(grep -E "[[:space:]]${asset_name}$" "$tmp_dir/SHA256SUMS.txt" | awk '{print tolower($1)}' | head -n 1)"
      if [ -z "$expected" ]; then
        echo "[ERROR] SHA256SUMS.txt missing entry for $asset_name" >&2
        rm -rf "$tmp_dir"
        exit 1
      fi
      if command -v sha256sum >/dev/null 2>&1; then
        actual="$(sha256sum "$tmp_dir/$asset_name" | awk '{print tolower($1)}')"
      elif command -v shasum >/dev/null 2>&1; then
        actual="$(shasum -a 256 "$tmp_dir/$asset_name" | awk '{print tolower($1)}')"
      else
        echo "[ERROR] Neither sha256sum nor shasum found to verify archive." >&2
        rm -rf "$tmp_dir"
        exit 1
      fi
      if [ "$actual" != "$expected" ]; then
        echo "[ERROR] SHA256 mismatch for $asset_name (expected $expected, got $actual)" >&2
        rm -rf "$tmp_dir"
        exit 1
      fi
      echo "   SHA256 verified OK."
      if command -v unzip >/dev/null 2>&1; then
        unzip -q "$tmp_dir/$asset_name" -d "$tmp_dir/out"
      elif command -v python3 >/dev/null 2>&1; then
        python3 -m zipfile -e "$tmp_dir/$asset_name" "$tmp_dir/out"
      else
        echo "[ERROR] Neither unzip nor python3 found to extract zip archive." >&2
        rm -rf "$tmp_dir"
        exit 1
      fi
      extracted="$(find "$tmp_dir/out" -maxdepth 2 -type f -name 'SKILL.md' -exec dirname {} \; | head -n 1)"
    else
      echo "   [Warning] No Release found; falling back to unverified main branch archive." >&2
      curl --proto '=https' --tlsv1.2 -fsSL "$TAR_URL" -o "$tmp_dir/main.tar.gz"
      mkdir -p "$tmp_dir/out"
      tar -xzf "$tmp_dir/main.tar.gz" -C "$tmp_dir/out"
      extracted="$(find "$tmp_dir/out" -maxdepth 2 -type f -name 'SKILL.md' -exec dirname {} \; | head -n 1)"
    fi

    if [ -z "$extracted" ] || [ ! -f "$extracted/SKILL.md" ]; then
      echo "[ERROR] Extracted directory with SKILL.md not found." >&2
      rm -rf "$tmp_dir"
      exit 1
    fi

    local backup=""
    if [ -d "$dest" ]; then
      backup="${dest}.bak-$(date +%Y%m%d%H%M%S)"
      echo "   Backing up existing directory to $backup ..."
      mv "$dest" "$backup"
    fi
    if ! mv "$extracted" "$dest"; then
      if [ -n "$backup" ] && [ -d "$backup" ] && [ ! -d "$dest" ]; then
        mv "$backup" "$dest"
      fi
      rm -rf "$tmp_dir"
      exit 1
    fi
    rm -rf "$tmp_dir"
  fi

  chmod +x "$dest/scripts/bootstrap-env.sh" "$dest/install.sh" 2>/dev/null || true

  if [ -f "$dest/SKILL.md" ]; then
    echo "   [2/2] OK: Installed to $dest"
  else
    echo "   [2/2] ERROR: SKILL.md not found in $dest" >&2
    exit 1
  fi
}

echo "========================================================"
echo "   Installing GitHub-Open-Source-Release (Universal)"
echo "========================================================"

INSTALLED_COUNT=0

if [ -n "$TARGET_DIR" ]; then
  echo "Detection: explicit --dir / SKILL_TARGET_DIR"
  install_to_dir "$TARGET_DIR" "custom"
  INSTALLED_COUNT=1
elif [ "$TARGET" = "all" ]; then
  DETECTED="$(detect_installed_harnesses)"
  [ -z "$DETECTED" ] && DETECTED="agents"
  echo "Detection: target=all (detected: $DETECTED)"
  SEEN_DIRS=""
  for h in $DETECTED; do
    d="$(get_harness_dir "$h")"
    case "|$SEEN_DIRS|" in
      *"|$d|"*) continue ;;
    esac
    SEEN_DIRS="${SEEN_DIRS}|${d}"
    install_to_dir "$d" "$h"
    INSTALLED_COUNT=$((INSTALLED_COUNT + 1))
  done
elif [ "$TARGET" != "auto" ]; then
  echo "Detection: explicit --target $TARGET"
  install_to_dir "$(get_harness_dir "$TARGET")" "$TARGET"
  INSTALLED_COUNT=1
else
  CHOSEN=""
  REASON=""
  if CHOSEN="$(detect_harness_env)"; then
    REASON="active harness env ($CHOSEN)"
  elif CHOSEN="$(detect_harness_parent)"; then
    REASON="active harness parent process ($CHOSEN)"
  else
    DETECTED="$(detect_installed_harnesses)"
    if printf ' %s ' "$DETECTED" | grep -q ' antigravity '; then
      CHOSEN="antigravity"
      REASON="local Antigravity directory detected"
      if [ "$DETECTED" != "antigravity" ]; then
        echo "[Info] Also detected harnesses: $DETECTED. Run with --target all to install everywhere."
      fi
    elif [ -n "$DETECTED" ]; then
      CHOSEN="$(printf '%s' "$DETECTED" | awk '{print $1}')"
      REASON="local harness directory detected ($CHOSEN)"
      echo "[Info] Detected harnesses: $DETECTED. Run with --target all to install everywhere."
    else
      CHOSEN="agents"
      REASON="fallback to cross-agent standard (~/.agents/skills)"
    fi
  fi
  echo "Detection: $REASON"
  install_to_dir "$(get_harness_dir "$CHOSEN")" "$CHOSEN"
  INSTALLED_COUNT=1
fi

echo ""
echo "========================================================"
echo "Done! Installed $INSTALLED_COUNT target(s)."
echo "========================================================"
