import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function checkSetup({ nodeVersion = process.versions.node, run = execFileSync } = {}) {
  const major = Number(nodeVersion.split('.')[0]);
  if (!Number.isInteger(major) || major < 22) throw new Error(`Node.js >=22 is required; found ${nodeVersion}`);
  const gitVersion = run('git', ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  if (!/^git version\s+\S+/.test(gitVersion)) throw new Error('Could not verify Git installation');
  return { nodeVersion, gitVersion };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = checkSetup();
    console.log(`Ready: Node.js ${result.nodeVersion}; ${result.gitVersion}`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
