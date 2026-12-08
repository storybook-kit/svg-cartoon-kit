#!/usr/bin/env node
// The PUDDLE cast's style sheet in one style: a row per character (the poses and expressions the
// book asks of them), the cast to scale, and the palette, labelled with bin/sheet.mjs.
//   node scripts/stylesheet.mjs --style bouncy --dir out/stylesheet --out out/stylesheet/puddle_cast_style_sheet.png
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PICKS } from '../scenes/stylesheet/strip.mjs';
import { GROUPS } from '../scenes/stylesheet/swatches.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const style = opt('--style', 'bouncy');
const dir = path.resolve(opt('--dir', path.join(ROOT, 'out', 'stylesheet')));
const out = path.resolve(opt('--out', path.join(dir, `puddle_cast_style_sheet_${style}.png`)));
const node = (args) => { const r = spawnSync(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' }); if (r.status) process.exit(r.status); return r.stdout.trim().split('\n')[0].split(/\s+/)[0]; };
const render = (scene, name, set = [], extra = []) => node([path.join(ROOT, 'bin', 'render.mjs'), path.join(ROOT, scene), '--out', dir, '--name', name, '--quiet', ...set.flatMap((s) => ['--set', s]), ...extra]);

const LOOKS = {
  juniper: ['Juniper the duckling', 'Buttercup yellow, cream chest, flat orange bill. Mark: a question-mark tuft hooking forward.'],
  bertram: ['Bertram the pig', 'Pink with a darker snout and muddy knees. Marks: a mud heart on each flank; his right ear flops.'],
  fennel: ['Fennel the frog', 'Lime green with darker spots, golden eyes on top of his head. Mark: a duckweed cap.'],
  sprig: ['Sprig the sparrow', 'Grey crown, chestnut back with a white wing bar, black bib. Mark: one scruffy feather on the right wing.'],
  clementine: ['Clementine the snail', 'Creamy-grey body, apricot and cream spiral shell. Mark: a white daisy on her shell. Her leaf: a fallen apple leaf.'],
};
const hashes = {};
const rows = [];
for (const who of Object.keys(PICKS)) {
  hashes[who] = render('scenes/stylesheet/strip.mjs', `strip_${who}`, [`style=${style}`, `who=${who}`]);
  rows.push({ label: LOOKS[who][0], note: LOOKS[who][1], cells: [{ img: `strip_${who}.png`, caption: PICKS[who].shows.join(' · ') }] });
}
hashes.lineup = render('scenes/test/cast_lineup.mjs', 'lineup', [`style=${style}`], ['--crop', '0,440,3000,1060']);
rows.push({ label: 'To scale', note: 'Bertram is the biggest; Juniper is as tall as his snout is long; Fennel sits at half her height; Sprig is about her size; Clementine fits on a leaf.', cells: [{ img: 'lineup_crop1.png', caption: 'Clementine, Fennel, Sprig, Juniper, Bertram' }] });
hashes.swatches = render('scenes/stylesheet/swatches.mjs', 'swatches');
rows.push({ label: 'Palette', note: 'Colours from CAST.md, then the book palette and the ink line.', cells: [{ img: 'swatches.png', caption: GROUPS.map(([g, cs]) => `${g}: ${cs.join(' ')}`).join(' · ') }] });

const spec = {
  title: 'The Best Puddle in the Whole Farmyard: the cast',
  subtitle: `Style sheet for the cartoon edition, style "${style}". Every figure is drawn by code from parameterised rigs (pose, expression, facing) and rendered by pinned resvg; no image model. The pictures carry no lettering.`,
  width: 3600, labelWidth: 560, rows,
  footer: [`Cells, PNG sha256 (first 12): ${Object.entries(hashes).map(([k, v]) => `${k} ${v.slice(0, 12)}`).join(', ')}.`],
};
const specPath = out.replace(/\.png$/, '.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(specPath, JSON.stringify(spec, null, 2) + '\n');
const r = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'sheet.mjs'), specPath, '--out', out], { stdio: 'inherit' });
process.exit(r.status ?? 1);
