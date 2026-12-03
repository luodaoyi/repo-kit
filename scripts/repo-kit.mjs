#!/usr/bin/env node
import { lstat, mkdir, readFile, readdir, realpath, rmdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const kitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const languages = ['go', 'rust', 'ts', 'python', 'zig', 'generic'];
const ignored = new Set(['.git', 'node_modules', 'target', 'dist', 'build', '.venv', '__pycache__', '.zig-cache', 'zig-out']);
const baselineName = '.repo-kit-baseline.json';

async function stat(file) {
  try { return await lstat(file); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

function lineCount(text) {
  return text === '' ? 0 : text.split('\n').length - Number(text.endsWith('\n'));
}

async function filesIn(root, prefix = '') {
  const files = [];
  for (const entry of await readdir(path.join(root, prefix), { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const name = path.posix.join(prefix, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) files.push(...await filesIn(root, name));
    else if (entry.isFile()) files.push(name);
  }
  return files.sort();
}

async function safePath(root, relative) {
  if (path.isAbsolute(relative) || relative.split(/[\\/]/).includes('..')) {
    throw new Error(`Unsafe path: ${relative}`);
  }
  let current = root;
  for (const part of relative.split(/[\\/]/)) {
    current = path.join(current, part);
    const info = await stat(current);
    if (info?.isSymbolicLink()) throw new Error(`Refusing symbolic link: ${current}`);
  }
  return current;
}

async function prepareRoot(target) {
  const root = path.resolve(target);
  const anchor = path.parse(root).root;
  await safePath(anchor, path.relative(anchor, root));
  await mkdir(root, { recursive: true });
  return realpath(root);
}

// This function is serialized into each generated repository; keep its imports local.
async function checkAll() {
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Node.js >=22 is required');
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const root = path.resolve(process.argv[2] || '.');
  const config = JSON.parse(await fs.readFile(path.join(root, 'repo-kit.json'), 'utf8'));
  if (config.maxLines !== 600) throw new Error('repo-kit.json: maxLines must be 600');
  const baselinePath = '.repo-kit-baseline.json';
  let baseline = {};
  if (config.ratchet) {
    baseline = JSON.parse(await fs.readFile(path.join(root, baselinePath), 'utf8'));
    for (const [name, count] of Object.entries(baseline)) {
      if (!Number.isInteger(count) || count <= 600 || name.includes('\\') ||
          path.isAbsolute(name) || name.split('/').includes('..')) {
        throw new Error(`Invalid baseline entry: ${name}`);
      }
    }
  }
  const ignored = new Set(['.git', 'node_modules', 'target', 'dist', 'build', '.venv', '__pycache__', '.zig-cache', 'zig-out']);
  const failures = [];
  const seen = new Set();
  async function walk(directory, prefix = '') {
    for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
      if (ignored.has(entry.name) || entry.isSymbolicLink()) continue;
      const relative = prefix + entry.name;
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) { await walk(file, relative + '/'); continue; }
      if (!entry.isFile() || relative === baselinePath) continue;
      const bytes = await fs.readFile(file);
      if (bytes.includes(0)) continue;
      const text = bytes.toString('utf8');
      const count = text === '' ? 0 : text.split('\n').length - Number(text.endsWith('\n'));
      seen.add(relative);
      const limit = Object.hasOwn(baseline, relative) ? baseline[relative] : 600;
      if (count > limit) failures.push(`${relative}: ${count} lines exceeds ${limit}`);
      if (Object.hasOwn(baseline, relative) && count < baseline[relative]) {
        failures.push(`${relative}: lower or remove its baseline entry to ${count}`);
      }
      if (/[\u2e80-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/u.test(text)) {
        failures.push(`${relative}: non-English CJK text`);
      }
      if (/^(?:<{7}|={7}|>{7})(?: |$)/m.test(text)) failures.push(`${relative}: merge conflict marker`);
      if (/^\.github\/workflows\/[^/]+\.ya?ml$/.test(relative)) {
        for (const match of text.matchAll(/^\s*(?:-\s*)?uses:\s*([^\s#]+).*$/gm)) {
          if (!/^[\w.-]+\/[\w./-]+@[a-f0-9]{40}$/.test(match[1])) {
            failures.push(`${relative}: action must use a 40-hex SHA: ${match[1]}`);
          }
        }
      }
    }
  }
  await walk(root);
  for (const name of Object.keys(baseline)) {
    if (!seen.has(name)) failures.push(`${name}: remove stale baseline entry`);
  }
  if (failures.length) throw new Error(failures.join('\n'));
  console.log('Repository checks passed.');
}

function checkSource() {
  return `#!/usr/bin/env node\n${checkAll.toString()}\nawait checkAll();\n`;
}

function render(text, values) {
  return text.replace(/\{\{(PROJECT_NAME|BASE_SHA|DATE|LANGUAGE|RATCHET)\}\}/g,
    (_, key) => values[key]);
}

function validateOptions(options, root) {
  const language = options.language ?? 'generic';
  if (!languages.includes(language)) throw new Error(`Unknown language: ${language}`);
  const name = options.projectName ?? path.basename(root);
  if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]*$/.test(name)) throw new Error('Project name must be English text without markup');
  const baseSha = options.baseSha ?? 'HEAD';
  if (!/^(?:HEAD|[a-fA-F0-9]{7,40})$/.test(baseSha)) throw new Error('Base SHA must be HEAD or a 7-40 digit hex SHA');
  const date = options.date ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) {
    throw new Error('Date must be a valid YYYY-MM-DD date');
  }
  return { PROJECT_NAME: name, BASE_SHA: baseSha, DATE: date, LANGUAGE: language, RATCHET: String(Boolean(options.withRatchet)) };
}

async function install(target, options, fresh, sourceRoot = kitRoot) {
  const absolute = path.resolve(target);
  const values = validateOptions(options, absolute);
  if (fresh && await stat(absolute) && (await readdir(absolute)).length) {
    throw new Error('init requires an empty directory; use adopt for an existing repository');
  }
  const root = await prepareRoot(absolute);
  const plan = new Map();
  const base = path.join(sourceRoot, 'templates/base');
  for (const name of await filesIn(base)) {
    plan.set(name, render(await readFile(path.join(base, name), 'utf8'), values));
  }
  const languageRoot = path.join(sourceRoot, 'templates/lang', values.LANGUAGE);
  for (const name of await filesIn(languageRoot)) {
    let destination = name;
    if (name === 'ci.yml') destination = '.github/workflows/ci.yml';
    if (name === 'ci.yml' && !fresh && sourceRoot !== root && await stat(path.join(root, destination))) {
      destination = '.github/workflows/repo-kit-guardrails.yml';
    }
    plan.set(destination, render(await readFile(path.join(languageRoot, name), 'utf8'), values));
  }
  plan.set('scripts/checks/check-all.mjs', checkSource());
  if (sourceRoot === root && await stat(path.join(root, 'checks'))) {
    await safePath(root, 'checks');
    for (const name of await filesIn(path.join(root, 'checks'))) {
      if (name.endsWith('.mjs')) {
        plan.set(`scripts/checks/${name}`, await readFile(path.join(root, 'checks', name), 'utf8'));
      }
    }
  }
  if (options.withRatchet) {
    const existingConfig = await stat(path.join(root, 'repo-kit.json'));
    if (existingConfig && !options.force) {
      const config = JSON.parse(await readFile(path.join(root, 'repo-kit.json'), 'utf8'));
      if (config.ratchet !== true || config.maxLines !== 600) {
        throw new Error('Existing repo-kit.json must set ratchet:true and maxLines:600, or use --force');
      }
    }
    const baseline = Object.create(null);
    for (const name of await filesIn(root)) {
      if (name === baselineName || (plan.has(name) && options.force)) continue;
      const bytes = await readFile(path.join(root, name));
      if (bytes.includes(0)) continue;
      const count = lineCount(bytes.toString('utf8'));
      if (count > 600) baseline[name] = count;
    }
    plan.set(baselineName, JSON.stringify(baseline, null, 2) + '\n');
  }
  const writes = [];
  const skipped = [];
  for (const [name, content] of plan) {
    const file = await safePath(root, name);
    const info = await stat(file);
    if (info && !info.isFile()) throw new Error(`Destination is not a regular file: ${name}`);
    if (info && !options.force) { skipped.push(name); continue; }
    writes.push({ name, file, content });
  }
  for (const { file, content, name } of writes) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content, { encoding: 'utf8', flag: options.force ? 'w' : 'wx', mode: name.startsWith('.agents/') ? 0o755 : 0o644 });
  }
  return { root, written: writes.map(({ name }) => name), skipped };
}

export async function initRepo(target, options = {}) {
  return install(target, options, true);
}

export async function adoptRepo(target, options = {}) {
  return install(target, options, false);
}

export async function detachTemplate(target, options = {}) {
  const root = await prepareRoot(target);
  await safePath(root, 'templates/base/repo-kit.json');
  if (!(await stat(path.join(root, 'templates/base/repo-kit.json')))?.isFile()) {
    throw new Error('detach requires the kit templates in the target repository');
  }
  const authoring = [
    'scripts/repo-kit.mjs', 'scripts/repo-kit.test.mjs',
    'docs/adoption.md', 'docs/subsystems/checks-engine.md',
    'docs/subsystems/scaffolding-cli.md', '.github/workflows/reusable-guardrails.yml',
    'README.zh-CN.md', 'scripts/line-ratchet-baseline.json',
    ...[
      'CLAUDE.md', 'AGENTS.md', 'CONTRIBUTING.md', 'LESSONS.md', 'repo-kit.json',
      'docs/code-standards.md', 'docs/contributors.md', 'docs/subsystems/README.md',
      'docs/subsystems/_template.md', '.agents/setup', '.agents/resume',
      '.github/ISSUE_TEMPLATE/bug_report.yml', '.github/ISSUE_TEMPLATE/feature_request.yml',
      '.github/ISSUE_TEMPLATE/config.yml', '.github/PULL_REQUEST_TEMPLATE.md',
      '.github/branch-protection.json',
    ].map(name => `templates/base/${name}`),
    ...languages.flatMap(language => ['Makefile', 'ci.yml', 'README.md']
      .map(name => `templates/lang/${language}/${name}`)),
    'guard-examples/README.md', 'guard-examples/go/guards_test.go',
    'guard-examples/rust/guard_tests.rs', 'guard-examples/ts/guards.test.mjs',
    'guard-examples/python/test_guards.py', 'guard-examples/zig/guards_test.zig',
  ];
  if (await stat(path.join(root, 'checks'))) {
    await safePath(root, 'checks');
    for (const name of await filesIn(path.join(root, 'checks'))) {
      if (name.endsWith('.mjs')) authoring.push(`checks/${name}`);
    }
  }
  for (const name of authoring) {
    const file = await safePath(root, name);
    const info = await stat(file);
    if (info && !info.isFile()) throw new Error(`Authoring path is not a regular file: ${name}`);
  }
  const result = await install(root, { ...options, force: true }, false, root);
  const removed = [];
  for (const name of authoring) {
    const file = path.join(root, name);
    if (await stat(file)) { await unlink(file); removed.push(name); }
  }
  const directories = new Set(authoring.flatMap(name => {
    const parents = [];
    for (let dir = path.posix.dirname(name); dir !== '.'; dir = path.posix.dirname(dir)) parents.push(dir);
    return parents;
  }));
  for (const directory of [...directories].sort((a, b) => b.length - a.length)) {
    try { await rmdir(path.join(root, directory)); }
    catch (error) { if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(error.code)) throw error; }
  }
  return { ...result, removed };
}

const usage = 'Usage: node scripts/repo-kit.mjs <init|adopt|detach> [directory] [--lang go|rust|ts|python|zig|generic] [--name NAME] [--base-sha SHA] [--date YYYY-MM-DD] [--with-ratchet] [--force]';

async function main(args) {
  if (args.length === 0 || (args.length === 1 && args[0] === '--help')) { console.log(usage); return; }
  const command = args.shift();
  const actions = { init: initRepo, adopt: adoptRepo, detach: detachTemplate };
  if (!Object.hasOwn(actions, command)) throw new Error(usage);
  let target;
  const options = {};
  const flags = { '--lang': 'language', '--name': 'projectName', '--base-sha': 'baseSha', '--date': 'date' };
  while (args.length) {
    const arg = args.shift();
    if (arg === '--force') options.force = true;
    else if (arg === '--with-ratchet') options.withRatchet = true;
    else if (Object.hasOwn(flags, arg)) {
      if (!args[0] || args[0].startsWith('--')) throw new Error(`Missing value for ${arg}`);
      options[flags[arg]] = args.shift();
    } else if (arg.startsWith('-') || target !== undefined) throw new Error(`Unexpected argument: ${arg}`);
    else target = arg;
  }
  if (command === 'init' && target === undefined) throw new Error('init requires a directory');
  const result = await actions[command](target ?? '.', options);
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try {
    if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Node.js >=22 is required');
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
