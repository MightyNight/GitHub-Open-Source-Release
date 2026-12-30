import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const args = process.argv.slice(2);
const hasFlag = (flag) => args.includes(flag);
function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const scanAll = hasFlag('--all') || hasFlag('--tracked');
const scanHistory = hasFlag('--history');
const strictEmpty = hasFlag('--strict-empty');
const strictIgnore = hasFlag('--strict-ignore');
const noRedact = hasFlag('--no-redact');
const checkEol = !hasFlag('--no-eol');
const checkLinks = hasFlag('--check-links');
const extraRaw = getArg('--extra-patterns', '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function gitExec(gitArgs, allowFail = false) {
  try {
    return execFileSync('git', gitArgs, {
      encoding: null,
      maxBuffer: 50 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    if (allowFail) return null;
    throw err;
  }
}

function redactMatch(str, shouldRedact = true) {
  if (!shouldRedact) return str.slice(0, 60);
  const clean = String(str || '');
  if (clean.length <= 10) return '***';
  return `${clean.slice(0, 4)}...${clean.slice(-4)}`;
}

function getLocalGitEmail() {
  const out = gitExec(['config', 'user.email'], true);
  if (!out) return '';
  const email = out.toString('utf8').trim();
  if (!email) return '';
  if (/@users\.noreply\.github\.com$/i.test(email)) return '';
  if (/@example\.(com|org|net)$/i.test(email)) return '';
  return email;
}

function shannonEntropy(str) {
  if (!str) return 0;
  const freq = new Map();
  for (const ch of str) {
    freq.set(ch, (freq.get(ch) || 0) + 1);
  }
  let ent = 0;
  for (const count of freq.values()) {
    const p = count / str.length;
    ent -= p * Math.log2(p);
  }
  return ent;
}

function isPlaceholderValue(val) {
  if (!val) return true;
  if (/^\$\{.+\}$/.test(val)) return true;
  if (/^\$\{\{\s*secrets\./i.test(val)) return true;
  if (/^%[A-Za-z0-9_]+%$/.test(val)) return true;
  if (/^<[^>]+>$/.test(val)) return true;
  if (/^(?:x{6,}|\*{6,}|0{10,}|example|placeholder|your[_-])/i.test(val)) return true;
  if (val.includes('AKIAIOSFODNN7EXAMPLE')) return true;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val)) return true;
  if (/[\\/](?!$)/.test(val) && !/^[A-Za-z0-9+/=_-]{20,}$/.test(val)) return true;
  if (/(.)\1{5,}/.test(val)) return true;
  return false;
}

const currentUser = os.userInfo().username;
const hostname = os.hostname();
const genericHosts = new Set(['localhost', 'runner', 'ubuntu', 'macbook']);
const checkHostname =
  hostname &&
  hostname.length >= 5 &&
  !genericHosts.has(hostname.toLowerCase()) &&
  !/^fv-az/i.test(hostname);

const localEmail = getLocalGitEmail();

const lockfileNames = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'go.sum',
  'Cargo.lock',
  'poetry.lock',
  'composer.lock',
  'Gemfile.lock',
]);

const sensitiveFilenameRules = [
  { name: 'Env file', re: /(^|\/)\.env($|\.(?!example$|sample$|template$))/i },
  { name: 'Private key/cert file', re: /\.(pem|key|p12|pfx|jks|keystore|p8|kdbx)$/i },
  { name: 'SSH private key file', re: /(^|\/)(id_rsa|id_ed25519|id_dsa)$/i },
  { name: 'Package registry auth file', re: /(^|\/)(\.npmrc|\.pypirc|\.netrc)$/i },
  { name: 'Credentials/local AI config file', re: /(^|\/)(credentials\.json|\.mcp\.json|\.kube\/config|\.claude\/settings\.local\.json)$/i },
];

const inlineIgnoreRe = /(?:gosr:allow|gitleaks:allow|pragma:\s*allowlist\s+(?:nextline\s+)?secret)/i;

const contentRules = [
  {
    name: 'Windows user path',
    redact: false,
    keywords: ['users'],
    re: new RegExp(
      `[A-Za-z]:[/\\\\]{1,2}Users[/\\\\]{1,2}${escapeRegex(currentUser)}(?![A-Za-z0-9_-])`,
      'gi'
    ),
  },
  {
    name: 'macOS user path',
    redact: false,
    keywords: ['/users/'],
    re: new RegExp(`/Users/${escapeRegex(currentUser)}(?:/|$)`, 'gi'),
  },
  {
    name: 'Linux user path',
    redact: false,
    keywords: ['/home/'],
    re: new RegExp(`/home/${escapeRegex(currentUser)}(?:/|$)`, 'gi'),
  },
  {
    name: 'GitHub token',
    redact: true,
    keywords: ['ghp_', 'github_pat_', 'gho_', 'ghu_', 'ghs_'],
    re: /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gho_[A-Za-z0-9]{20,}|ghu_[A-Za-z0-9]{20,}|ghs_[A-Za-z0-9]{20,})\b/g,
  },
  {
    name: 'Private key block',
    redact: false,
    keywords: ['private key'],
    re: new RegExp('-----BEGIN ' + '(?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----', 'g'),
  },
  {
    name: 'Google/Gemini API key',
    redact: true,
    keywords: ['aiza'],
    re: /\bAIza[0-9A-Za-z_-]{35}\b/g,
  },
  {
    name: 'OpenAI API key',
    redact: true,
    keywords: ['sk-'],
    re: /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    name: 'Anthropic API key',
    redact: true,
    keywords: ['sk-ant-'],
    re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    name: 'Stripe API key',
    redact: true,
    keywords: ['sk_live_', 'rk_live_'],
    re: /\b(?:sk|rk)_live_[0-9A-Za-z]{20,}\b/g,
  },
  {
    name: 'PyPI API token',
    redact: true,
    keywords: ['pypi-'],
    re: /\bpypi-[A-Za-z0-9_-]{30,}\b/g,
  },
  {
    name: 'Hugging Face token',
    redact: true,
    keywords: ['hf_'],
    re: /\bhf_[A-Za-z0-9]{30,}\b/g,
  },
  {
    name: 'AWS Access Key ID',
    redact: true,
    keywords: ['akia', 'asia'],
    re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  },
  {
    name: 'Slack token',
    redact: true,
    keywords: ['xox'],
    re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
  },
  {
    name: 'Telegram Bot token',
    redact: true,
    keywords: [':aa'],
    re: /\b\d{8,10}:AA[0-9A-Za-z_-]{33}\b/g,
  },
  {
    name: 'npm token',
    redact: true,
    keywords: ['npm_'],
    re: /\bnpm_[A-Za-z0-9]{30,}\b/g,
  },
  {
    name: 'GitLab PAT',
    redact: true,
    keywords: ['glpat-'],
    re: /\bglpat-[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    name: 'Database connection URI',
    redact: true,
    keywords: ['://'],
    re: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s/'"]+?:[^@\s/'"]{6,}@[^\s/'"]+/gi,
  },
  {
    name: 'Hardcoded auth/API header',
    redact: true,
    keywords: ['authorization', 'csrf-token', 'x-api-key'],
    re: /["'](?:authorization|x-[a-z0-9-]*csrf-token|x-api-key)["']\s*:\s*["'](?:Bearer\s+)?[A-Za-z0-9._-]{24,}["']/gi,
  },
  ...extraRaw.map((p) => ({
    name: `Custom(${p})`,
    redact: true,
    keywords: [p.toLowerCase()],
    re: new RegExp(escapeRegex(p), 'gi'),
  })),
];

if (checkHostname) {
  contentRules.push({
    name: 'Local hostname',
    redact: false,
    keywords: [hostname.toLowerCase()],
    re: new RegExp(`(?<![A-Za-z0-9_-])${escapeRegex(hostname)}(?![A-Za-z0-9_-])`, 'gi'),
  });
}

if (localEmail) {
  contentRules.push({
    name: 'Local git email',
    redact: false,
    keywords: [localEmail.toLowerCase()],
    re: new RegExp(escapeRegex(localEmail), 'gi'),
  });
}

const entropyAssignRe =
  /(?:api[_-]?key|secret[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key|client[_-]?secret)["']?\s*[:=]\s*["']([A-Za-z0-9+/=_-]{16,})["']/gi;
const entropyKeywords = ['api_key', 'api-key', 'apikey', 'secret', 'access_token', 'access-token', 'auth_token', 'auth-token', 'private_key', 'private-key'];

function getStagedSymlinks() {
  const out = gitExec(['diff', '--cached', '--raw', '-z', '--diff-filter=ACMR'], true);
  const symlinks = new Set();
  if (!out) return symlinks;
  const parts = out.toString('utf8').split('\0').filter(Boolean);
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const meta = parts[i];
    const file = parts[i + 1];
    // meta format: :oldmode newmode oldsha newsha status
    const m = meta.match(/^:\d+\s+(\d+)\s+/);
    if (m && m[1] === '120000') {
      symlinks.add(file);
    }
  }
  return symlinks;
}

function listTargetFiles() {
  const gitArgs = scanAll
    ? ['ls-files', '-z']
    : ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'];
  const raw = gitExec(gitArgs);
  return raw.toString('utf8').split('\0').filter(Boolean);
}

function readTargetBuffer(file, stagedSymlinks) {
  if (scanAll) {
    if (!fs.existsSync(file)) return null;
    try {
      const lstat = fs.lstatSync(file);
      if (lstat.isSymbolicLink() || lstat.isDirectory() || lstat.size > 5 * 1024 * 1024) return null;
      return fs.readFileSync(file);
    } catch {
      return null;
    }
  }
  if (stagedSymlinks.has(file)) return null;
  const buf = gitExec(['show', `:${file}`], true);
  if (!buf || buf.length > 5 * 1024 * 1024) return null;
  return buf;
}

function hasHighEntropySecret(val) {
  if (isPlaceholderValue(val)) return false;
  const isHex = /^[0-9a-f]+$/i.test(val);
  const ent = shannonEntropy(val);
  return isHex ? ent >= 3.0 && val.length >= 24 : ent >= 4.2 && val.length >= 16;
}

function scanLine(label, lineNo, line, prevLine, findings, skipHostname = false) {
  if (!strictIgnore && (inlineIgnoreRe.test(line) || (prevLine && inlineIgnoreRe.test(prevLine)))) {
    return;
  }
  const lineLower = line.toLowerCase();
  for (const rule of contentRules) {
    if (skipHostname && rule.name === 'Local hostname') continue;
    if (rule.keywords && rule.keywords.length > 0 && !rule.keywords.some((kw) => lineLower.includes(kw))) {
      continue;
    }
    rule.re.lastIndex = 0;
    let m;
    while ((m = rule.re.exec(line)) !== null) {
      if (isPlaceholderValue(m[0])) {
        if (!rule.re.global) break;
        continue;
      }
      const display = rule.redact ? redactMatch(m[0], !noRedact) : m[0].slice(0, 60);
      findings.push(`${label}:${lineNo} -> [${rule.name}] ${display}`);
      if (!rule.re.global) break;
    }
  }

  if (entropyKeywords.some((kw) => lineLower.includes(kw))) {
    entropyAssignRe.lastIndex = 0;
    let em;
    while ((em = entropyAssignRe.exec(line)) !== null) {
      const candidate = em[1];
      if (hasHighEntropySecret(candidate)) {
        findings.push(`${label}:${lineNo} -> [High-entropy secret] ${redactMatch(candidate, !noRedact)}`);
      }
    }
  }
}

function scanTextContent(label, text, findings) {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    scanLine(label, i + 1, lines[i], i > 0 ? lines[i - 1] : '', findings, false);
  }
}

function checkMarkdownRelativeLinks(findings) {
  const mdFiles = ['README.md', 'README.en.md', 'SKILL.md'].filter((f) => fs.existsSync(f));
  const linkRe = /\[[^\]]*\]\(([^)]+)\)/g;
  for (const md of mdFiles) {
    const dir = path.dirname(path.resolve(md));
    const lines = fs.readFileSync(md, 'utf8').split(/\r?\n/);
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*```/.test(line)) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      linkRe.lastIndex = 0;
      let m;
      while ((m = linkRe.exec(line)) !== null) {
        let target = m[1].trim().split(/\s+/)[0];
        if (!target) continue;
        if (/^(?:https?:|mailto:|#|file:|sidecar:|data:|<)/i.test(target)) continue;
        target = target.split('#')[0].split('?')[0];
        if (!target || target.includes('<') || target.includes('>')) continue;
        let decoded = target;
        try {
          decoded = decodeURIComponent(target);
        } catch {
          // keep raw
        }
        const resolved = path.resolve(dir, decoded);
        if (!fs.existsSync(resolved)) {
          findings.push(`${md}:${i + 1} -> [Broken link] ${target}`);
        }
      }
    }
  }
}

const files = listTargetFiles();
if (files.length === 0 && !scanHistory && !checkLinks) {
  const msg = scanAll
    ? 'No tracked files found to scan.'
    : 'No staged files to scan. Stage files with "git add" or pass --all.';
  if (strictEmpty) {
    console.error(`❌ ${msg}`);
    process.exit(1);
  }
  console.warn(`⚠️  ${msg}`);
  process.exit(0);
}

const stagedSymlinks = scanAll ? new Set() : getStagedSymlinks();
const findings = [];
let scannedCount = 0;

for (const file of files) {
  const base = path.posix.basename(file.replace(/\\/g, '/'));
  if (lockfileNames.has(base)) continue;

  for (const fRule of sensitiveFilenameRules) {
    if (fRule.re.test(file)) {
      findings.push(`${file} -> [${fRule.name}] sensitive filename`);
    }
  }

  const buf = readTargetBuffer(file, stagedSymlinks);
  if (!buf || buf.includes(0)) continue;
  scannedCount++;
  const text = buf.toString('utf8');

  if (checkEol) {
    if (/\.sh$/i.test(file) && text.includes('\r\n')) {
      findings.push(`${file} -> [Line ending] .sh file contains CRLF (must be LF)`);
    }
    if (/\.(bat|cmd)$/i.test(file) && fs.existsSync(file)) {
      const diskText = fs.readFileSync(file, 'utf8');
      if (/(^|[^\r])\n/.test(diskText)) {
        findings.push(`${file} -> [Line ending] .bat/.cmd working file contains bare LF (must be CRLF)`);
      }
    }
    if (/\.ps1$/i.test(file)) {
      let hasNonAscii = false;
      for (let i = 0; i < buf.length; i++) {
        if (buf[i] >= 0x80) {
          hasNonAscii = true;
          break;
        }
      }
      const hasBom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
      if (hasNonAscii && !hasBom) {
        findings.push(`${file} -> [Encoding] .ps1 with non-ASCII text missing UTF-8 BOM`);
      }
    }
  }

  scanTextContent(file, text, findings);
}

if (scanHistory) {
  const hasCommits = gitExec(['rev-parse', '--verify', 'HEAD'], true);
  if (hasCommits) {
    const histNamesRaw = gitExec(['log', '--all', '--name-only', '--pretty=format:'], true);
    if (histNamesRaw) {
      const histFiles = new Set(histNamesRaw.toString('utf8').split(/\r?\n/).filter(Boolean));
      for (const hf of histFiles) {
        for (const fRule of sensitiveFilenameRules) {
          if (fRule.re.test(hf)) {
            findings.push(`git-history:${hf} -> [${fRule.name}] sensitive filename in history`);
          }
        }
      }
    }

    const histPatchRaw = gitExec(
      ['log', '--all', '-p', '--no-color', '--no-textconv', '--pretty=format:__GOSR_COMMIT__%h'],
      true
    );
    if (histPatchRaw) {
      const patchText = histPatchRaw.toString('utf8');
      const lines = patchText.split(/\r?\n/);
      let curSha = 'unknown';
      let curFile = 'unknown';
      let prevAdded = '';
      for (const line of lines) {
        if (line.startsWith('__GOSR_COMMIT__')) {
          curSha = line.slice('__GOSR_COMMIT__'.length).trim();
          prevAdded = '';
          continue;
        }
        if (line.startsWith('+++ b/')) {
          curFile = line.slice(6).trim();
          prevAdded = '';
          continue;
        }
        if (line.startsWith('+++ /dev/null')) {
          curFile = '/dev/null';
          prevAdded = '';
          continue;
        }
        if (!line.startsWith('+') || line.startsWith('+++')) continue;
        if (line.includes('\0')) continue;
        if (lockfileNames.has(path.posix.basename(curFile))) continue;
        const added = line.slice(1);
        scanLine(`git-history:${curSha}:${curFile}`, 0, added, prevAdded, findings, true);
        prevAdded = added;
      }
    }
  }
}

if (checkLinks) {
  checkMarkdownRelativeLinks(findings);
}

if (findings.length > 0) {
  const uniqueFindings = [...new Set(findings)];
  console.error('❌ Privacy/Security scan FAILED:');
  uniqueFindings.forEach((f) => console.error(`  - ${f}`));
  process.exit(1);
}

const modeLabel = scanAll ? 'tracked' : 'staged';
console.log(
  `✅ Privacy scan passed (${scannedCount} ${modeLabel} files checked${scanHistory ? ' + git history' : ''}${checkLinks ? ' + links' : ''}, 0 leaks).`
);
