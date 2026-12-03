import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const defaultExtensions = ['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.rs', '.go', '.py', '.c', '.h', '.cpp', '.hpp', '.java', '.sh'];
const defaultIgnore = ['.git/**', 'node_modules/**', '.worktrees/**', 'target/**', 'dist/**', 'build/**'];

export function countSourceLines(source) {
  if (typeof source !== 'string') throw new TypeError('Source must be a string');
  if (!source) return 0;
  return source.split('\n').length - (source.endsWith('\n') ? 1 : 0);
}

export function parseBaseline(source) {
  const parsed = typeof source === 'string' ? JSON.parse(source) : source;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Baseline must be an object');
  if (parsed.version !== undefined && parsed.version !== 1) throw new Error('Unsupported baseline version');
  const files = parsed.files ?? parsed;
  if (!files || typeof files !== 'object' || Array.isArray(files)) throw new Error('Baseline files must be an object');
  const result = Object.create(null);
  for (const [file, count] of Object.entries(files)) {
    if (!file || path.posix.isAbsolute(file) || /^[a-z]:/i.test(file) || file.includes('\\') || file.split('/').includes('..')) throw new Error(`Invalid baseline path: ${file}`);
    if (!Number.isSafeInteger(count) || count < 0) throw new Error(`Invalid baseline count: ${file}`);
    result[file] = count;
  }
  return result;
}

function settings(root, opts) {
  const configPath = path.join(root, 'repo-kit.json');
  const config = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};
  const defaultBaseline = config.ratchet || fs.existsSync(path.join(root, '.repo-kit-baseline.json')) ? '.repo-kit-baseline.json' : '.line-baseline.json';
  const options = { limit: config.maxLines ?? 600, extensions: defaultExtensions, baseline: defaultBaseline, ignore: [], ...config.lineRatchet, ...opts };
  if (!Number.isSafeInteger(options.limit) || options.limit < 1) throw new Error('Line limit must be a positive integer');
  for (const key of ['extensions', 'ignore']) {
    if (!Array.isArray(options[key]) || options[key].some(value => typeof value !== 'string' || !value)) throw new Error(`${key} must be an array of nonempty strings`);
  }
  if (typeof options.baseline !== 'string' || !options.baseline) throw new Error('baseline must be a path');
  const baseline = path.resolve(root, options.baseline);
  const relative = path.relative(root, baseline);
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error('Baseline must be inside the repository');
  if (options.workingTree && (options.base || options.head)) throw new Error('--working-tree cannot be combined with --base or --head');
  if (options.head && !options.base) throw new Error('--head requires --base');
  return { ...options, baseline };
}

function git(root, args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}

function glob(pattern) {
  let expression = '';
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] === '*') {
      if (pattern[i + 1] === '*') {
        i++;
        if (pattern[i + 1] === '/') { i++; expression += '(?:.*/)?'; }
        else expression += '.*';
      } else expression += '[^/]*';
    } else if (pattern[i] === '?') expression += '[^/]';
    else expression += pattern[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${expression}(?:/.*)?$`);
}

function sources(root, options) {
  const extensions = new Set(options.extensions.map(ext => ext.startsWith('.') ? ext : `.${ext}`));
  const ignores = [...defaultIgnore, ...options.ignore].map(glob);
  let files;
  let revision;
  if (options.base) {
    const base = git(root, ['rev-parse', '--verify', '--end-of-options', `${options.base}^{commit}`]).trim();
    revision = git(root, ['rev-parse', '--verify', '--end-of-options', `${options.head ?? 'HEAD'}^{commit}`]).trim();
    files = git(root, ['diff', '--name-only', '--diff-filter=ACMRT', '-z', base, revision, '--']).split('\0').filter(Boolean);
  } else files = git(root, ['ls-files', '--cached', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean);
  const counts = {};
  for (const file of [...new Set(files)].sort()) {
    if (!extensions.has(path.posix.extname(file)) || ignores.some(pattern => pattern.test(file))) continue;
    let source;
    if (revision) {
      const entry = git(root, ['ls-tree', revision, '--', file]);
      if (!/^100(?:644|755) blob /.test(entry)) continue;
      source = git(root, ['show', `${revision}:${file}`]);
    } else {
      const absolute = path.join(root, file);
      if (!fs.existsSync(absolute) || !fs.lstatSync(absolute).isFile()) continue;
      source = fs.readFileSync(absolute, 'utf8');
    }
    counts[file] = countSourceLines(source);
  }
  return counts;
}

export function generateBaseline(root, opts = {}) {
  root = path.resolve(root);
  const options = settings(root, opts);
  if (options.base || options.head) throw new Error('Baseline generation requires the working tree');
  const counts = sources(root, options);
  return { version: 1, files: Object.fromEntries(Object.entries(counts).filter(([, count]) => count > options.limit)) };
}

export function checkLineRatchet(root, opts = {}) {
  root = path.resolve(root);
  const options = settings(root, opts);
  if (options.initBaseline) {
    const baseline = generateBaseline(root, opts);
    fs.mkdirSync(path.dirname(options.baseline), { recursive: true });
    fs.writeFileSync(options.baseline, `${JSON.stringify(baseline, null, 2)}\n`, 'utf8');
    return { ok: true, errors: [], checked: Object.keys(baseline.files).length, baseline };
  }
  const baseline = fs.existsSync(options.baseline) ? parseBaseline(fs.readFileSync(options.baseline, 'utf8')) : {};
  const counts = sources(root, options);
  const errors = [];
  for (const [file, count] of Object.entries(counts)) {
    const allowed = Math.max(options.limit, baseline[file] ?? 0);
    if (count > allowed) errors.push(`${file}: ${count} lines exceeds ${allowed} (limit ${options.limit})`);
  }
  return { ok: errors.length === 0, errors, checked: Object.keys(counts).length };
}

export function parseArgs(args) {
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--working-tree') options.workingTree = true;
    else if (arg === '--init-baseline') options.initBaseline = true;
    else if (['--base', '--head', '--limit', '--baseline'].includes(arg)) {
      if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`Missing value for ${arg}`);
      options[arg.slice(2)] = arg === '--limit' ? Number(args[++i]) : args[++i];
    } else throw new Error(`Unknown option: ${arg}`);
  }
  return options;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = checkLineRatchet(process.cwd(), parseArgs(process.argv.slice(2)));
    for (const error of result.errors) console.error(error);
    console.log(`Line ratchet: ${result.checked} files checked`);
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
