import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

test('repository guard', () => {
  const checker = existsSync('scripts/checks/check-all.mjs')
    ? 'scripts/checks/check-all.mjs'
    : 'checks/check-all.mjs';
  const result = spawnSync(process.execPath, [checker], {
    encoding: 'utf8',
    shell: false,
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
