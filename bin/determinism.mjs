#!/usr/bin/env node
// Prove a render is deterministic: render each scene twice, each time in a
// fresh Node process into its own empty folder, and compare the sha256 of the
// SVG and the PNG.
//
//   node bin/determinism.mjs <scene.mjs|scene.js>[::key=value,key=value] ... [--report DIR] [--width PX]
//
// Writes determinism.json and determinism.md to the report folder (default
// out/determinism in the working directory) and exits 1 if any pair differs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, toolVersions } from '../src/render.mjs';

const argv = process.argv.slice(2);
const ri = argv.indexOf('--report');
const reportDir = path.resolve(ri >= 0 ? argv[ri + 1] : path.join('out', 'determinism'));
const wi = argv.indexOf('--width');
const widthArgs = wi >= 0 ? ['--width', argv[wi + 1]] : [];
const jobs = argv.filter((a, i) => !a.startsWith('--') && !(ri >= 0 && i === ri + 1) && !(wi >= 0 && i === wi + 1));
if (!jobs.length) { console.error('usage: determinism.mjs <scene.mjs|scene.js>[::k=v,k=v] ... [--report DIR]'); process.exit(2); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cartoon-det-'));
const rows = [];
let failed = 0;
for (const job of jobs) {
  const [scene, setStr] = job.split('::');
  const sets = setStr ? setStr.split(',').flatMap((kv) => ['--set', kv]) : [];
  const name = path.basename(scene, path.extname(scene)) + (setStr ? '_' + setStr.replace(/[^a-z0-9]+/gi, '-') : '');
  const runs = [1, 2].map((n) => {
    const dir = path.join(tmp, `${name}_run${n}`);
    fs.mkdirSync(dir, { recursive: true });
    const r = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'render.mjs'), path.resolve(scene), '--out', dir, '--name', name, '--quiet', ...widthArgs, ...sets], { cwd: ROOT, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`render failed for ${job} (run ${n}):\n${r.stderr}`);
    return JSON.parse(fs.readFileSync(path.join(dir, name + '.json'), 'utf8'));
  });
  const same = runs[0].png_sha256 === runs[1].png_sha256 && runs[0].svg_sha256 === runs[1].svg_sha256;
  if (!same) failed += 1;
  rows.push({ job, size: `${runs[0].width}x${runs[0].height}`, svg: [runs[0].svg_sha256, runs[1].svg_sha256], png: [runs[0].png_sha256, runs[1].png_sha256], identical: same });
  console.log(`${same ? 'SAME' : 'DIFF'}  ${runs[0].png_sha256}  ${job}`);
}
fs.rmSync(tmp, { recursive: true, force: true });

fs.mkdirSync(reportDir, { recursive: true });
const versions = toolVersions();
fs.writeFileSync(path.join(reportDir, 'determinism.json'), JSON.stringify({ versions, runs_per_scene: 2, fresh_process_each: true, results: rows }, null, 2) + '\n');
const md = [
  '# Determinism check',
  '',
  'Each scene was rendered twice, each run in a fresh Node process writing to its own empty folder. Identical means both the SVG and the PNG have the same sha256.',
  '',
  '| Scene | Size | PNG sha256 (run 1) | PNG sha256 (run 2) | Identical |',
  '|---|---|---|---|---|',
  ...rows.map((r) => `| \`${r.job}\` | ${r.size} | \`${r.png[0].slice(0, 16)}…\` | \`${r.png[1].slice(0, 16)}…\` | ${r.identical ? 'yes' : '**no**'} |`),
  '',
  'Tool versions:',
  '',
  ...Object.entries(versions).map(([k, v]) => `- ${k}: ${v}`),
  '',
].join('\n');
fs.writeFileSync(path.join(reportDir, 'determinism.md'), md);
console.log(`${rows.length - failed}/${rows.length} identical; report ${path.join(reportDir, 'determinism.md')}`);
process.exit(failed ? 1 : 0);
