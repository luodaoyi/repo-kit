import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkDocs } from './check-docs.mjs';

function fixture(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
}

test('scans all named root documents and default directories', t => {
  const files = Object.fromEntries(['AGENTS.md', 'CLAUDE.md', 'README.md', 'README.zh-CN.md', 'CONTRIBUTING.md', 'LESSONS.md', 'docs/a.md', 'skills/a.md'].map(file => [file, '[bad](missing.md)']));
  const result = checkDocs(fixture(t, files));
  assert.equal(result.checked, 8);
  assert.equal(result.errors.length, 8);
  assert.equal(result.ok, false);
});

test('checks relative, root-relative, encoded, image and reference links', t => {
  const root = fixture(t, {
    'README.md': '[relative](docs/page.md#title) [root](/docs/page.md) ![image](docs/a%20b.png)\n[full][p] [p][] [p]\n[p]: docs/page.md "Title"',
    'docs/page.md': '[up](../README.md) [query](page.md?q=x) [angle](<a b.png>)',
    'docs/a b.png': '',
  });
  assert.deepEqual(checkDocs(root).errors, []);
});

test('reports missing and undefined references, including collapsed references', t => {
  const root = fixture(t, { 'README.md': '[a][absent] [collapsed][]\n[missing]: gone.md\n[missing]' });
  const result = checkDocs(root);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(error => error.includes('gone.md')));
  assert.ok(result.errors.some(error => error.includes('Undefined reference: absent')));
  assert.ok(result.errors.some(error => error.includes('Undefined reference: collapsed')));
});

test('ignores code fences, inline code, remote URLs and fragment-only links', t => {
  const root = fixture(t, { 'README.md': [
    '````md', '[bad](missing)', '```', '[bad](missing)', '````',
    '~~~', '[bad](missing)', '~~~', '`[bad](missing)`', '``[bad](missing)``',
    '[web](https://example.com/a) [mail](mailto:a@example.com) [fragment](#title) [cdn](//example.com)',
  ].join('\n') });
  assert.equal(checkDocs(root).ok, true);
});

test('handles balanced parentheses and optional link titles', t => {
  const root = fixture(t, { 'README.md': '[a](docs/a(b).md "Title")', 'docs/a(b).md': '' });
  assert.equal(checkDocs(root).ok, true);
});

test('normalizes reference labels and supports angle-bracket destinations', t => {
  const root = fixture(t, { 'README.md': '[a][Some Label]\n[ some   LABEL ]: <docs/a b.md>', 'docs/a b.md': '' });
  assert.equal(checkDocs(root).ok, true);
});

test('reports malformed encoding and links that escape the root', t => {
  const result = checkDocs(fixture(t, { 'README.md': '[bad](%xx) [escape](../outside.md)' }));
  assert.equal(result.errors.length, 2);
  assert.match(result.errors[0], /Invalid URL encoding/);
  assert.match(result.errors[1], /escapes root/);
});

test('reads configured directories and permits explicit overrides', t => {
  const root = fixture(t, { 'repo-kit.json': JSON.stringify({ docs: { dirs: ['guide'] } }), 'docs/bad.md': '[bad](missing)', 'guide/good.md': '' });
  assert.equal(checkDocs(root).checked, 1);
  assert.equal(checkDocs(root, { dirs: ['docs'] }).ok, false);
  assert.throws(() => checkDocs(root, { dirs: ['../outside'] }), /escapes root/);
  assert.throws(() => checkDocs(root, { dirs: 'docs' }), /array/);
});

test('checks subsystem code paths and all three line-anchor forms', t => {
  const root = fixture(t, {
    'src/real.go': '',
    'docs/subsystems/core.md': '`src/real.go` `src/missing.go`\n[a](../../src/real.go#L12) `src/real.go:42` :L12',
  });
  const result = checkDocs(root);
  assert.ok(result.errors.some(error => error.includes('Line-number anchors')));
  assert.ok(result.errors.some(error => error.includes('Missing code path: src/missing.go')));
  assert.equal(result.errors.length, 2);
});

for (const anchor of [':L12', '#L12', '.go:42']) {
  test(`rejects subsystem anchor ${anchor}`, t => {
    assert.equal(checkDocs(fixture(t, { 'docs/subsystems/core.md': anchor })).ok, false);
  });
}

test('exempts subsystem index and template and ignores excluded top-level paths', t => {
  const root = fixture(t, {
    'docs/subsystems/README.md': '`src/missing.go:42`',
    'docs/subsystems/_template.md': '#L12',
    'docs/subsystems/core.md': '`node_modules/missing.js` `unknown/missing.js`\n```\n#L12\n```',
    'node_modules/.keep': '',
    'src/real.go': '',
  });
  assert.equal(checkDocs(root).ok, true);
});

test('CLI reports failures through its exit status', t => {
  const root = fixture(t, { 'README.md': '[bad](missing)' });
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('./check-docs.mjs', import.meta.url))], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Missing link target/);
});
