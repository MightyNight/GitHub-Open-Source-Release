import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';

const args = process.argv.slice(2);
const hasFlag = (flag) => args.includes(flag);
function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const scanAll = hasFlag('--all') || hasFlag('--tracked');
const scanHistory = hasFlag('--history');
const strictEmpty = hasFlag('--strict-empty');
const checkEol = !hasFlag('--no-eol');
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

function getLocalGitEmail() {
  const out = gitExec(['config', 'user.email'], true);
  if (!out) return '';
  const email = out.toString('utf8').trim();
  if (!email) return '';
  if (/@users\.noreply\.github\.com$/i.test(email)) return '';
  if (/@example\.(com|org|net)$/i.test(email)) return '';
  return email;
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

const sensitiveFilenameRules = [
  { name: 'Env file', re: /(^|\/)\.env($|\.(?!example$|sample$|template$))/i },
  { name: 'Private key/cert file', re: /\.(pem|key|p12|pfx|jks|keystore)$/i },
  { name: 'SSH private key file', re: /(^|\/)(id_rsa|id_ed25519|id_dsa)$/i },
  { name: 'Package registry auth file', re: /(^|\/)(\.npmrc|\.pypirc)$/i },
  { name: 'Credentials JSON file', re: /(^|\/)credentials\.json$/i },
];

const contentRules = [
  {
    name: 'Windows user path',
    re: new RegExp(
      `[A-Za-z]:[/\\\\]{1,2}Users[/\\\\]{1,2}${escapeRegex(currentUser)}(?![A-Za-z0-9_-])`,
      'gi'
    ),
  },
  {
    name: 'macOS user path',
    re: new RegExp(`/Users/${escapeRegex(currentUser)}(?:/|$)`, 'gi'),
  },
  {
    name: 'Linux user path',
    re: new RegExp(`/home/${escapeRegex(currentUser)}(?:/|$)`, 'gi'),
  },
  {
    name: 'GitHub token',
    re: /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gho_[A-Za-z0-9]{20,}|ghu_[A-Za-z0-9]{20,}|ghs_[A-Za-z0-9]{20,})\b/g,
  },
  {
    name: 'Private key block',
    re: new RegExp('-----BEGIN ' + '(?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----', 'g'),
  },
  {
    name: 'Google/Gemini API key',
    re: /\bAIza[0-9A-Za-z_-]{35}\b/g,
  },
  {
    name: 'OpenAI API key',
    re: /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    name: 'Anthropic API key',
    re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    name: 'AWS Access Key ID',
    re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  },
  {
    name: 'Slack token',
    re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
  },
  {
    name: 'npm token',
    re: /\bnpm_[A-Za-z0-9]{30,}\b/g,
  },
  {
    name: 'GitLab PAT',
    re: /\bglpat-[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    name: 'Hardcoded auth/API header',
    re: /["'](?:authorization|x-[a-z0-9-]*csrf-token|x-api-key)["']\s*:\s*["'](?:Bearer\s+)?[A-Za-z0-9._-]{24,}["']/gi,
  },
  ...extraRaw.map((p) => ({
    name: `Custom(${p})`,
    re: new RegExp(escapeRegex(p), 'gi'),
  })),
];

if (checkHostname) {
  contentRules.push({
    name: 'Local hostname',
    re: new RegExp(`(?<![A-Za-z0-9_-])${escapeRegex(hostname)}(?![A-Za-z0-9_-])`, 'gi'),
  });
}

if (localEmail) {
  contentRules.push({
    name: 'Local git email',
    re: new RegExp(escapeRegex(localEmail), 'gi'),
  });
}

function listTargetFiles() {
  const gitArgs = scanAll
    ? ['ls-files', '-z']
    : ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'];
  const raw = gitExec(gitArgs);
  return raw
    .toString('utf8')
    .split('\0')
    .filter(Boolean);
}

function readTargetBuffer(file) {
  if (scanAll) {
    if (!fs.existsSync(file)) return null;
    const stat = fs.statSync(file);
    if (stat.isDirectory() || stat.size > 5 * 1024 * 1024) return null;
    return fs.readFileSync(file);
  }
  const buf = gitExec(['show', `:${file}`], true);
  if (!buf || buf.length > 5 * 1024 * 1024) return null;
  return buf;
}

function scanTextContent(label, text, findings) {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of contentRules) {
      rule.re.lastIndex = 0;
      let m;
      while ((m = rule.re.exec(line)) !== null) {
        findings.push(`${label}:${i + 1} -> [${rule.name}] ${m[0].slice(0, 60)}`);
        if (!rule.re.global) break;
      }
    }
  }
}

const files = listTargetFiles();
if (files.length === 0 && !scanHistory) {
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

const findings = [];

for (const file of files) {
  for (const fRule of sensitiveFilenameRules) {
    if (fRule.re.test(file)) {
      findings.push(`${file} -> [${fRule.name}] sensitive filename`);
    }
  }

  const buf = readTargetBuffer(file);
  if (!buf || buf.includes(0)) continue;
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

    const histPatchRaw = gitExec(['log', '--all', '-p', '--no-color', '-G', '(ghp_|github_pat_|gho_|AIza|sk-ant-|AKIA|ASIA|PRIVATE KEY|Users)'], true);
    if (histPatchRaw && !histPatchRaw.includes(0)) {
      const patchText = histPatchRaw.toString('utf8');
      const addedLines = patchText
        .split(/\r?\n/)
        .filter((l) => l.startsWith('+') && !l.startsWith('+++'));
      for (const line of addedLines) {
        for (const rule of contentRules) {
          if (rule.name === 'Local hostname') continue;
          rule.re.lastIndex = 0;
          const m = rule.re.exec(line);
          if (m) {
            findings.push(`git-history -> [${rule.name}] ${m[0].slice(0, 60)}`);
          }
        }
      }
    }
  }
}

if (findings.length > 0) {
  const uniqueFindings = [...new Set(findings)];
  console.error('❌ Privacy/Security scan FAILED:');
  uniqueFindings.forEach((f) => console.error(`  - ${f}`));
  process.exit(1);
}

const modeLabel = scanAll ? 'tracked' : 'staged';
console.log(
  `✅ Privacy scan passed (${files.length} ${modeLabel} files checked${scanHistory ? ' + git history' : ''}, 0 leaks).`
);
