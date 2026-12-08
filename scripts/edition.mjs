#!/usr/bin/env node
// Render pages of the PUDDLE cartoon edition.
//
//   node scripts/edition.mjs draft  [PAGE ...]   1600 px drafts into out/edition/drafts, each with <PAGE>_quiet.png
//   node scripts/edition.mjs master [PAGE ...]   3200 x 1600 kept masters (<PAGE>_vN.png) into out/edition/masters
//
// PAGE is a page id (PUDDLE-01, PUDDLE-cover) or omitted for every page. A master is refused
// (status 3) when its layout record has a breach or its words area is busy under the quiet mask.
// <PAGE>_quiet.png shows the words area with its busy cells in red, the margin, the fold strip,
// and every face and key object the page registered. Every render prints its sha256.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PAGES = {
  'PUDDLE-cover': 'cover.mjs', 'PUDDLE-dedication': 'dedication.mjs',
  ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => { const n = String(i + 1).padStart(2, '0'); return [`PUDDLE-${n}`, `p${n}.mjs`]; })),
  'PUDDLE-closing': 'closing.mjs',
};

const [mode, ...ids] = process.argv.slice(2);
if (!['draft', 'master'].includes(mode)) { console.error('usage: edition.mjs draft|master [PAGE ...]'); process.exit(2); }
let status = 0;
for (const id of ids.length ? ids : Object.keys(PAGES)) {
  if (!PAGES[id]) { console.error(`unknown page ${id}`); status = 2; continue; }
  const scene = path.join(ROOT, 'scenes', 'puddle', PAGES[id]);
  const args = mode === 'draft'
    ? [scene, '--out', path.join(ROOT, 'out', 'edition', 'drafts'), '--name', id, '--width', '1600', '--set', 'style=bouncy', '--quiet-map', '--quiet']
    : [scene, '--out', path.join(ROOT, 'out', 'edition', 'masters'), '--name', id, '--width', '3200', '--set', 'style=bouncy', '--keep', '--strict-layout', '--preview', '1600', '--quiet'];
  const r = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'render.mjs'), ...args], { stdio: 'inherit' });
  if (r.status) status = r.status;
}
process.exit(status);
