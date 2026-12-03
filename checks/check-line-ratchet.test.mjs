import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { countSourceLines, parseBaseline, generateBaseline, checkLineRatchet, parseArgs } from './check-line-ratchet.mjs';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lines-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  execFileSync('git', ['init', '--quiet', root]);
  return root;
}

function write(root, file, text) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
}

test('counts physical lines with and without final newlines', () => {
  for (const [text, expected] of [['', 0], ['a', 1], ['a\n', 1], ['a\nb', 2], ['a\r\nb\r\n', 2], ['\n\n', 2]]) {
    assert.equal(countSourceLines(text), expected);
  }
  assert.throws(() => countSourceLines(null), /string/);
});

test('parses versioned and plain baselines', () => {
  assert.equal(parseBaseline('{"version":1,"files":{"src/a.js":700}}')['src/a.js'], 700);
  assert.equal(parseBaseline({ 'a.js': 601 })['a.js'], 601);
  assert.equal(Object.getPrototypeOf(parseBaseline('{}')), null);
});

for (const value of ['[]', 'null', '{', '{"version":2,"files":{}}', '{"files":[]}', '{"a.js":-1}', '{"a.js":1.1}', '{"a.js":"700"}', '{"../a.js":700}', '{"/a.js":700}']) {
  test(`rejects malformed baseline ${value}`, () => assert.throws(() => parseBaseline(value)));
}

test('enforces default 600-line limit on untracked source files', t => {
  const root = fixture(t);
  write(root, 'good.mjs', 'x\n'.repeat(600));
  write(root, 'bad.mjs', 'x\n'.repeat(601));
  const result = checkLineRatchet(root);
  assert.equal(result.checked, 2);
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /bad.mjs: 601/);
});

test('baseline permits existing debt but rejects growth and new debt', t => {
  const root = fixture(t);
  write(root, 'existing.js', 'x\n'.repeat(700));
  const baseline = generateBaseline(root);
  assert.deepEqual(baseline, { version: 1, files: { 'existing.js': 700 } });
  write(root, '.line-baseline.json', JSON.stringify(baseline));
  assert.equal(checkLineRatchet(root).ok, true);
  write(root, 'existing.js', 'x\n'.repeat(701));
  write(root, 'new.js', 'x\n'.repeat(601));
  assert.equal(checkLineRatchet(root).errors.length, 2);
  write(root, 'existing.js', 'x\n'.repeat(650));
  fs.unlinkSync(path.join(root, 'new.js'));
  assert.equal(checkLineRatchet(root).ok, true);
});

test('honors configured extensions, limit, ignores and baseline path', t => {
  const root = fixture(t);
  write(root, 'repo-kit.json', JSON.stringify({ lineRatchet: { limit: 2, extensions: ['txt'], ignore: ['generated/**', '**/skip.txt'], baseline: 'config/lines.json' } }));
  write(root, 'a.txt', 'x\n'.repeat(3));
  write(root, 'skip.txt', 'x\n'.repeat(20));
  write(root, 'deep/skip.txt', 'x\n'.repeat(20));
  write(root, 'generated/a.txt', 'x\n'.repeat(20));
  write(root, 'node_modules/a.txt', 'x\n'.repeat(20));
  write(root, 'a.js', 'x\n'.repeat(20));
  assert.equal(checkLineRatchet(root).checked, 1);
  const result = checkLineRatchet(root, { initBaseline: true });
  assert.equal(result.ok, true);
  assert.equal(parseBaseline(fs.readFileSync(path.join(root, 'config/lines.json'), 'utf8'))['a.txt'], 3);
  assert.equal(checkLineRatchet(root).ok, true);
});

test('working tree honors gitignore and skips deleted tracked files', t => {
  const root = fixture(t);
  write(root, '.gitignore', 'ignored.js\n');
  write(root, 'ignored.js', 'x\n'.repeat(700));
  write(root, 'deleted.js', 'x\n'.repeat(700));
  execFileSync('git', ['-C', root, 'add', 'deleted.js']);
  fs.unlinkSync(path.join(root, 'deleted.js'));
  assert.equal(checkLineRatchet(root, { workingTree: true }).checked, 0);
});

test('revision mode reads changed committed blobs, independent of working tree', t => {
  const root = fixture(t);
  // Write Git objects directly so revision tests never create a commit through git commit.
  const blob = source => execFileSync('git', ['-C', root, 'hash-object', '-w', '--stdin'], { input: source, encoding: 'utf8' }).trim();
  const tree = entries => execFileSync('git', ['-C', root, 'mktree'], { input: entries.map(([name, id]) => `100644 blob ${id}\t${name}\n`).join(''), encoding: 'utf8' }).trim();
  const commit = (treeId, parent) => execFileSync('git', ['-C', root, 'commit-tree', treeId, ...(parent ? ['-p', parent] : [])], {
    input: 'test revision\n', encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com' },
  }).trim();
  const old = blob('x\n'.repeat(700));
  const base = commit(tree([['unchanged.js', old], ['changed.js', blob('x\n')], ['deleted.js', old]]));
  const head = commit(tree([['unchanged.js', old], ['changed.js', blob('x\n'.repeat(601))]]), base);
  write(root, 'changed.js', 'short');
  const result = checkLineRatchet(root, { base, head });
  assert.equal(result.checked, 1);
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /changed.js: 601/);
  execFileSync('git', ['-C', root, 'update-ref', 'HEAD', head]);
  assert.deepEqual(checkLineRatchet(root, { base }).errors, result.errors);
});

test('rejects invalid revision and conflicting or invalid options', t => {
  const root = fixture(t);
  for (const options of [{ limit: 0 }, { limit: 1.5 }, { extensions: 'js' }, { ignore: [1] }, { baseline: '../outside.json' }, { head: 'HEAD' }, { workingTree: true, base: 'HEAD' }, { base: '--bad' }]) {
    assert.throws(() => checkLineRatchet(root, options));
  }
  assert.throws(() => generateBaseline(root, { base: 'HEAD' }), /working tree/);
});

test('parses CLI options and rejects unknown or incomplete arguments', () => {
  assert.deepEqual(parseArgs(['--base', 'abc', '--head', 'def', '--limit', '20']), { base: 'abc', head: 'def', limit: 20 });
  assert.deepEqual(parseArgs(['--init-baseline', '--working-tree']), { initBaseline: true, workingTree: true });
  assert.throws(() => parseArgs(['--base']), /Missing value/);
  assert.throws(() => parseArgs(['--other']), /Unknown option/);
});

test('CLI initializes and checks a baseline', t => {
  const root = fixture(t);
  write(root, 'large.js', 'x\n'.repeat(601));
  const script = fileURLToPath(new URL('./check-line-ratchet.mjs', import.meta.url));
  const run = args => spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8' });
  assert.equal(run(['--working-tree']).status, 1);
  assert.equal(run(['--init-baseline']).status, 0);
  assert.equal(run([]).status, 0);
  assert.equal(run(['--unknown']).status, 1);
});
