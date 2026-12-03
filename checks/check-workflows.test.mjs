import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkWorkflows } from './check-workflows.mjs';

const sha = '0123456789abcdef0123456789abcdef01234567';
function fixture(t, text, config) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workflows-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, '.github/workflows'), { recursive: true });
  if (text !== undefined) fs.writeFileSync(path.join(root, '.github/workflows/ci.yml'), text);
  if (config) fs.writeFileSync(path.join(root, 'repo-kit.json'), JSON.stringify(config));
  return root;
}

test('allows SHA-pinned actions, reusable workflows and local actions', t => {
  const root = fixture(t, `on: push\njobs:\n  build:\n    uses: owner/repo/.github/workflows/build.yml@${sha}\n  test:\n    steps:\n      - uses: actions/checkout@${sha.toUpperCase()} # pinned\n      - uses: './local/action'`);
  assert.equal(checkWorkflows(root).ok, true);
});

for (const use of ['actions/checkout@v4', 'owner/repo@main', `owner/repo@${sha.slice(1)}`, `owner/repo@${sha}0`, `owner/repo@${'z'.repeat(40)}`, '${{ inputs.action }}', 'docker://alpine:latest']) {
  test(`rejects unpinned external use ${use}`, t => {
    assert.equal(checkWorkflows(fixture(t, `jobs:\n  build:\n    steps:\n      - uses: ${use}`)).errors.length, 1);
  });
}

test('checks actions and cancellation in inline maps', t => {
  const root = fixture(t, 'on: push\nconcurrency: {group: ci, cancel-in-progress: true}\njobs:\n  build:\n    steps: [{uses: actions/checkout@v4}]');
  assert.equal(checkWorkflows(root).errors.length, 2);
});

test('ignores comments and uses-like text inside run scripts', t => {
  const root = fixture(t, '# - uses: owner/repo@main\njobs:\n  test:\n    steps:\n      - run: |\n          uses: owner/repo@main\n          cancel-in-progress: true\n      - run: echo done');
  assert.equal(checkWorkflows(root).ok, true);
});

for (const trigger of ['on: push', 'on: [push, pull_request]', 'on: {push: {branches: [main]}}', 'on:\n  push:', 'on:\n  push:\n    branches: [main]', 'on:\n  push:\n    branches:\n      - main', '"on":\n  push:\n    branches: ["*"]']) {
  test(`rejects unconditional cancellation for ${JSON.stringify(trigger)}`, t => {
    assert.equal(checkWorkflows(fixture(t, `${trigger}\nconcurrency:\n  group: ci\n  cancel-in-progress: true`)).ok, false);
  });
}

for (const trigger of ['on: pull_request', 'on:\n  push:\n    branches: [develop]', 'on:\n  push:\n    tags: ["v*"]', 'on:\n  push:\n    branches-ignore: [main]', 'on:\n  push:\n    branches: ["*", "!main"]']) {
  test(`permits cancellation for ${JSON.stringify(trigger)}`, t => {
    assert.equal(checkWorkflows(fixture(t, `${trigger}\nconcurrency:\n  cancel-in-progress: true`)).ok, true);
  });
}

test('does not confuse path filters with branch filters', t => {
  const root = fixture(t, 'on:\n  push:\n    branches:\n      - develop\n    paths:\n      - main\nconcurrency:\n  cancel-in-progress: true');
  assert.equal(checkWorkflows(root).ok, true);
});

test('permits conditional cancellation on main', t => {
  assert.equal(checkWorkflows(fixture(t, "on: push\nconcurrency:\n  cancel-in-progress: ${{ github.event_name == 'pull_request' }}")).ok, true);
});

test('requires an actual ci-gate job when configured', t => {
  const root = fixture(t, 'on: push\njobs:\n  build:\n    name: ci-gate', { workflows: { requireCiGate: true } });
  assert.equal(checkWorkflows(root).ok, false);
  fs.appendFileSync(path.join(root, '.github/workflows/ci.yml'), '\n  ci-gate:\n    runs-on: ubuntu-latest');
  assert.equal(checkWorkflows(root).ok, true);
  assert.equal(checkWorkflows(root, { requireCiGate: false }).ok, true);
});

test('handles no workflows and scans both YAML extensions', t => {
  const root = fixture(t);
  assert.equal(checkWorkflows(root).checked, 0);
  assert.equal(checkWorkflows(root, { requireCiGate: true }).ok, false);
  fs.writeFileSync(path.join(root, '.github/workflows/other.yaml'), `jobs:\n  ci-gate:\n    uses: owner/repo/workflow.yml@${sha}`);
  fs.writeFileSync(path.join(root, '.github/workflows/ignored.txt'), 'uses: owner/repo@main');
  assert.equal(checkWorkflows(root, { requireCiGate: true }).checked, 1);
  assert.equal(checkWorkflows(root, { requireCiGate: true }).ok, true);
});
