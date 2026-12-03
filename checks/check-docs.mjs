import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const excluded = new Set(['.git', 'node_modules', '.worktrees', 'target', 'dist', 'build']);
const rootDocs = ['AGENTS.md', 'CLAUDE.md', 'README.md', 'README.zh-CN.md', 'CONTRIBUTING.md', 'LESSONS.md'];

function unfence(text) {
  let fence;
  return text.split(/\r?\n/).map(line => {
    const match = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (!fence && match) { fence = match[1]; return ''; }
    if (fence) {
      if (new RegExp(`^\\s{0,3}${fence[0]}{${fence.length},}\\s*$`).test(line)) fence = undefined;
      return '';
    }
    return line;
  }).join('\n');
}

function inside(root, target) {
  const rel = path.relative(root, target);
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

function destination(raw) {
  const value = raw.trim();
  if (value.startsWith('<')) return value.slice(1, value.indexOf('>'));
  return value.replace(/\s+["'][\s\S]*$/, '').trim();
}

export function checkDocs(root, opts = {}) {
  root = path.resolve(root);
  const configPath = path.join(root, 'repo-kit.json');
  const config = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};
  const dirs = opts.dirs ?? config.docs?.dirs ?? ['docs', 'skills'];
  if (!Array.isArray(dirs) || dirs.some(dir => typeof dir !== 'string')) throw new Error('docs.dirs must be an array of paths');
  const files = new Set(rootDocs.filter(name => fs.existsSync(path.join(root, name))));
  function walk(dir) {
    const absolute = path.resolve(root, dir);
    if (!inside(root, absolute)) throw new Error(`Documentation directory escapes root: ${dir}`);
    if (!fs.existsSync(absolute)) return;
    for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
      if (excluded.has(entry.name) || entry.isSymbolicLink()) continue;
      const rel = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(rel);
      else if (/\.md$/i.test(entry.name)) files.add(rel);
    }
  }
  dirs.forEach(walk);
  const topDirs = new Set(fs.readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !excluded.has(entry.name)).map(entry => entry.name));
  const errors = [];
  for (const file of [...files].sort()) {
    const report = message => errors.push(`${file.replaceAll('\\', '/')}: ${message}`);
    const source = unfence(fs.readFileSync(path.join(root, file), 'utf8'));
    const text = source.replace(/(`+)([\s\S]*?)\1/g, '');
    const definitions = new Map();
    const normalize = label => label.trim().replace(/\s+/g, ' ').toLowerCase();
    const checkLink = raw => {
      const target = destination(raw);
      if (!target || target.startsWith('#') || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) return;
      let decoded;
      try { decoded = decodeURIComponent(target.split(/[?#]/)[0]); }
      catch { report(`Invalid URL encoding: ${target}`); return; }
      const absolute = target.startsWith('/') ? path.resolve(root, `.${decoded}`) : path.resolve(root, path.dirname(file), decoded);
      if (!inside(root, absolute)) report(`Link escapes root: ${target}`);
      else if (!fs.existsSync(absolute)) report(`Missing link target: ${target}`);
    };
    const body = text.replace(/^\s{0,3}\[([^\]]+)\]:\s*(<[^>]*>|\S+)(?:\s+.*)?$/gm, (_, label, target) => {
      definitions.set(normalize(label), target);
      checkLink(target);
      return '';
    });
    const withoutInline = body.replace(/!?\[([^\]\n]*)\]\(\s*(<[^>]*>|(?:[^()\n]|\([^()]*\))*)\s*\)/g, (_, label, target) => {
      checkLink(target);
      return '';
    });
    const withoutReferences = withoutInline.replace(/!?\[([^\]\n]+)\]\[([^\]\n]*)\]/g, (_, label, id) => {
      if (!definitions.has(normalize(id || label))) report(`Undefined reference: ${id || label}`);
      return '';
    });
    for (const match of withoutReferences.matchAll(/!?\[([^\]\n]+)\]/g)) {
      const target = definitions.get(normalize(match[1]));
      if (target) checkLink(target);
    }
    const portable = file.replaceAll('\\', '/');
    if (/^docs\/subsystems\/[^/]+\.md$/i.test(portable) && !/\/(?:README|_template)\.md$/i.test(portable)) {
      if (/(?:[:#]L\d+\b|\.[a-z\d]+:\d+\b)/i.test(source)) report('Line-number anchors are not allowed');
      for (const match of source.matchAll(/(`+)([^`\n]+)\1/g)) {
        const target = match[2].replace(/^\.\//, '').replace(/[?#].*$/, '').replace(/:\d+(?:-\d+)?$/, '');
        if (!topDirs.has(target.split('/')[0])) continue;
        const absolute = path.resolve(root, target);
        if (!inside(root, absolute) || !fs.existsSync(absolute)) report(`Missing code path: ${match[2]}`);
      }
    }
  }
  return { ok: errors.length === 0, errors, checked: files.size };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = checkDocs(process.cwd());
    for (const error of result.errors) console.error(error);
    console.log(`Documentation: ${result.checked} files checked`);
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
