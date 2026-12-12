#!/usr/bin/env node
// Build the style comparison sheet's spec from rendered files and a
// determinism report, then lay it out with bin/sheet.mjs.
//
//   node scripts/comparison.mjs --dir <out/compare> --det <determinism.json> --out <sheet.png>
//
// Expects in --dir: card_<style>.png and scene_<style>.png for each style in
// STYLES (missing styles are skipped). The determinism report must come from
// bin/determinism.mjs run over the same scenes.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { renderSvg } from '../src/render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const dir = path.resolve(opt('--dir'));
// --det may repeat: each record from bin/determinism.mjs is merged.
const detFiles = argv.flatMap((a, i) => (a === '--det' ? [argv[i + 1]] : []));
const dets = detFiles.map((f) => JSON.parse(fs.readFileSync(path.resolve(f), 'utf8')));
const det = dets.length ? { results: dets.flatMap((d) => d.results) } : null;
const out = path.resolve(opt('--out'));

const STYLES = [
  ['flat', 'Clean flat vector', 'One ink line weight for the whole cast, flat fills, one secondary tone, scenery in thinner coloured line.'],
  ['bouncy', 'Thick-line bouncy cartoon', 'Variable-width brush ink, heavier away from the light, lively wobble, bold flat colour.'],
  ['cel', 'Cel-shaded', 'Flat colour with one hard, hue-shifted shadow tone from one light; coloured lines.'],
  ['textured', 'Textured picture-book', 'Shapes without black outlines, print grain and dithered shading, paper over the page.'],
];

// Native-pixel detail crops from the 2400 x 1200 card (the curious tortoise's head) and the
// 3000 x 1500 scene (the wading tortoise). The styles share one composition, so one rectangle serves them all.
const CROPS = {
  default: { card: [800, 725, 250, 250], scene: [1880, 920, 440, 440], cardCap: 'The tortoise: walking, curious, pleased', cardCrop: 'Head, native pixels', sceneCrop: 'Wading, native pixels' },
};
const pngSize = (buf) => [buf.readUInt32BE(16), buf.readUInt32BE(20)];
function crop(src, rect, dst) {
  const buf = fs.readFileSync(src); const [w, h] = pngSize(buf); const [x, y, cw, ch] = rect;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}" viewBox="${x} ${y} ${cw} ${ch}"><image width="${w}" height="${h}" href="data:image/png;base64,${buf.toString('base64')}"/></svg>`;
  fs.writeFileSync(dst, renderSvg(svg).png);
  return dst;
}
const short = (h) => h.slice(0, 12);
const detFor = (style) => (det ? det.results.filter((r) => r.job.includes(`style=${style}`) || r.job.includes(`/${style}/`)) : []);
const rows = [];
for (const [key, label, note] of STYLES) {
  const card = path.join(dir, `card_${key}.png`), scene = path.join(dir, `scene_${key}.png`);
  if (!fs.existsSync(card) || !fs.existsSync(scene)) continue;
  const d = detFor(key);
  const proof = d.length ? d.map((r) => `${r.identical ? 'identical' : 'DIFFERENT'} ${short(r.png[0])}`).join('; ') : 'no determinism record';
  const c = CROPS[key] || CROPS.default;
  const cells = [{ img: card, caption: c.cardCap }, { img: scene, caption: 'Test scene, 3000 x 1500' }];
  const weights = [2, 2];
  if (c.card) { cells.push({ img: crop(card, c.card, path.join(dir, `crop_${key}_card.png`)), caption: c.cardCrop }); weights.push(1); }
  if (c.scene) { cells.push({ img: crop(scene, c.scene, path.join(dir, `crop_${key}_scene.png`)), caption: c.sceneCrop }); weights.push(1); }
  rows.push({ label, note: `${note} Two fresh-process renders: ${proof}.`, weights, cells });
}
const versionLine = (d) => Object.entries(d.versions).map(([k, v]) => `${k} ${v}`).join(', ');
const spec = {
  title: 'Cartoon styles in code: one character, one scene, every style',
  subtitle: 'The kit\'s example tortoise, drawn by the same parameterised rig in every style. No image model is used; every picture is code rendered by a pinned renderer, and the same source renders to the same bytes.',
  width: 4400,
  labelWidth: 470,
  rows,
  footer: [
    'Determinism: each picture was rendered twice, each time in a fresh process into an empty folder, and the PNG and SVG sha256 compared. First 12 hex digits shown per row.',
    ...dets.map((d) => `${d.label ? d.label + ' tool' : 'Tool'} versions: ${versionLine(d)}.`),
  ].filter(Boolean),
};
fs.mkdirSync(path.dirname(out), { recursive: true });
const specPath = out.replace(/\.png$/, '.json');
fs.writeFileSync(specPath, JSON.stringify(spec, null, 2) + '\n');
const r = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'sheet.mjs'), specPath, '--out', out], { stdio: 'inherit' });
process.exit(r.status ?? 1);
