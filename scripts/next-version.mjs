import { execFileSync } from 'child_process';
import fs from 'fs';

const args = process.argv.slice(2);
const hasFlag = (flag) => args.includes(flag);
function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const prerelease = getArg('--prerelease', '').trim();
const firstRelease = hasFlag('--first-release');
const allowMajorFromZero = hasFlag('--allow-major-from-zero');
const jsonOutput = hasFlag('--json');
const repoArg = getArg('--repo', '');

function git(gitArgs, allowFail = false) {
  try {
    return execFileSync('git', gitArgs, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (err) {
    if (allowFail) return '';
    throw err;
  }
}

function detectRepoSlug() {
  if (repoArg) return repoArg;
  const remote = git(['config', '--get', 'remote.origin.url'], true);
  const m = remote.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/i);
  return m ? m[1] : '';
}

function parseSemver(tag) {
  const clean = String(tag || '').replace(/^v/i, '');
  const m = clean.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return { major: 0, minor: 0, patch: 0 };
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]) };
}

function bumpSemver(cur, level) {
  if (level === 'major') return { major: cur.major + 1, minor: 0, patch: 0 };
  if (level === 'minor') return { major: cur.major, minor: cur.minor + 1, patch: 0 };
  return { major: cur.major, minor: cur.minor, patch: cur.patch + 1 };
}

const lastTag = firstRelease ? '' : git(['describe', '--tags', '--abbrev=0'], true);
const range = lastTag ? `${lastTag}..HEAD` : 'HEAD';
const logRaw = git(['log', range, '--no-merges', '--pretty=format:%h%x1f%s%x1f%b%x1e'], true);

const commits = logRaw
  .split('\x1e')
  .map((rec) => rec.trim())
  .filter(Boolean)
  .map((rec) => {
    const [sha, subject, body = ''] = rec.split('\x1f');
    return { sha: sha || '', subject: subject || '', body };
  });

const groups = {
  breaking: [],
  feat: [],
  fix: [],
  perf: [],
  changed: [],
};

let releaseAs = '';
let bump = 'patch';

for (const c of commits) {
  const relMatch = `${c.subject}\n${c.body}`.match(/Release-As:\s*(v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/i);
  if (relMatch) releaseAs = relMatch[1].startsWith('v') ? relMatch[1] : `v${relMatch[1]}`;

  const cc = c.subject.match(/^([a-z]+)(\([^)]+\))?(!)?:\s*(.+)$/i);
  const isBreaking = Boolean(cc?.[3]) || /BREAKING[ -]CHANGE:/i.test(c.body);

  if (cc) {
    const type = cc[1].toLowerCase();
    const scope = cc[2] ? cc[2].toLowerCase() : '';
    const desc = cc[4].trim();
    const line = `- ${scope ? `**${scope.slice(1, -1)}**: ` : ''}${desc} (\`${c.sha}\`)`;

    if (isBreaking) {
      groups.breaking.push(line);
      bump = 'major';
    } else if (type === 'feat') {
      groups.feat.push(line);
      if (bump === 'patch') bump = 'minor';
    } else if (type === 'fix') {
      groups.fix.push(line);
    } else if (type === 'perf') {
      groups.perf.push(line);
    } else if (type === 'ci' || type === 'test' || (type === 'chore' && scope === '(deps)')) {
      // skip noise
    } else if (type === 'refactor' || type === 'docs') {
      groups.changed.push(line);
    }
  } else if (c.subject) {
    groups.changed.push(`- ${c.subject} (\`${c.sha}\`)`);
  }
}

let nextTag = 'v1.0.0';
if (releaseAs) {
  nextTag = releaseAs;
} else if (!firstRelease && lastTag) {
  const cur = parseSemver(lastTag);
  const effectiveBump = bump === 'major' && cur.major === 0 && !allowMajorFromZero ? 'minor' : bump;
  const nv = bumpSemver(cur, effectiveBump);
  nextTag = `v${nv.major}.${nv.minor}.${nv.patch}`;
}
if (prerelease && !nextTag.includes('-')) {
  nextTag = `${nextTag}-${prerelease}.1`;
}

const today = new Date().toISOString().slice(0, 10);
const sections = [`## ${nextTag} (${today})`, ''];
if (groups.breaking.length > 0) sections.push('### 破坏性变更 (Breaking Changes)', ...groups.breaking, '');
if (groups.feat.length > 0) sections.push('### 新增 (Added)', ...groups.feat, '');
if (groups.fix.length > 0) sections.push('### 修复 (Fixed)', ...groups.fix, '');
if (groups.perf.length > 0) sections.push('### 性能 (Performance)', ...groups.perf, '');
if (groups.changed.length > 0) sections.push('### 优化与调整 (Changed)', ...groups.changed, '');

const repoSlug = detectRepoSlug();
if (repoSlug && lastTag) {
  sections.push(`**Full Changelog**: https://github.com/${repoSlug}/compare/${lastTag}...${nextTag}`);
}

const draft = sections.join('\n').trim() + '\n';

const outFile = getArg('--out', '');
if (outFile) {
  fs.writeFileSync(outFile, draft, 'utf8');
}

if (jsonOutput) {
  console.log(
    JSON.stringify({
      lastTag: lastTag || null,
      nextVersion: nextTag,
      bump: releaseAs ? 'override' : firstRelease ? 'initial' : bump,
      commitCount: commits.length,
      draft,
    })
  );
} else {
  console.log(draft);
}
