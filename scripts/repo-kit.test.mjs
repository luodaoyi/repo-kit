import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { adoptRepo, detachTemplate, initRepo } from './repo-kit.mjs';

const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(source, 'scripts/repo-kit.mjs');
const languages = ['go', 'rust', 'ts', 'python', 'zig', 'generic'];
const pins = {
  checkout: '11d5960a326750d5838078e36cf38b85af677262',
  'setup-node': '49933ea5288caeca8642d1e84afbd3f7d6820020',
  'setup-go': '40f1582b2485089dde7abd97c1529aa768e1baff',
  'setup-python': 'a26af69be951a213d495a4c3e4e4022e16d87065',
};

async function temporary(t) {
  const root = await mkdtemp(path.join(tmpdir(), 'repo-kit-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

async function put(root, file, content) {
  await mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await writeFile(path.join(root, file), content);
}

const read = (root, file) => readFile(path.join(root, file), 'utf8');
const json = async (root, file) => JSON.parse(await read(root, file));
const run = (args, cwd) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8', shell: false });
const check = root => run(['scripts/checks/check-all.mjs'], root);
const lines = count => 'line\n'.repeat(count);

async function inventory(root, prefix = '') {
  const result = [];
  for (const entry of await readdir(path.join(root, prefix), { withFileTypes: true })) {
    if (entry.name === '.git') continue;
    const name = path.posix.join(prefix, entry.name);
    if (entry.isDirectory()) result.push(...await inventory(root, name));
    else result.push(name);
  }
  return result.sort();
}

for (const language of languages) {
  test(`init renders and checks the ${language} project`, async t => {
    const root = path.join(await temporary(t), 'project');
    const result = await initRepo(root, {
      language, projectName: 'Example Project', baseSha: 'a'.repeat(40), date: '2026-12-03',
    });
    assert.equal(result.skipped.length, 0);
    assert.ok(result.written.includes('scripts/checks/check-all.mjs'));
    assert.equal(await read(root, 'CLAUDE.md'), '@AGENTS.md\n@LESSONS.md\n');
    assert.match(await read(root, 'AGENTS.md'), /^# Example Project/);
    assert.match(await read(root, 'LESSONS.md'), /reviewed-through: a{40} \(2026-12-03\)/);
    assert.deepEqual(await json(root, 'repo-kit.json'), {
      projectName: 'Example Project', language, nodeVersion: '>=22', maxLines: 600, ratchet: false,
    });
    for (const file of await inventory(root)) {
      assert.doesNotMatch(await read(root, file), /\{\{(?:PROJECT_NAME|BASE_SHA|DATE|LANGUAGE|RATCHET)\}\}/);
    }
    const checked = check(root);
    assert.equal(checked.status, 0, checked.stderr);
    assert.match(checked.stdout, /checks passed/);
    const config = await json(root, '.github/branch-protection.json');
    assert.deepEqual(config.required_status_checks, { strict: true, contexts: ['ci-gate'] });
    assert.equal(config.enforce_admins, true);
    assert.equal(config.required_conversation_resolution, true);
  });
}

test('all language templates pin actions and gate every check result', async () => {
  for (const language of languages) {
    const workflow = await read(source, `templates/lang/${language}/ci.yml`);
    for (const match of workflow.matchAll(/uses: actions\/([\w-]+)@([^\s]+)/g)) {
      assert.equal(match[2], pins[match[1]], `${language}: ${match[1]}`);
    }
    assert.match(workflow, /cancel-in-progress: \$\{\{ github.ref != 'refs\/heads\/main' \}\}/);
    assert.match(workflow, /run: node scripts\/checks\/check-all.mjs/);
    assert.match(workflow, /run: make test/);
    assert.match(workflow, /if: \$\{\{ always\(\) \}\}/);
    assert.match(workflow, /needs: \[checks\]/);
    assert.match(workflow, /test "\$CHECK_RESULT" = success/);
    const make = await read(source, `templates/lang/${language}/Makefile`);
    assert.match(make, /ifneq \(\$\(realpath \$\(CURDIR\)\),\$\(REPO_ROOT\)\)/);
    for (const target of ['setup', 'build', 'test', 'check']) assert.match(make, new RegExp(`^${target}:`, 'm'));
  }
});

test('init refuses populated targets, even with force', async t => {
  const root = await temporary(t);
  await put(root, 'keep.txt', 'original');
  await assert.rejects(initRepo(root, { force: true }), /empty directory/);
  assert.deepEqual(await inventory(root), ['keep.txt']);
});

test('adoption preserves existing bytes and creates a separate workflow', async t => {
  const root = await temporary(t);
  await put(root, 'AGENTS.md', '\ufefflocal rules\r\n');
  await put(root, '.github/workflows/ci.yml', 'existing workflow\r\n');
  await put(root, 'src/custom.txt', 'user data');
  const result = await adoptRepo(root, { language: 'go' });
  assert.ok(result.skipped.includes('AGENTS.md'));
  assert.equal(await read(root, 'AGENTS.md'), '\ufefflocal rules\r\n');
  assert.equal(await read(root, '.github/workflows/ci.yml'), 'existing workflow\r\n');
  assert.equal(await read(root, 'src/custom.txt'), 'user data');
  assert.match(await read(root, '.github/workflows/repo-kit-guardrails.yml'), /setup-go@/);
  const before = new Map(await Promise.all((await inventory(root)).map(async name => [name, await read(root, name)])));
  await adoptRepo(root, { language: 'rust' });
  for (const [name, content] of before) assert.equal(await read(root, name), content);
});

test('force overwrites managed files and preserves unrelated files', async t => {
  const root = await temporary(t);
  await put(root, 'AGENTS.md', 'old');
  await put(root, 'keep.txt', 'keep');
  await adoptRepo(root, { force: true, projectName: 'Replacement' });
  assert.match(await read(root, 'AGENTS.md'), /Replacement/);
  assert.equal(await read(root, 'keep.txt'), 'keep');
});

test('invalid options fail before any files are created', async t => {
  const base = await temporary(t);
  for (const options of [
    { language: 'unknown' }, { projectName: '../escape' }, { projectName: 'bad"json' },
    { projectName: String.fromCodePoint(0x4e00) }, { baseSha: 'not-a-sha' },
    { date: '2026-02-30' }, { date: 'tomorrow' },
  ]) {
    const root = path.join(base, 'invalid');
    await assert.rejects(initRepo(root, options));
    await assert.rejects(lstat(root), { code: 'ENOENT' });
  }
});

test('adoption validates every destination before writing', async t => {
  const root = await temporary(t);
  await mkdir(path.join(root, 'CONTRIBUTING.md'));
  await assert.rejects(adoptRepo(root), /not a regular file/);
  assert.deepEqual(await inventory(root), []);
});

test('adoption refuses linked destinations and linked target roots', async t => {
  const base = await temporary(t);
  const outside = path.join(base, 'outside');
  const root = path.join(base, 'project');
  await mkdir(outside);
  await mkdir(root);
  await symlink(outside, path.join(root, 'docs'), process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(adoptRepo(root), /symbolic link/);
  assert.deepEqual(await inventory(outside), []);
  await symlink(outside, path.join(base, 'linked'), process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(adoptRepo(path.join(base, 'linked')), /symbolic link/);
});

test('line guard handles exact boundaries and a missing final newline', async t => {
  const root = await temporary(t);
  await initRepo(root);
  for (const text of ['', lines(600), lines(599) + 'last']) {
    await put(root, 'boundary.txt', text);
    assert.equal(check(root).status, 0);
  }
  await put(root, 'boundary.txt', lines(601));
  assert.match(check(root).stderr, /601 lines exceeds 600/);
  await put(root, 'boundary.txt', lines(600).replaceAll('\n', '\r\n'));
  assert.equal(check(root).status, 0);
});

test('ratchet baselines only oversized legacy text and rejects growth', async t => {
  const root = await temporary(t);
  await put(root, 'src/legacy.txt', lines(720));
  await put(root, 'small.txt', lines(600));
  await put(root, 'binary.bin', Buffer.from([0, 255, 10]));
  await put(root, 'node_modules/vendor.txt', lines(900));
  await adoptRepo(root, { withRatchet: true });
  assert.deepEqual(await json(root, '.repo-kit-baseline.json'), { 'src/legacy.txt': 720 });
  assert.equal(check(root).status, 0);
  await put(root, 'src/legacy.txt', lines(721));
  assert.match(check(root).stderr, /721 lines exceeds 720/);
  await put(root, 'src/legacy.txt', lines(710));
  assert.match(check(root).stderr, /lower or remove its baseline entry to 710/);
  await put(root, '.repo-kit-baseline.json', '{"src/legacy.txt":710}\n');
  assert.equal(check(root).status, 0);
  await put(root, 'new.txt', lines(601));
  assert.match(check(root).stderr, /new.txt: 601 lines exceeds 600/);
});

test('ratchet rejects stale, malformed, and no-longer-oversized entries', async t => {
  const root = await temporary(t);
  await initRepo(root, { withRatchet: true });
  for (const [baseline, pattern] of [
    [{ 'gone.txt': 700 }, /remove stale baseline entry/],
    [{ 'small.txt': 600 }, /Invalid baseline entry/],
    [{ '../escape': 700 }, /Invalid baseline entry/],
    [{ 'bad.txt': '700' }, /Invalid baseline entry/],
  ]) {
    await put(root, '.repo-kit-baseline.json', JSON.stringify(baseline));
    assert.match(check(root).stderr, pattern);
  }
});

test('ratchet preserves an existing baseline without silently refreshing it', async t => {
  const root = await temporary(t);
  await put(root, 'legacy.txt', lines(700));
  await adoptRepo(root, { withRatchet: true });
  await put(root, 'legacy.txt', lines(701));
  await adoptRepo(root, { withRatchet: true });
  assert.deepEqual(await json(root, '.repo-kit-baseline.json'), { 'legacy.txt': 700 });
  assert.notEqual(check(root).status, 0);
});

test('ratchet requires explicit integration with an existing config', async t => {
  const root = await temporary(t);
  await put(root, 'repo-kit.json', '{"ratchet":false,"maxLines":600}\n');
  await assert.rejects(adoptRepo(root, { withRatchet: true }), /Existing repo-kit.json/);
  assert.deepEqual(await inventory(root), ['repo-kit.json']);
  await adoptRepo(root, { withRatchet: true, force: true });
  assert.equal((await json(root, 'repo-kit.json')).ratchet, true);
  assert.equal(check(root).status, 0);
});

test('checks reject CJK, conflict markers, and unpinned actions', async t => {
  const root = await temporary(t);
  await initRepo(root);
  await put(root, 'bad.txt', String.fromCodePoint(0x4e00));
  assert.match(check(root).stderr, /non-English CJK/);
  await put(root, 'bad.txt', '<<<<<<< branch\n');
  assert.match(check(root).stderr, /merge conflict marker/);
  await put(root, 'bad.txt', 'okay\n');
  await put(root, '.github/workflows/unsafe.yml', 'steps:\n  - uses: actions/checkout@main\n');
  assert.match(check(root).stderr, /40-hex SHA/);
});

test('detach installs a standalone project and removes only known authoring files', async t => {
  const root = await temporary(t);
  const authoring = [
    'docs/adoption.md', 'docs/subsystems/checks-engine.md',
    'docs/subsystems/scaffolding-cli.md', '.github/workflows/reusable-guardrails.yml',
    'README.zh-CN.md', 'scripts/line-ratchet-baseline.json',
  ];
  for (const name of ['templates', 'guard-examples', 'scripts', 'checks', 'docs', '.github',
    'repo-kit.json', 'AGENTS.md', 'README.md', 'README.zh-CN.md', 'LESSONS.md', 'Makefile', 'CONTRIBUTING.md']) {
    await cp(path.join(source, name), path.join(root, name), { recursive: true });
  }
  const initialized = spawnSync('git', ['init', '--quiet', root], { encoding: 'utf8', shell: false });
  assert.equal(initialized.status, 0, initialized.stderr);
  const gitConfig = await read(root, '.git/config');
  await put(root, 'templates/custom.txt', 'custom template');
  await put(root, 'guard-examples/custom.txt', 'custom example');
  await put(root, 'scripts/custom.mjs', 'export const value = 1;\n');
  await put(root, 'checks/custom.mjs', 'export const check = true;\n');
  await put(root, 'checks/notes.txt', 'keep check notes');
  const result = await detachTemplate(root, { projectName: 'Detached', language: 'generic' });
  assert.ok(result.removed.includes('scripts/repo-kit.mjs'));
  assert.ok(result.removed.includes('scripts/repo-kit.test.mjs'));
  for (const name of authoring) {
    assert.ok(result.removed.includes(name), name);
    await assert.rejects(lstat(path.join(root, name)), { code: 'ENOENT' });
  }
  assert.deepEqual(await json(root, 'repo-kit.json'), {
    projectName: 'Detached', language: 'generic', nodeVersion: '>=22', maxLines: 600, ratchet: false,
  });
  for (const name of ['AGENTS.md', 'README.md', 'LESSONS.md', 'Makefile', '.github/workflows/ci.yml']) {
    assert.ok(result.written.includes(name), name);
  }
  await assert.rejects(lstat(path.join(root, '.github/workflows/repo-kit-guardrails.yml')), { code: 'ENOENT' });
  assert.equal(await read(root, 'templates/custom.txt'), 'custom template');
  assert.equal(await read(root, 'guard-examples/custom.txt'), 'custom example');
  assert.equal(await read(root, '.git/config'), gitConfig);
  assert.equal(await read(root, 'scripts/checks/custom.mjs'), 'export const check = true;\n');
  assert.equal(await read(root, 'checks/notes.txt'), 'keep check notes');
  await assert.rejects(lstat(path.join(root, 'checks/custom.mjs')), { code: 'ENOENT' });
  assert.match(await read(root, 'scripts/custom.mjs'), /value = 1/);
  const validation = check(root);
  assert.equal(validation.status, 0, validation.stderr);
  assert.match(validation.stdout, /docs: passed/);
  assert.equal(validation.stderr, '');
  const { checkAll } = await import(pathToFileURL(path.join(root, 'scripts/checks/check-all.mjs')).href);
  const report = checkAll(root);
  assert.deepEqual(report.results.docs.errors, []);
  const checked = run(['--test', 'scripts/checks/check-all.mjs'], root);
  assert.equal(checked.status, 0, checked.stderr);
  await assert.rejects(lstat(path.join(root, 'templates/base')), { code: 'ENOENT' });
  await assert.rejects(detachTemplate(root), /requires the kit templates/);
});

test('CLI copied with templates can detach itself', async t => {
  const root = await temporary(t);
  await cp(path.join(source, 'templates'), path.join(root, 'templates'), { recursive: true });
  await put(root, 'templates/custom.txt', 'preserve custom authoring files');
  await put(root, 'scripts/repo-kit.mjs', await readFile(cli));
  const result = run(['scripts/repo-kit.mjs', 'detach', '.', '--name', 'Standalone'], root);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(check(root).status, 0);
  assert.equal(await read(root, 'templates/custom.txt'), 'preserve custom authoring files');
  await assert.rejects(lstat(path.join(root, 'scripts/repo-kit.mjs')), { code: 'ENOENT' });
});

test('detach preserves the source check implementation and its failures', async t => {
  const root = await temporary(t);
  await cp(path.join(source, 'templates'), path.join(root, 'templates'), { recursive: true });
  const scanner = "throw new Error('vendored failure');\n";
  await put(root, 'checks/check-all.mjs', scanner);
  await detachTemplate(root);
  assert.equal(await read(root, 'scripts/checks/check-all.mjs'), scanner);
  assert.match(check(root).stderr, /vendored failure/);
  await assert.rejects(lstat(path.join(root, 'checks')), { code: 'ENOENT' });
});

test('special object-property filenames remain subject to the line limit', async t => {
  const root = await temporary(t);
  await put(root, '__proto__', lines(700));
  await adoptRepo(root, { withRatchet: true });
  assert.equal((await json(root, '.repo-kit-baseline.json')).__proto__, 700);
  assert.equal(check(root).status, 0);
  await put(root, 'constructor', lines(601));
  assert.match(check(root).stderr, /constructor: 601 lines exceeds 600/);
});

test('CLI reports errors, accepts options, and provides help', async t => {
  const base = await temporary(t);
  const root = path.join(base, 'cli-project');
  assert.equal(run([cli, '--help'], base).status, 0);
  for (const args of [['unknown'], ['init'], ['init', root, '--lang'], ['adopt', root, '--unknown'], ['adopt', root, 'extra']]) {
    assert.notEqual(run([cli, ...args], base).status, 0);
  }
  const result = run([cli, 'init', root, '--lang', 'ts', '--name', 'CLI Project'], base);
  assert.equal(result.status, 0, result.stderr);
  assert.equal((await json(root, 'repo-kit.json')).language, 'ts');
  assert.equal(check(root).status, 0);
});

test('authoring files stay within the allowed layout, language, and line budget', async () => {
  const files = [
    'scripts/repo-kit.mjs', 'scripts/repo-kit.test.mjs',
    ...(await inventory(path.join(source, 'templates'))).map(name => `templates/${name}`),
    ...(await inventory(path.join(source, 'guard-examples'))).map(name => `guard-examples/${name}`),
  ];
  for (const name of files) {
    assert.ok(name === 'scripts/repo-kit.mjs' || name === 'scripts/repo-kit.test.mjs' ||
      name.startsWith('templates/') || name.startsWith('guard-examples/'), name);
    const text = await read(source, name);
    assert.doesNotMatch(text, /[\u2e80-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/u, name);
    const count = text.split('\n').length - Number(text.endsWith('\n'));
    assert.ok(count <= 600, `${name}: ${count}`);
    assert.equal(text.charCodeAt(0) === 0xfeff, false, name);
  }
  const agents = await read(source, 'templates/base/AGENTS.md');
  assert.ok(agents.split('\n').length >= 70 && agents.split('\n').length <= 90);
});
