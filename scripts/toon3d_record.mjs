// Determinism record for the toon 3D row of the comparison sheet, in bin/determinism.mjs's JSON shape.
// Reads the two fresh-browser renders in <dir>/_runA and <dir>/_runB and the harness's meta.json beside each.
// Usage: node scripts/toon3d_record.mjs <toon3d output dir> --out <record.json> [--source name=commit ...]
// Each --source names a source commit the renders came from, listed after the tool versions.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const argv = process.argv.slice(2);
const dir = path.resolve(argv[0]);
const out = path.resolve(argv[argv.indexOf('--out') + 1]);
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const PICTURES = [['juniper_toon_sheet.png', 'card'], ['puddle_toon.png', 'scene']];
const results = PICTURES.map(([file, role]) => {
  const png = ['_runA', '_runB'].map((run) => sha(path.join(dir, run, file)));
  return { job: `explore/toon3d/juniper_toon.js ${role} (style=toon3d)`, identical: png[0] === png[1], png };
});
const meta = JSON.parse(fs.readFileSync(path.join(dir, '_runA', `${PICTURES[0][0]}.meta.json`), 'utf8'));
const sources = Object.fromEntries(argv.flatMap((a, i) => (a === '--source' ? [argv[i + 1].split('=')] : [])));
const versions = { browser: meta.browser, webgl: meta.gl.renderer, three: meta.three, 'playwright-core': meta['playwright-core'], node: meta.node, ...sources };
fs.writeFileSync(out, JSON.stringify({ label: '3D', results, versions }, null, 2) + '\n');
for (const r of results) console.log(`${r.identical ? 'SAME' : 'DIFF'}  ${r.png[0]}  ${r.job}`);
