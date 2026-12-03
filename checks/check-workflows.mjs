import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function scalar(value) {
  return value.trim().replace(/\s+#.*$/, '').replace(/^(['"])(.*)\1$/, '$2');
}

function mainPush(lines) {
  const start = lines.findIndex(line => /^(?:on|['"]on['"]):/.test(line));
  if (start < 0) return false;
  const first = lines[start].replace(/^[^:]+:/, '').trim();
  if (first) {
    if (/^\[/.test(first)) return /\bpush\b/.test(first);
    if (/^\{/.test(first)) {
      if (!/\bpush\s*:/.test(first)) return false;
      const branches = first.match(/branches\s*:\s*\[([^\]]*)\]/);
      return !branches || branches[1].split(',').some(item => matchesMain(scalar(item)));
    }
    return scalar(first) === 'push';
  }
  let end = start + 1;
  while (end < lines.length && (!lines[end].trim() || /^\s/.test(lines[end]))) end++;
  const block = lines.slice(start + 1, end);
  const push = block.findIndex(line => /^\s+push\s*:/.test(line));
  if (push < 0) return false;
  const indent = block[push].search(/\S/);
  const pushLines = [block[push]];
  for (let i = push + 1; i < block.length; i++) {
    if (block[i].trim() && block[i].search(/\S/) <= indent) break;
    pushLines.push(block[i]);
  }
  const text = pushLines.join('\n');
  if (/branches-ignore\s*:\s*\[\s*['"]?main['"]?\s*\]/.test(text)) return false;
  if (/branches-ignore\s*:\s*\n\s*-\s*['"]?main['"]?\s*(?:\n|$)/.test(text)) return false;
  const branch = pushLines.findIndex(line => /\bbranches\s*:/.test(line));
  if (branch < 0) return !/\btags\s*:/.test(text);
  const inline = pushLines[branch].split(/branches\s*:/)[1].trim();
  const branchIndent = pushLines[branch].search(/\S/);
  const branchItems = [];
  for (const line of pushLines.slice(branch + 1)) {
    if (line.trim() && line.search(/\S/) <= branchIndent && !/^\s*-/.test(line)) break;
    if (/^\s*-/.test(line)) branchItems.push(scalar(line.replace(/^\s*-\s*/, '')));
  }
  const patterns = inline ? inline.replace(/^\[|\]$/g, '').split(',').map(scalar) : branchItems;
  let included = false;
  for (const pattern of patterns) {
    if (matchesMain(pattern.replace(/^!/, ''))) included = !pattern.startsWith('!');
  }
  return included;
}

function matchesMain(pattern) {
  return new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`).test('main');
}

export function checkWorkflows(root, opts = {}) {
  const configPath = path.join(root, 'repo-kit.json');
  const config = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};
  const requireCiGate = opts.requireCiGate ?? config.workflows?.requireCiGate ?? false;
  const dir = path.join(root, '.github', 'workflows');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(name => /\.ya?ml$/i.test(name)).sort() : [];
  const errors = [];
  let gate = false;
  for (const file of files) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    const lines = text.split(/\r?\n/).map(line => line.replace(/\s+#.*$/, ''));
    let literalIndent;
    const active = lines.map(line => {
      if (literalIndent !== undefined && line.trim() && line.search(/\S/) <= literalIndent) literalIndent = undefined;
      if (literalIndent !== undefined) return '';
      if (/:\s*[|>][-+\d]*\s*$/.test(line)) literalIndent = line.search(/\S/);
      return line;
    });
    const report = (i, message) => errors.push(`${file}:${i + 1}: ${message}`);
    const onMainPush = mainPush(active);
    let jobsIndent;
    let jobIndent;
    active.forEach((line, i) => {
      if (/^jobs\s*:/.test(line)) { jobsIndent = 0; return; }
      if (jobsIndent !== undefined && line.trim()) {
        const indent = line.search(/\S/);
        if (indent <= jobsIndent) jobsIndent = undefined;
        else {
          jobIndent ??= indent;
          if (indent === jobIndent && /^\s*['"]?ci-gate['"]?\s*:/.test(line)) gate = true;
        }
      }
      const properties = /(?:^\s*(?:-\s*)?|[{,]\s*)(?:uses|['"]uses['"])\s*:\s*("[^"]*"|'[^']*'|[^,}\n]+)/g;
      for (const use of line.matchAll(properties)) {
        const value = scalar(use[1]);
        if (!value.startsWith('./') && !/^[^\s@]+\/[^\s@]+@[a-f\d]{40}$/i.test(value)) {
          report(i, `External action must use a 40-hex SHA: ${value}`);
        }
      }
      if (onMainPush && /(?:^\s*|[{,]\s*)(?:cancel-in-progress|['"]cancel-in-progress['"])\s*:\s*(?:true|['"]true['"])\s*(?:[,}]|$)/i.test(line)) {
        report(i, 'Unconditional cancellation is not allowed for main pushes');
      }
    });
  }
  if (requireCiGate && !gate) errors.push('Missing required ci-gate job');
  return { ok: errors.length === 0, errors, checked: files.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = checkWorkflows(process.cwd(), { requireCiGate: process.argv.includes('--require-ci-gate') || undefined });
    for (const error of result.errors) console.error(error);
    console.log(`Workflows: ${result.checked} files checked`);
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
