import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkAll } from './check-all.mjs';
import { checkSetup } from '../scripts/setup.mjs';
import { applyBranchProtection } from '../scripts/apply-branch-protection.mjs';

function fixture(t, files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'all-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), text);
  }
  return root;
}

test('runs docs and workflows without requiring configuration or Git', t => {
  const result = checkAll(fixture(t));
  assert.equal(result.ok, true);
  assert.deepEqual(Object.keys(result.results), ['docs', 'workflows']);
});

test('aggregates independent failures', t => {
  const root = fixture(t, { 'README.md': '[bad](missing)', '.github/workflows/ci.yml': 'jobs:\n  test:\n    uses: owner/repo@main' });
  const result = checkAll(root);
  assert.equal(result.ok, false);
  assert.equal(result.errors.length, 2);
  assert.match(result.errors[0], /^docs:/);
  assert.match(result.errors[1], /^workflows:/);
});

test('enables line checks from configuration or a baseline', t => {
  for (const config of [JSON.stringify({ lineRatchet: { enabled: true } }), '{}']) {
    const root = fixture(t, { 'repo-kit.json': config, '.line-baseline.json': '{}', 'large.js': 'x\n'.repeat(601) });
    execFileSync('git', ['init', '--quiet', root]);
    assert.equal(checkAll(root).results.lineRatchet.ok, false);
  }
});

test('supports root-level ratchet and maxLines configuration', t => {
  const root = fixture(t, { 'repo-kit.json': JSON.stringify({ ratchet: true, maxLines: 2 }), 'large.js': 'a\nb\nc\n' });
  execFileSync('git', ['init', '--quiet', root]);
  assert.equal(checkAll(root).results.lineRatchet.ok, false);
  fs.writeFileSync(path.join(root, '.repo-kit-baseline.json'), JSON.stringify({ 'large.js': 3 }));
  assert.equal(checkAll(root).results.lineRatchet.ok, true);
});

test('supports a configured baseline and collects checker exceptions', t => {
  const root = fixture(t, { 'repo-kit.json': JSON.stringify({ docs: { dirs: 4 }, workflows: { requireCiGate: true }, lineRatchet: { baseline: 'baseline.json' } }), 'baseline.json': 'broken' });
  const result = checkAll(root);
  assert.equal(result.errors.length, 3);
  assert.equal(result.ok, false);
});

test('explicit working-tree option enables line checks', t => {
  const root = fixture(t);
  execFileSync('git', ['init', '--quiet', root]);
  assert.equal(checkAll(root, { lineRatchet: { workingTree: true } }).results.lineRatchet.ok, true);
});

test('aggregate CLI returns meaningful status and configuration errors', t => {
  const script = fileURLToPath(new URL('./check-all.mjs', import.meta.url));
  const root = fixture(t);
  assert.equal(spawnSync(process.execPath, [script], { cwd: root }).status, 0);
  fs.writeFileSync(path.join(root, 'repo-kit.json'), '{');
  assert.equal(spawnSync(process.execPath, [script], { cwd: root }).status, 1);
});

test('setup accepts Node 22 and later and verifies Git', () => {
  const run = (command, args) => {
    assert.equal(command, 'git');
    assert.deepEqual(args, ['--version']);
    return 'git version 2.50.0\n';
  };
  assert.equal(checkSetup({ nodeVersion: '22.0.0', run }).gitVersion, 'git version 2.50.0');
  assert.equal(checkSetup({ nodeVersion: '26.0.0', run }).nodeVersion, '26.0.0');
  assert.throws(() => checkSetup({ nodeVersion: '20.0.0', run }), />=22/);
  assert.throws(() => checkSetup({ nodeVersion: 'invalid', run }), />=22/);
  assert.throws(() => checkSetup({ run: () => '' }), /Git/);
  assert.throws(() => checkSetup({ run: () => { throw new Error('missing git'); } }), /missing git/);
});

test('branch protection dry run shows the exact API request without executing it', t => {
  const payload = { required_status_checks: { strict: true, contexts: ['ci-gate'] }, enforce_admins: true, required_pull_request_reviews: null, restrictions: null };
  const root = fixture(t, { '.github/branch-protection.json': JSON.stringify(payload) });
  const result = applyBranchProtection(root, { dryRun: true, repo: 'owner/project', branch: 'release/next', run: () => assert.fail('dry run executed a command') });
  assert.deepEqual(result.body, payload);
  assert.equal(result.endpoint, 'repos/owner/project/branches/release%2Fnext/protection');
  assert.deepEqual(result.command, ['gh', 'api', '--method', 'PUT', result.endpoint, '--input', '-']);
});

test('branch protection detects repository and submits the unchanged JSON body', t => {
  const body = '{"enforce_admins": true}\n';
  const root = fixture(t, { '.github/branch-protection.json': body });
  const calls = [];
  const run = (command, args, options) => {
    calls.push({ command, args, options });
    return args[0] === 'repo' ? 'owner/project\n' : '{}';
  };
  applyBranchProtection(root, { run });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].command, 'gh');
  assert.equal(calls[1].options.input, body);
  assert.equal(calls[1].options.cwd, root);
});

test('branch protection exposes missing files, invalid JSON and command failures', t => {
  const root = fixture(t);
  assert.throws(() => applyBranchProtection(root), /ENOENT/);
  fs.mkdirSync(path.join(root, '.github'));
  fs.writeFileSync(path.join(root, '.github/branch-protection.json'), '[]');
  assert.throws(() => applyBranchProtection(root), /JSON object/);
  fs.writeFileSync(path.join(root, '.github/branch-protection.json'), '{}');
  assert.throws(() => applyBranchProtection(root, { repo: '--bad' }), /owner\/name/);
  assert.throws(() => applyBranchProtection(root, { repo: 'owner/repo', run: () => { throw new Error('denied'); } }), /denied/);
});

test('branch protection CLI supports offline dry runs and rejects unknown arguments', t => {
  const root = fixture(t, { '.github/branch-protection.json': '{}' });
  const script = fileURLToPath(new URL('../scripts/apply-branch-protection.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [script, '--dry-run', '--repo', 'owner/project'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0);
  assert.equal(JSON.parse(result.stdout).dryRun, true);
  assert.equal(spawnSync(process.execPath, [script, '--unknown'], { cwd: root }).status, 1);
  assert.equal(spawnSync(process.execPath, [script, '--branch'], { cwd: root }).status, 1);
});

test('setup CLI checks installed prerequisites', () => {
  const script = fileURLToPath(new URL('../scripts/setup.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Ready: Node.js/);
});
