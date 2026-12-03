import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function applyBranchProtection(root, { dryRun = false, repo, branch = 'main', run = execFileSync } = {}) {
  const configPath = path.join(root, '.github', 'branch-protection.json');
  const body = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(body);
  if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error('Branch protection must be a JSON object');
  if (!branch || typeof branch !== 'string') throw new Error('Branch must be a nonempty string');
  const repository = repo ?? run('gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'], {
    cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error('Repository must be owner/name');
  const endpoint = `repos/${repository}/branches/${encodeURIComponent(branch)}/protection`;
  const args = ['api', '--method', 'PUT', endpoint, '--input', '-'];
  if (!dryRun) run('gh', args, { cwd: root, input: body, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  return { dryRun, command: ['gh', ...args], body: parsed, endpoint };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = {};
    const args = process.argv.slice(2);
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--dry-run') options.dryRun = true;
      else if (args[i] === '--repo' || args[i] === '--branch') {
        const key = args[i].slice(2);
        if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`Missing value for ${args[i]}`);
        options[key] = args[++i];
      } else throw new Error(`Unknown option: ${args[i]}`);
    }
    const result = applyBranchProtection(process.cwd(), options);
    console.log(result.dryRun ? JSON.stringify(result, null, 2) : `Applied branch protection: ${result.endpoint}`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
