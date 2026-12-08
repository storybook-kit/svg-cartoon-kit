#!/usr/bin/env node
// Lay rendered PNGs out on one labelled sheet (a comparison or style sheet).
// Labels are for the reader of the sheet and are set in the shipped Andika
// font; the pictures themselves stay free of text.
//
//   node bin/sheet.mjs <spec.json> --out <sheet.png>
//
// spec: {
//   "title": "...", "subtitle": "...", "width": 3000, "background": "#f4f1ea",
//   "rows": [ { "label": "...", "note": "...", "cells": [ { "img": "path.png", "caption": "..." } ], "weights": [1, 2] } ],
//   "footer": ["line", ...]
// }
// Paths in the spec are relative to the spec file. Prints the sheet's sha256.
import fs from 'node:fs';
import path from 'node:path';
import { renderSvg, sha256 } from '../src/render.mjs';

const argv = process.argv.slice(2);
const specPath = path.resolve(argv[0]);
const oi = argv.indexOf('--out');
if (!argv[0] || oi < 0) { console.error('usage: sheet.mjs <spec.json> --out <sheet.png>'); process.exit(2); }
const out = path.resolve(argv[oi + 1]);
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const base = path.dirname(specPath);

const W = spec.width || 3000;
const M = 60, GAP = 28, LABEL_W = spec.labelWidth ?? 420;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pngSize = (buf) => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) });

// Wrap text to a width, assuming Andika's average advance of about 0.5 em.
const wrap = (text, px, size) => {
  const per = Math.max(8, Math.floor(px / (size * 0.5)));
  const words = String(text).split(/\s+/); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > per) { if (cur) lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) lines.push(cur);
  return lines;
};
const textBlock = (x, y, lines, size, fill = '#2b2622', weight = 400) =>
  lines.map((l, i) => `<text x="${x}" y="${y + i * size * 1.3}" font-family="Andika" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(l)}</text>`).join('');

let y = M;
let body = '';
if (spec.title) { body += textBlock(M, y + 64, [spec.title], 64, '#1f1b18', 700); y += 96; }
if (spec.subtitle) { const ls = wrap(spec.subtitle, W - 2 * M, 30); body += textBlock(M, y + 30, ls, 30, '#5a524a'); y += ls.length * 39 + 24; }

for (const row of spec.rows) {
  const cells = row.cells;
  const weights = row.weights || cells.map(() => 1);
  const avail = W - 2 * M - LABEL_W - GAP * (cells.length - 1);
  const imgs = cells.map((c) => fs.readFileSync(path.resolve(base, c.img)));
  const sizes = imgs.map(pngSize);
  const wsum = weights.reduce((a, b) => a + b, 0);
  const colW = weights.map((w) => (avail * w) / wsum);
  const hs = sizes.map((s, i) => (s.h * colW[i]) / s.w);
  const rowH = Math.max(...hs);
  const labelLines = wrap(row.label || '', LABEL_W - 30, 38);
  body += textBlock(M, y + 40, labelLines, 38, '#1f1b18', 700);
  if (row.note) body += textBlock(M, y + 52 + labelLines.length * 49, wrap(row.note, LABEL_W - 30, 24), 24, '#5a524a');
  let x = M + LABEL_W;
  let capMax = 0;
  cells.forEach((c, i) => {
    const href = 'data:image/png;base64,' + imgs[i].toString('base64');
    body += `<rect x="${x - 2}" y="${y - 2}" width="${colW[i] + 4}" height="${hs[i] + 4}" fill="#d9d2c6"/>`;
    body += `<image x="${x}" y="${y}" width="${colW[i]}" height="${hs[i]}" href="${href}"/>`;
    if (c.caption) { const ls = wrap(c.caption, colW[i], 24); body += textBlock(x, y + hs[i] + 30, ls, 24, '#5a524a'); capMax = Math.max(capMax, ls.length * 31 + 12); }
    x += colW[i] + GAP;
  });
  y += rowH + capMax + 48;
}
for (const line of spec.footer || []) { const ls = wrap(line, W - 2 * M, 24); body += textBlock(M, y + 24, ls, 24, '#5a524a'); y += ls.length * 31 + 6; }
const H = Math.ceil(y + M);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${spec.background || '#f4f1ea'}"/>${body}</svg>`;
const { png, w, h } = renderSvg(svg, { fonts: true });
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png);
console.log(`${sha256(png)}  ${out}  (${w}x${h})`);
