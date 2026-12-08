#!/usr/bin/env node
// Render a scene module to PNG and print its sha256.
//
//   node bin/render.mjs <scene.mjs|scene.js> [options]
//     --out DIR        output folder (default: out/<BASE> in the working directory)
//     --name BASE      file base name (default: the scene file's name without its extension)
//     --set key=value  scene option (repeatable; numbers and true/false are parsed)
//     --keep           write the next free BASE_vN instead of overwriting BASE (a kept version is never overwritten)
//     --width PX       render the PNG at PX wide (the picture scales; default: the SVG's own size)
//     --preview PX     also write BASE_preview.png at PX wide
//     --crop x,y,w,h   also write BASE_cropN.png at native pixels (repeatable)
//     --quiet          print only the sha256 lines
//     --strict-layout  write nothing and exit with status 3 when the scene's layout record
//                      (src/edition/page.mjs) has a breach or its words area is busy under the
//                      lettering kit's quiet mask (src/edition/quiet.mjs)
//     --quiet-map      also write BASE_quiet.png (1600 wide): the words area with its busy cells in
//                      red, the margin and fold strip, and the faces and key objects of the layout record
//
// A scene module default-exports a function (options) => SVG string, or an SVG string.
// Output: BASE.svg, BASE.png and BASE.json (sha256 of both, options, tool versions).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { renderSvg, sha256, toolVersions, ROOT } from '../src/render.mjs';
import { layoutOf } from '../src/edition/page.mjs';
import { decodePng, quietMask, wordsQuiet, quietOverlaySvg } from '../src/edition/quiet.mjs';

const argv = process.argv.slice(2);
const scenePath = argv[0];
if (!scenePath || scenePath.startsWith('--')) { console.error('usage: render.mjs <scene.mjs|scene.js> [--out DIR] [--name BASE] [--set k=v] [--keep] [--preview PX] [--crop x,y,w,h]'); process.exit(2); }
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const all = (k) => argv.flatMap((a, i) => (a === k ? [argv[i + 1]] : []));
const parse = (v) => (v === 'true' ? true : v === 'false' ? false : v !== '' && !isNaN(+v) ? +v : v);
const params = Object.fromEntries(all('--set').map((kv) => { const i = kv.indexOf('='); return [kv.slice(0, i), parse(kv.slice(i + 1))]; }));
const quiet = argv.includes('--quiet');

const abs = path.resolve(scenePath);
const mod = await import(pathToFileURL(abs).href);
const svg = typeof mod.default === 'function' ? await mod.default(params) : mod.default;
if (typeof svg !== 'string' || !svg.startsWith('<svg')) throw new Error('scene must default-export an SVG string or a function returning one');
if (/<text[\s>]|<tspan|<textPath/.test(svg)) throw new Error('lettering found: art must contain no text elements');
if (/Math\.random/.test(fs.readFileSync(abs, 'utf8'))) throw new Error('Math.random in the scene source: use the seeded rng');
const layout = layoutOf(svg);

const base = opt('--name') || path.basename(abs, path.extname(abs));
const outDir = path.resolve(opt('--out') || path.join('out', base));
fs.mkdirSync(outDir, { recursive: true });
let stem = base;
if (argv.includes('--keep')) {
  const re = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}_v(\\d+)\\.png$`);
  const vs = fs.readdirSync(outDir).map((f) => f.match(re)).filter(Boolean).map((m) => +m[1]);
  stem = `${base}_v${(vs.length ? Math.max(...vs) : 0) + 1}`;
  if (fs.existsSync(path.join(outDir, stem + '.png'))) throw new Error('refusing to overwrite ' + stem);
}

const width = opt('--width') ? +opt('--width') : undefined;
const { png, w, h, ms } = renderSvg(svg, { width });

// The page rules: the layout record's breaches, and the words area under the lettering kit's
// quiet mask, measured on a render at the page's own frame size.
let quietRec = null, overlay = null;
if (layout) {
  for (const b of layout.breaches) console.error(`layout: ${b}`);
  if (layout.words) {
    const framePng = w === layout.w ? png : renderSvg(svg, { width: layout.w }).png;
    const q = wordsQuiet(quietMask(decodePng(framePng)), layout.words);
    quietRec = { area: q.area, cells: q.cells, busy: q.busy, sources: q.sources };
    if (q.busy) console.error(`quiet: ${q.busy} of ${q.cells} cells in the words area are busy (${q.sources} busy at source; mask: lettering kit's, 10 px cells, grown 40 px)`);
    if (argv.includes('--quiet-map')) overlay = renderSvg(quietOverlaySvg(framePng, layout.w, layout.h, q, layout), { width: 1600 }).png;
  }
  if (argv.includes('--strict-layout') && (layout.breaches.length || quietRec?.busy)) {
    console.error('refused: the page breaks its layout rules (--strict-layout); nothing written');
    process.exit(3);
  }
}
const svgHash = sha256(Buffer.from(svg));
const pngHash = sha256(png);
fs.writeFileSync(path.join(outDir, stem + '.svg'), svg);
fs.writeFileSync(path.join(outDir, stem + '.png'), png);
const record = {
  scene: path.relative(ROOT, abs),
  options: params,
  render_width: width ?? null,
  width: w, height: h,
  svg_sha256: svgHash,
  png_sha256: pngHash,
  versions: toolVersions(),
};
if (layout) record.layout = layout;
if (quietRec) record.quiet = quietRec;
fs.writeFileSync(path.join(outDir, stem + '.json'), JSON.stringify(record, null, 2) + '\n');
console.log(`${pngHash}  ${path.join(outDir, stem + '.png')}`);
if (!quiet) console.log(`${svgHash}  ${path.join(outDir, stem + '.svg')}  (${w}x${h}, ${Math.round(ms)} ms)`);
if (overlay) fs.writeFileSync(path.join(outDir, stem + '_quiet.png'), overlay);

// Crops cut the finished PNG (embedded 1:1 under a cropping viewBox) rather than re-render the scene: a
// re-render under a small viewBox can panic resvg 2.6.2 when a clipped group lies wholly outside it.
const cropOf = (x, y, cw, ch) => `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}" viewBox="${x} ${y} ${cw} ${ch}"><image x="0" y="0" width="${w}" height="${h}" href="data:image/png;base64,${png.toString('base64')}"/></svg>`;
const pv = opt('--preview');
if (pv) {
  const r = renderSvg(svg, { width: +pv });
  fs.writeFileSync(path.join(outDir, stem + '_preview.png'), r.png);
  if (!quiet) console.log('preview', path.join(outDir, stem + '_preview.png'));
}
all('--crop').forEach((c, i) => {
  const [x, y, cw, ch] = c.split(',').map(Number);
  const r = renderSvg(cropOf(x, y, cw, ch));
  const f = path.join(outDir, `${stem}_crop${i + 1}.png`);
  fs.writeFileSync(f, r.png);
  if (!quiet) console.log('crop', f);
});
