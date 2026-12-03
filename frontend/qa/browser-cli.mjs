// Use the installed CLI through npx; pass arguments without another shell.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';
const args = process.argv.slice(2);
const reportIndex = args.indexOf('--report');
const report = reportIndex >= 0 ? args.splice(reportIndex, 2)[1] : null;
if (args[0] === 'run-file') { args[0] = 'run-code'; args.splice(1, 0, '--filename'); }
const cli = join(dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js');
const browserSession = process.env.SCAMRELAY_BROWSER_SESSION || 'scamrelay-app';
const result = spawnSync(process.execPath, [cli, '--yes', '--package', '@playwright/cli', 'playwright-cli', '-s=' + browserSession, ...args], { encoding: 'utf8', shell: false, maxBuffer: 16 * 1024 * 1024 });
const output = result.stdout || '';
let reportMissing = false;
if (report) {
  const match = output.match(/### Result\r?\n([\s\S]*?)\r?\n### /);
  if (match) {
    const data = JSON.parse(match[1]);
    mkdirSync(dirname(report), { recursive: true });
    writeFileSync(report, JSON.stringify(data, null, 2) + '\n');
    process.stdout.write(JSON.stringify({ report, result: data.result, checks: data.checks, layouts: data.layouts?.length, contrastFailures: data.contrastFailures, decisions: data.decisions }) + '\n');
  } else { reportMissing = true; process.stdout.write(output.slice(-4500)); }
} else process.stdout.write(output);
process.stderr.write(result.stderr || '');
process.exit(reportMissing || output.includes('### Error') ? 1 : (result.status ?? 1));
