import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const REPO_OWNER = 'MightyNight';
const REPO_NAME = 'GitHub-Open-Source-Release';
const DEFAULT_MODE = 'notify'; // 'notify' | 'silent' | 'off'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const LOCK_STALE_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 4000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const args = process.argv.slice(2);
const hasFlag = (flag) => args.includes(flag);
function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const applyFlag = hasFlag('--apply');
const force = hasFlag('--force') || applyFlag;
const jsonOutput = hasFlag('--json');
const verbose = hasFlag('--verbose');
const ttyOnly = hasFlag('--tty-only');
const rawMode = (applyFlag ? 'silent' : getArg('--mode', process.env.UPDATE_CHECK_MODE || DEFAULT_MODE)).toLowerCase();
const mode = ['notify', 'silent', 'off'].includes(rawMode) ? rawMode : DEFAULT_MODE;
const targetDir = path.resolve(getArg('--dir', path.resolve(__dirname, '..')));
const currentOverride = getArg('--current', '');

function isTruthyEnv(name) {
  const v = String(process.env[name] || '').toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function skipSilent(reason) {
  if (jsonOutput) {
    console.log(JSON.stringify({ status: 'skipped', reason, hasUpdate: false, updated: false, mode }));
  } else if (verbose) {
    console.error(`[${REPO_NAME}] update check skipped: ${reason}`);
  }
  process.exit(0);
}

if (mode === 'off' || isTruthyEnv('DISABLE_UPDATE_CHECK') || isTruthyEnv('NO_UPDATE_NOTIFIER')) {
  skipSilent('disabled by env or mode=off');
}
if (!force && (isTruthyEnv('CI') || isTruthyEnv('GITHUB_ACTIONS') || isTruthyEnv('CODESPACES'))) {
  skipSilent('CI environment detected');
}
if (ttyOnly && !force && !jsonOutput && !process.stderr.isTTY && !process.stdout.isTTY) {
  skipSilent('non-TTY environment with --tty-only');
}

function normalizeVersion(v) {
  return String(v || '').trim().replace(/^v/i, '');
}

function parseSemver(v) {
  const clean = normalizeVersion(v);
  const m = clean.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/);
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    pre: m[4] ? m[4].split('.') : [],
  };
}

function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;
  for (const key of ['major', 'minor', 'patch']) {
    if (pa[key] !== pb[key]) return pa[key] > pb[key] ? 1 : -1;
  }
  if (pa.pre.length === 0 && pb.pre.length === 0) return 0;
  if (pa.pre.length === 0) return 1;
  if (pb.pre.length === 0) return -1;
  const len = Math.max(pa.pre.length, pb.pre.length);
  for (let i = 0; i < len; i++) {
    if (i >= pa.pre.length) return -1;
    if (i >= pb.pre.length) return 1;
    const ai = pa.pre[i];
    const bi = pb.pre[i];
    if (ai === bi) continue;
    const aNum = /^\d+$/.test(ai);
    const bNum = /^\d+$/.test(bi);
    if (aNum && bNum) return Number(ai) > Number(bi) ? 1 : -1;
    if (aNum) return -1;
    if (bNum) return 1;
    return ai > bi ? 1 : -1;
  }
  return 0;
}

function readJsonVersion(filePath) {
  if (!fs.existsSync(filePath)) return '';
  try {
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return data.version ? String(data.version) : '';
  } catch {
    return '';
  }
}

function detectCurrentVersion(dir) {
  if (currentOverride) return normalizeVersion(currentOverride);
  const fromPlugin = readJsonVersion(path.join(dir, 'plugin.json'));
  if (fromPlugin) return normalizeVersion(fromPlugin);
  const fromPkg = readJsonVersion(path.join(dir, 'package.json'));
  if (fromPkg) return normalizeVersion(fromPkg);

  const changelogPath = path.join(dir, 'CHANGELOG.md');
  if (fs.existsSync(changelogPath)) {
    const text = fs.readFileSync(changelogPath, 'utf8');
    const m = text.match(/^##\s+\[?(v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\]?/m);
    if (m) return normalizeVersion(m[1]);
  }

  try {
    const tag = execFileSync('git', ['-C', dir, 'describe', '--tags', '--abbrev=0'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (tag) return normalizeVersion(tag);
  } catch {
    // ignore
  }
  return '0.0.0';
}

function getCacheDir() {
  if (process.platform === 'win32') {
    return path.join(process.env.LOCALAPPDATA || os.homedir(), 'gosr-update-cache');
  }
  return path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'gosr-update-cache');
}

function getCachePath() {
  const safeOwner = REPO_OWNER.replace(/[^A-Za-z0-9._-]/g, '-').toLowerCase();
  const safeName = REPO_NAME.replace(/[^A-Za-z0-9._-]/g, '-').toLowerCase();
  return path.join(getCacheDir(), `${safeOwner}__${safeName}.json`);
}

function readRawCache() {
  const cachePath = getCachePath();
  if (!fs.existsSync(cachePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(cachePath, 'utf8'));
  } catch {
    return null;
  }
}

function writeCache(data) {
  try {
    const cacheDir = getCacheDir();
    fs.mkdirSync(cacheDir, { recursive: true });
    const cachePath = getCachePath();
    fs.writeFileSync(cachePath, JSON.stringify({ checkedAt: Date.now(), ...data }), {
      encoding: 'utf8',
      mode: 0o600,
    });
  } catch {
    // ignore
  }
}

async function fetchLatestFromGitHub(prevCache) {
  if (REPO_OWNER.startsWith('<') || REPO_NAME.startsWith('<')) return null;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': `${REPO_NAME}-update-checker`,
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (prevCache?.etag && !force) {
    headers['If-None-Match'] = prevCache.etag;
  }

  try {
    const relRes = await fetch(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (relRes.status === 304 && prevCache?.latestVersion) {
      return {
        latestVersion: prevCache.latestVersion,
        releaseUrl: prevCache.releaseUrl,
        notes: prevCache.notes || '',
        etag: prevCache.etag,
        fromNotModified: true,
      };
    }
    if (relRes.ok) {
      const rel = await relRes.json();
      if (rel?.tag_name) {
        return {
          latestVersion: normalizeVersion(rel.tag_name),
          releaseUrl: rel.html_url || `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/latest`,
          notes: String(rel.body || '').trim(),
          etag: relRes.headers.get('etag') || '',
        };
      }
    } else if (relRes.status === 404) {
      const tagRes = await fetch(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/tags?per_page=1`, {
        headers: { ...headers, 'If-None-Match': '' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (tagRes.ok) {
        const tags = await tagRes.json();
        if (Array.isArray(tags) && tags[0]?.name) {
          return {
            latestVersion: normalizeVersion(tags[0].name),
            releaseUrl: `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases`,
            notes: '',
            etag: '',
          };
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

function summarizeNotes(notes, maxLines = 4) {
  if (!notes) return [];
  return notes
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .slice(0, maxLines);
}

function acquireLock(lockDir) {
  try {
    fs.mkdirSync(getCacheDir(), { recursive: true });
    if (fs.existsSync(lockDir)) {
      const st = fs.statSync(lockDir);
      if (Date.now() - st.mtimeMs > LOCK_STALE_MS) {
        fs.rmSync(lockDir, { recursive: true, force: true });
      }
    }
    fs.mkdirSync(lockDir);
    return true;
  } catch {
    return false;
  }
}

function trySilentGitUpdate(dir) {
  if (!fs.existsSync(path.join(dir, '.git'))) {
    return { updated: false, isGit: false, reason: '当前目录非 Git 仓库，已跳过自动拉取。' };
  }
  const lockDir = `${getCachePath()}.lock`;
  if (!acquireLock(lockDir)) {
    return { updated: false, isGit: true, reason: '检测到其他更新进程正在运行，已跳过本次自动更新。' };
  }
  try {
    const dirty = execFileSync('git', ['-C', dir, 'status', '--porcelain'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    if (dirty) {
      return { updated: false, isGit: true, reason: '检测到本地存在未提交修改，为避免覆盖已跳过自动更新。' };
    }
    let prevHead = '';
    try {
      prevHead = execFileSync('git', ['-C', dir, 'rev-parse', '--short', 'HEAD'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      // ignore
    }
    execFileSync('git', ['-C', dir, 'pull', '--ff-only'], {
      encoding: 'utf8',
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GH_PROMPT_DISABLED: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const hasBuild = (() => {
      try {
        const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
        return Boolean(pkg?.scripts?.build);
      } catch {
        return false;
      }
    })();
    return { updated: true, isGit: true, hasBuild, prevHead, reason: '' };
  } catch {
    return { updated: false, isGit: true, reason: 'git pull --ff-only 未成功，请手动更新。' };
  } finally {
    try {
      fs.rmSync(lockDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

async function main() {
  const currentVersion = detectCurrentVersion(targetDir);
  const prevCache = readRawCache();
  let info = null;

  if (!force && prevCache && typeof prevCache.checkedAt === 'number' && Date.now() - prevCache.checkedAt < CACHE_TTL_MS && prevCache.latestVersion) {
    info = prevCache;
    if (verbose) {
      const remainMin = Math.round((CACHE_TTL_MS - (Date.now() - prevCache.checkedAt)) / 60000);
      console.error(`[${REPO_NAME}] using cached release metadata (${remainMin}m remaining)`);
    }
  } else {
    info = await fetchLatestFromGitHub(prevCache);
    if (!info) {
      if (jsonOutput) {
        console.log(JSON.stringify({ status: 'offline_or_skipped', currentVersion, hasUpdate: false, updated: false, mode }));
      } else if (verbose) {
        console.error(`[${REPO_NAME}] offline, rate-limited, or unconfigured repo`);
      }
      return;
    }
    writeCache({
      latestVersion: info.latestVersion,
      releaseUrl: info.releaseUrl,
      notes: info.notes,
      etag: info.etag || prevCache?.etag || '',
      prevHead: prevCache?.prevHead || '',
    });
  }

  const hasUpdate = compareSemver(info.latestVersion, currentVersion) > 0;
  if (!hasUpdate) {
    if (jsonOutput) {
      console.log(
        JSON.stringify({
          status: 'up_to_date',
          currentVersion,
          latestVersion: info.latestVersion,
          hasUpdate: false,
          updated: false,
          mode,
          releaseUrl: info.releaseUrl,
        })
      );
    } else if (verbose) {
      console.error(`✅ [${REPO_NAME}] 已是最新版本 (v${currentVersion})`);
    }
    return;
  }

  const notesPreview = summarizeNotes(info.notes);
  const isGitRepo = fs.existsSync(path.join(targetDir, '.git'));
  let updated = false;
  let skipReason = '';
  let hasBuild = false;
  let prevHead = '';

  if (mode === 'silent') {
    const res = trySilentGitUpdate(targetDir);
    updated = res.updated;
    skipReason = res.reason;
    hasBuild = Boolean(res.hasBuild);
    prevHead = res.prevHead || '';
    if (updated && prevHead) {
      writeCache({
        latestVersion: info.latestVersion,
        releaseUrl: info.releaseUrl,
        notes: info.notes,
        etag: info.etag || '',
        prevHead,
      });
    }
  }

  if (jsonOutput) {
    console.log(
      JSON.stringify({
        status: updated ? 'updated' : 'update_available',
        currentVersion,
        latestVersion: info.latestVersion,
        hasUpdate: true,
        updated,
        mode,
        releaseUrl: info.releaseUrl,
        notes: notesPreview,
        prevHead,
        message: skipReason,
      })
    );
    return;
  }

  if (updated) {
    console.error(`\n🔄 [${REPO_NAME}] 已自动更新: v${currentVersion} -> v${info.latestVersion}`);
    if (prevHead) {
      console.error(`   如需回滚（仅限工作区无未提交修改）: git -C "${targetDir}" reset --hard ${prevHead}`);
    }
    if (hasBuild) {
      console.error('   提示: 检测到构建脚本，如需重建请执行: npm run build');
    }
    console.error(`   详情: ${info.releaseUrl}\n`);
  } else {
    console.error(`\n🔔 [${REPO_NAME}] 发现新版本: v${currentVersion} -> v${info.latestVersion}`);
    if (skipReason) {
      console.error(`   说明: ${skipReason}`);
    }
    if (notesPreview.length > 0) {
      console.error('   更新摘要:');
      notesPreview.forEach((line) => console.error(`     ${line}`));
    }
    if (isGitRepo) {
      console.error(`   立即更新: node "${__filename}" --apply`);
    } else {
      console.error(`   更新方式: 前往 Release 下载最新离线包或重新运行安装脚本`);
    }
    console.error(`   Release : ${info.releaseUrl}\n`);
  }
}

main().catch(() => process.exit(0));
