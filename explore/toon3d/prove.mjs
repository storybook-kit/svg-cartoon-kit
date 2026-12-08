#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Write the determinism record for the toon 3D renders: each picture rendered twice, each time by a fresh process,
// and the two files' SHA-256 compared. Tool versions come from the harness's meta.json beside the first file.
//
//   node prove.mjs <out.md> <label>=<first.png>,<second.png> [...] [--note "text"]
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';

const [out, ...rest] = process.argv.slice(2);
if (!out || !rest.length) { console.error('usage: prove.mjs <out.md> <label>=<first.png>,<second.png> ...'); process.exit(2); }
const notes = [], rows = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i] === '--note') { notes.push(rest[++i]); continue; }
  const [label, files] = rest[i].split('='), [a, b] = files.split(',');
  const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  const meta = JSON.parse(fs.readFileSync(a + '.meta.json', 'utf8'));
  rows.push({ label, a, b, sa: sha(a), sb: sha(b), bytes: fs.statSync(a).size, meta });
}
const m = rows[0].meta, same = rows.every(r => r.sa === r.sb);
const lines = [
  '# Toon 3D renders: determinism', '',
  'Each picture was rendered twice, each time by a fresh `node tools/webgl_render.mjs` process (a fresh browser), and the two PNG files compared by SHA-256.', '',
  `Result: ${same ? 'every pair is byte-identical.' : 'AT LEAST ONE PAIR DIFFERS.'}`, '',
  '| Picture | Size | Bytes | SHA-256, first render | SHA-256, second render | Same |', '|---|---|---|---|---|---|',
  ...rows.map(r => `| ${r.label} | ${r.meta.size.join(' x ')} | ${r.bytes} | \`${r.sa}\` | \`${r.sb}\` | ${r.sa === r.sb ? 'yes' : 'NO'} |`), '',
  '## Tools (from the harness\'s meta.json)', '',
  '| Tool | Version |', '|---|---|',
  `| Browser | ${m.browser} |`, `| WebGL | ${m.gl ? m.gl.version : '?'} |`, `| GL renderer | ${m.gl ? m.gl.renderer : '?'} |`,
  `| three.js | ${m.three} (revision ${m.three_revision}) |`, `| playwright-core | ${m['playwright-core']} |`, `| Node.js | ${m.node} |`, '',
  '## Parameters', '',
  ...rows.map(r => `- ${r.label}: \`${JSON.stringify(r.meta.params)}\`, ${r.meta.frames ?? '?'} frames, look ${r.meta.look ?? '?'}${r.meta.toon ? `, ${r.meta.toon.toon_materials} toon materials, ${r.meta.toon.outlines} outline hulls` : ''}`), '',
  ...notes.flatMap(n => [n, '']),
];
fs.writeFileSync(out, lines.join('\n'));
console.log(`${path.basename(out)}: ${same ? 'identical' : 'DIFFERENT'}`);
process.exit(same ? 0 : 1);
