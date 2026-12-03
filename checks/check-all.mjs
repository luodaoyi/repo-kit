import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDocs } from './check-docs.mjs';
import { checkWorkflows } from './check-workflows.mjs';
import { checkLineRatchet, parseArgs } from './check-line-ratchet.mjs';

export function checkAll(root, opts = {}) {
  root = path.resolve(root);
  const configPath = path.join(root, 'repo-kit.json');
  const config = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};
  const results = {};
  for (const [name, check] of [['docs', checkDocs], ['workflows', checkWorkflows]]) {
    try { results[name] = check(root, { ...config[name], ...opts[name] }); }
    catch (error) { results[name] = { ok: false, errors: [error.message], checked: 0 }; }
  }
  const defaultBaseline = config.ratchet || fs.existsSync(path.join(root, '.repo-kit-baseline.json')) ? '.repo-kit-baseline.json' : '.line-baseline.json';
  const lineOptions = { enabled: config.ratchet === true, limit: config.maxLines ?? 600, baseline: defaultBaseline, ...config.lineRatchet, ...opts.lineRatchet };
  const baseline = path.resolve(root, lineOptions.baseline);
  if (lineOptions.enabled || fs.existsSync(baseline) || lineOptions.initBaseline || lineOptions.base || lineOptions.workingTree) {
    try { results.lineRatchet = checkLineRatchet(root, lineOptions); }
    catch (error) { results.lineRatchet = { ok: false, errors: [error.message], checked: 0 }; }
  }
  const errors = Object.entries(results).flatMap(([name, result]) => result.errors.map(error => `${name}: ${error}`));
  return { ok: errors.length === 0, errors, results };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = checkAll(process.cwd(), { lineRatchet: parseArgs(process.argv.slice(2)) });
    for (const error of result.errors) console.error(error);
    for (const [name, check] of Object.entries(result.results)) console.log(`${name}: ${check.ok ? 'passed' : 'failed'} (${check.checked} files)`);
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
