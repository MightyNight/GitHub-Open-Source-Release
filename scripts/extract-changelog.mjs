import fs from 'fs';

const args = process.argv.slice(2);
const hasFlag = (flag) => args.includes(flag);
function getArg(flag, fallback) {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const file = getArg('--file', 'CHANGELOG.md');
const tag = getArg('--tag', '');
const outFile = getArg('--out', '');
const repo = getArg('--repo', '');
const prevTag = getArg('--prev-tag', '');
const allowEmpty = hasFlag('--allow-empty');

if (!fs.existsSync(file)) {
  console.error(`Changelog file not found: ${file}`);
  process.exit(1);
}

const content = fs.readFileSync(file, 'utf8');
const lines = content.split(/\r?\n/);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const normalizedTag = tag.replace(/^v/i, '');
const headerRe = normalizedTag
  ? new RegExp(`^##\\s+\\[?v?${escapeRegex(normalizedTag)}\\]?(?:\\s|\\(|$)`, 'i')
  : /^##\s+(?!\[?unreleased\]?(?:\s|$))/i;

let startIdx = -1;
let endIdx = lines.length;

for (let i = 0; i < lines.length; i++) {
  if (startIdx === -1) {
    if (headerRe.test(lines[i])) {
      startIdx = i + 1;
    }
  } else if (/^##\s+/.test(lines[i])) {
    endIdx = i;
    break;
  }
}

if (startIdx === -1) {
  console.error(`No matching section found for tag "${tag || 'latest'}" in ${file}`);
  process.exit(1);
}

let body = lines.slice(startIdx, endIdx).join('\n').trim();
if (!body && !allowEmpty) {
  console.error(`Matched section for "${tag || 'latest'}" in ${file} is empty.`);
  process.exit(1);
}

if (repo && prevTag && tag && !/Full Changelog/i.test(body)) {
  body = `${body}\n\n**Full Changelog**: https://github.com/${repo}/compare/${prevTag}...${tag}`;
}

if (outFile) {
  fs.writeFileSync(outFile, body ? `${body}\n` : '', 'utf8');
  console.log(`Extracted ${tag || 'latest'} notes -> ${outFile}`);
} else {
  console.log(body);
}
