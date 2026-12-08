// Every scenery piece on one sheet, with no lettering. Top to bottom:
//   rows 1-2   the nine skies of the book (grey morning, white glow, first blue with a
//              silver-edged cloud, nearly midday, midday sun, gathering clouds, evening
//              rain, sunset, silver rain) and a low-camera yard
//   row 3      the best puddle's stages: full, thin wet rim, just fits Bertram, fits Juniper
//              and Fennel, no bigger than Juniper, damp patch cracking at the edges, dry
//              cracked mud
//   row 4      a puddle with reflections; many puddles in the rain; the dedication's spot picture
//   row 5      barn wall with door, eaves, drips, nest and hollyhocks; fence
//   row 6      round hay bales and square ones, trough, apple tree with swing, pond edge (still and bent)
//   row 7      the whole yard staged by farmyard(): the usual side, and the reverse side with a low camera
//   row 8      cobbles, a flat cobble, grass, footprints, a floating leaf, single hollyhocks and reeds
import { el, g } from '../../src/core/svg.mjs';
import { ellipsePts } from '../../src/core/geom.mjs';
import { figure, place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import palette from '../../cast/puddle/palette.mjs';
import {
  sky, sun, glow, cloud, cloudBank, rain, drops, plane, yard, hills, cobbles, cobble, grassTuft, grassEdge, duckPrints, vignette,
  puddle, drawPuddle, puddleField, rainRings, wadeRings, splash, floatingLeaf, PUDDLE_STAGES, barnWall, eaveDrips, hollyhock, hollyhockRow,
  fence, hayBale, hayStack, roundBale, roundBales, trough, appleTree, reed, pondEdge, farmyard, drawStage,
} from '../../src/scenery/index.mjs';

const W = 3000, GAP = 30;

export default async function sceneSheet({ style = 'debug', seed = 5 } = {}) {
  return compose({
    style: await loadStyle(style), w: W, h: 4360, seed, background: palette.paper,
    build: ({ draw, doc }) => {
      const out = [];
      // a clipped panel: `content(put)` draws in the panel's own coordinates
      const panel = (x, y, w, h, content, { fill = null } = {}) => {
        const id = doc.id('panel');
        doc.def(el('clipPath', { id }, el('rect', { x: 0, y: 0, width: w, height: h, rx: 14 })));
        const items = [];
        const put = (fig, opts) => { const f = opts ? place(fig, opts) : fig; items.push(draw(f)); return f; };
        put.raw = (markup) => items.push(markup);
        content(put, w, h);
        out.push(g({ transform: `translate(${x} ${y})` }, g({ 'clip-path': `url(#${id})` }, fill ? el('rect', { width: w, height: h, fill }) : '', items)));
      };
      const blobFig = (c) => figure('standin', [
        { name: 'body', pts: ellipsePts(0, -44, 34, 44, 12), fill: c },
        { name: 'head', group: 'body', pts: ellipsePts(8, -104, 28, 27, 12), fill: c },
        { name: 'bill', pts: [[30, -106], [54, -100], [32, -92]], smooth: 0.5, fill: '#f08a24' },
        { name: 'eye', kind: 'mark', pts: ellipsePts(20, -110, 4, 5, 8), fill: '#1e1a1c' },
      ], { contact: null });

      // --- rows 1-2: skies -------------------------------------------------
      const SW = 564, SH = 400;
      const skyCell = (i, content) => panel(GAP + (i % 5) * (SW + GAP), GAP + Math.floor(i / 5) * (SH + GAP), SW, SH, (put, w, h) => {
        content(put, w, h);
        put(hills({ w, y: h - 46, seed: 3 + i, layers: [{ rise: 44, amp: 14, fill: palette.grass.hill }], hedge: { rise: 16, count: 9 } }));
        put(yard({ w, h, top: h - 40, plane: plane({ eye: h - 110, base: h, f: 500 }), seed: 2, patches: 3, pebbles: 4 }));
      });
      skyCell(0, (put, w, h) => {
        put(sky({ w, h, mood: 'greyMorning' }));
        put(cloud({ w: 300, h: 70, seed: 1, mood: 'greyMorning' }), { x: 170, y: 150 });
        put(cloud({ w: 360, h: 84, seed: 2, mood: 'greyMorning' }), { x: 380, y: 270 });
      });
      skyCell(1, (put, w, h) => {
        put(sky({ w, h, mood: 'whiteGlow' }));
        put(glow({ r: 170, mood: 'whiteGlow' }), { x: 400, y: 130 });
        put(cloud({ w: 330, h: 80, seed: 3, mood: 'whiteGlow' }), { x: 380, y: 180 });
        put(cloud({ w: 260, h: 60, seed: 4, mood: 'whiteGlow' }), { x: 150, y: 280 });
      });
      skyCell(2, (put, w, h) => {
        put(sky({ w, h, mood: 'firstBlue' }));
        put(glow({ r: 150, mood: 'firstBlue', opacity: 0.5 }), { x: 430, y: 130 });
        put(cloud({ w: 320, h: 92, seed: 5, mood: 'firstBlue', edge: 9, edgeSide: 1 }), { x: 400, y: 190 });
        put(cloud({ w: 280, h: 64, seed: 6, mood: 'firstBlue' }), { x: 140, y: 290 });
      });
      skyCell(3, (put, w, h) => {
        put(sky({ w, h, mood: 'nearlyMidday' }));
        put(sun({ r: 46, mood: 'nearlyMidday', color: '#fff2b0' }), { x: 450, y: 120 });
        put(cloud({ w: 300, h: 62, seed: 7, mood: 'nearlyMidday', soft: true, flat: true, opacity: 1.4 }), { x: 430, y: 150 });
        put(cloud({ w: 200, h: 48, seed: 8, mood: 'nearlyMidday' }), { x: 130, y: 250 });
      });
      skyCell(4, (put, w, h) => {
        put(sky({ w, h, mood: 'midday' }));
        put(sun({ r: 54, rays: 12, mood: 'midday' }), { x: 460, y: 110 });
        put(cloud({ w: 190, h: 50, seed: 9, mood: 'midday' }), { x: 130, y: 200 });
      });
      skyCell(5, (put, w, h) => {
        put(sky({ w, h, mood: 'gathering' }));
        cloudBank({ w, y0: 110, y1: 330, count: 7, seed: 4, size: [200, 380], mood: 'gathering' }).forEach((c) => put(c));
      });
      skyCell(6, (put, w, h) => {
        put(sky({ w, h, mood: 'eveningRain', horizon: h - 30, band: { height: 44, opacity: 0.55 } }));
        cloudBank({ w, y0: 120, y1: 280, count: 5, seed: 6, size: [240, 400], mood: 'eveningRain' }).forEach((c) => put(c));
        put(rain({ w, h, seed: 3, count: 60, len: [26, 60], width: 1.8, lightAbove: h * 0.3, mood: 'eveningRain' }));
      });
      skyCell(7, (put, w, h) => {
        put(sky({ w, h, mood: 'sunset', horizon: h - 30, band: { height: 60, opacity: 0.6 } }));
        put(sun({ r: 34, mood: 'sunset', halo: 3 }), { x: 150, y: h - 62 });
        cloudBank({ w, y0: 120, y1: 250, count: 4, seed: 8, size: [260, 420], mood: 'sunset' }).forEach((c) => put(c));
        put(drops({ w, h: h * 0.8, seed: 2, count: 9, size: 6 }));
      });
      skyCell(8, (put, w, h) => {
        put(sky({ w, h, mood: 'silverRain' }));
        cloudBank({ w, y0: 110, y1: 260, count: 4, seed: 9, size: [240, 380], mood: 'silverRain' }).forEach((c) => put(c));
        put(rain({ w, h, seed: 5, count: 44, len: [22, 50], width: 1.6, opacity: 0.6, lightAbove: h * 0.3, mood: 'silverRain' }));
      });
      // a low camera: the yard a shallow band, everything on it very flat
      panel(GAP + 4 * (SW + GAP), GAP + SH + GAP, SW, SH, (put, w, h) => {
        const pl = plane({ eye: 232, base: h, f: 620 });
        put(sky({ w, h, mood: 'midday', horizon: 262 }));
        put(cloud({ w: 170, h: 44, seed: 12, mood: 'midday' }), { x: 120, y: 120 });
        put(hills({ w, y: 250, seed: 9, layers: [{ rise: 40, amp: 12, fill: palette.grass.hill }], hedge: { rise: 14, count: 9 } }));
        put(yard({ w, h, top: 248, plane: pl, seed: 4, wet: 0.1, patches: 8, pebbles: 16 }));
        put(fence({ length: 620, height: 40, spacing: 62, seed: 2 }), { x: -20, y: 252 });
        put(puddle({ rx: 210, ry: pl.ry(210, 318), ...PUDDLE_STAGES.cracked, seed: 3, plateCount: 20 }), { x: 250, y: 318 });
        put(cobble({ w: 90, squash: pl.squash(372), seed: 2 }), { x: 440, y: 376 });
        put(grassTuft({ h: 70, seed: 4, tone: -1 }), { x: 40, y: 398 });
      });

      // --- row 3: the puddle's stages ---------------------------------------
      const y3 = GAP + 2 * (SH + GAP);
      const PW = (W - GAP * 8) / 7, PH = 250;
      Object.entries(PUDDLE_STAGES).forEach(([name, st], i) => panel(GAP + i * (PW + GAP), y3, PW, PH, (put, w, h) => {
        const pl = plane({ eye: -260, base: h * 0.56, f: 1150 });
        put(yard({ w, h, top: -20, plane: pl, seed: 6, wet: [1, 0.9, 0.7, 0.5, 0.3, 0.15, 0][i], patches: 4, pebbles: 8 }));
        const rx = w * 0.42;
        put(puddle({ rx, ry: pl.ry(rx, h * 0.56), ...st, seed: 17, streaks: 3, sink: [rx * 0.12, 0] }), { x: w / 2, y: h * 0.56 });
      }));

      // --- row 4: reflections, rain puddles, the spot picture ----------------
      const y4 = y3 + PH + GAP;
      const RH = 560;
      panel(GAP, y4, 1100, RH, (put, w, h) => {
        const pl = plane({ eye: 130, base: 380, f: 880 });
        const s = sky({ w, h, mood: 'firstBlue', horizon: 190 });
        put(s);
        const cl = [place(cloud({ w: 330, h: 84, seed: 3, mood: 'firstBlue' }), { x: 760, y: 120 }), place(cloud({ w: 240, h: 60, seed: 5, mood: 'firstBlue' }), { x: 250, y: 90 })];
        cl.forEach((c) => put(c));
        put(yard({ w, h, top: 186, plane: pl, seed: 8, patches: 9, pebbles: 14, clear: [{ cx: 550, cy: 380, rx: 460, ry: 130 }] }));
        const a = place(blobFig('#f5d33c'), { x: 330, y: 300, s: 1.2 });
        const b = place(blobFig('#f2a7a7'), { x: 800, y: 286, s: 1.5, flip: true });
        const pud = place(puddle({ rx: 450, ry: pl.ry(450, 380), seed: 4, streaks: 4 }), { x: 550, y: 380 });
        put.raw(drawPuddle({ doc, draw }, pud, { sky: s, horizon: 190, clouds: cl, figures: [a, b] }));
        put(a); put(b);
        put(floatingLeaf({ len: 120, squash: pl.squash(430), seed: 2 }), { x: 560, y: 432 });
        put(splash({ r: 110, squash: pl.squash(440), seed: 3 }), { x: 800, y: 452 });
      });
      panel(GAP + 1130, y4, 1000, RH, (put, w, h) => {
        const pl = plane({ eye: 120, base: 420, f: 900 });
        const s = sky({ w, h, mood: 'eveningRain', horizon: 190, band: { height: 60, opacity: 0.55 } });
        put(s);
        const cl = cloudBank({ w, y0: 40, y1: 130, count: 4, seed: 3, size: [300, 460], mood: 'eveningRain' });
        cl.forEach((c) => put(c));
        put(yard({ w, h, top: 184, plane: pl, seed: 12, patches: 10, pebbles: 14 }));
        const best = { cx: 600, cy: 400, rx: 300, ry: pl.ry(300, 400) };
        const field = puddleField({ w, h, top: 190, plane: pl, count: 13, size: [16, 120], seed: 7, clear: [best], include: [{ x: 150, y: 500, rx: 26 }], rings: true });
        field.forEach((f) => { put.raw(drawPuddle({ doc, draw }, f, { sky: s, horizon: 190, skyShift: 90, over: f.rings ? [f.rings] : [] })); });
        const pud = place(puddle({ rx: best.rx, ry: best.ry, seed: 4, streaks: 2, sparkles: 0 }), { x: best.cx, y: best.cy });
        put.raw(drawPuddle({ doc, draw }, pud, { sky: s, horizon: 190, skyShift: 90, clouds: cl, over: [place(rainRings({ rx: best.rx, ry: best.ry, count: 7, seed: 5 }), { x: best.cx, y: best.cy })] }));
        put(rain({ w, h, seed: 9, count: 70, len: [30, 70], width: 2, lightAbove: h * 0.3, mood: 'eveningRain' }));
      });
      panel(GAP + 2160, y4, W - GAP * 2 - 2160, RH, (put, w, h) => {
        // the dedication's spot picture: open paper, a wash of ground, one puddle, one cloud in it
        put(vignette({ rx: 360, ry: 120, seed: 3 }), { x: w / 2, y: 330 });
        const pud = place(puddle({ rx: 210, ry: 62, seed: 9, streaks: 2, sparkles: 1, tint: 0.3, sky: ['#cfdbe4', '#a9bccb'] }), { x: w / 2 + 30, y: 322 });
        const oneCloud = place(cloud({ w: 190, h: 56, seed: 4, mood: 'greyMorning', under: 0.36 }), { x: w / 2 + 40, y: 120 });
        put.raw(drawPuddle({ doc, draw }, pud, { figures: [{ fig: oneCloud, waterY: 208, opacity: 1 }] }));
        put(duckPrints({ count: 7, size: 24, gauge: 12, squash: 0.45, seed: 2, path: [[0, 0], [70, -10], [140, -32], [205, -62]] }), { x: w / 2 - 330, y: 436 });
      }, { fill: palette.paper });

      // --- row 5: barn and fence --------------------------------------------
      const y5 = y4 + RH + GAP;
      const BH = 640;
      panel(GAP, y5, 1900, BH, (put, w, h) => {
        const pl = plane({ eye: 300, base: h, f: 900 });
        put(sky({ w, h, mood: 'greyMorning', horizon: 520 }));
        put(yard({ w, h, top: 508, plane: pl, seed: 3, patches: 8, pebbles: 16 }));
        const barn = put(barnWall({ width: 1560, height: 380, roof: 86, door: { x: 420, w: 270, h: 292 }, ends: { left: true, right: true }, nest: 0.86, seed: 2 }), { x: 170, y: 520 });
        put(eaveDrips({ x0: barn.anchors.eaveLeft[0] + 40, x1: barn.anchors.eaveRight[0] - 40, y: barn.anchors.eaveLeft[1], count: 14, fall: 300, seed: 4 }));
        put(hollyhockRow({ length: 720, count: 9, heights: [200, 350], seed: 6 }), { x: 960, y: 526 });
        put(hollyhockRow({ length: 280, count: 3, heights: [220, 330], seed: 8 }), { x: 230, y: 526 });
        put(grassEdge({ length: 1560, seed: 5, gaps: 0.45 }), { x: 170, y: 530 });
        put(cobbles({ count: 8, spread: 130, squash: 0.3, seed: 6 }), { x: 800, y: 590 });
      });
      panel(GAP + 1930, y5, W - GAP * 2 - 1930, BH, (put, w, h) => {
        const pl = plane({ eye: 300, base: h, f: 900 });
        put(sky({ w, h, mood: 'midday', horizon: 440 }));
        put(hills({ w, y: 420, seed: 2 }));
        put(yard({ w, h, top: 416, plane: pl, seed: 5, wet: 0.2, patches: 6, pebbles: 10 }));
        put(fence({ length: 1100, height: 190, spacing: 250, seed: 3 }), { x: -60, y: 470 });
        put(grassEdge({ length: 1000, seed: 7, h: [30, 60], gaps: 0.4, tone: 0.5 }), { x: 0, y: 476 });
        put(fence({ length: 900, height: 110, spacing: 150, seed: 4, slope: 40, shrink: 0.4 }), { x: 60, y: 610 });
      });

      // --- row 6: props -------------------------------------------------------
      const y6 = y5 + BH + GAP;
      const OH = 640;
      const ground = (put, w, h, top, sd, wet = 0.6) => { put(sky({ w, h, mood: 'nearlyMidday', horizon: top + 10 })); put(yard({ w, h, top, plane: plane({ eye: top - 200, base: h, f: 900 }), seed: sd, wet, patches: 6, pebbles: 10 })); };
      panel(GAP, y6, 760, OH, (put, w, h) => {
        ground(put, w, h, 330, 21);
        put(roundBales({ seed: 4, bale: { r: 84, depth: 66 } }), { x: 215, y: 470 });
        put(roundBale({ seed: 6, r: 70, depth: 60, side: -1 }), { x: 640, y: 440 });
        put(hayStack({ seed: 9 }), { x: 470, y: 606, s: 0.72 });
      });
      panel(GAP + 790, y6, 520, OH, (put, w, h) => {
        ground(put, w, h, 330, 22);
        put(trough({ length: 380, height: 120, depth: 74, seed: 2 }), { x: 260, y: 500 });
        put(grassTuft({ h: 60, seed: 3 }), { x: 60, y: 505 });
        put(trough({ length: 200, height: 62, depth: 38, level: 0.35, seed: 3 }), { x: 380, y: 596 });
      });
      panel(GAP + 1340, y6, 760, OH, (put, w, h) => {
        ground(put, w, h, 500, 23, 0.4);
        put(hills({ w, y: 500, seed: 6 }));
        put(yard({ w, h, top: 498, plane: plane({ eye: 300, base: h, f: 900 }), seed: 23, wet: 0.4, patches: 5, pebbles: 8 }));
        put(appleTree({ height: 540, seed: 5 }), { x: 330, y: 590 });
      });
      panel(GAP + 2130, y6, W - GAP * 2 - 2130, OH, (put, w, h) => {
        ground(put, w, h, 200, 24);
        put(pondEdge({ width: 620, height: 360, seed: 15 }), { x: w, y: 330 });
        put(yard({ w, h: 400, top: 328, plane: plane({ eye: 128, base: h, f: 900 }), seed: 31, patches: 3, pebbles: 5 }));
        // the same pond with every reed bent by a wave, as when Fennel sings
        put(pondEdge({ width: 620, height: 360, seed: 15, bend: (t) => 0.42 * Math.sin(t * 5 + 0.6) }), { x: w, y: h });
      });

      // --- row 7: the yard staged whole, from the usual side and from the reverse ----
      const y6b = y6 + OH + GAP;
      const SWd = (W - GAP * 3) / 2, SHt = SWd / 2;
      const staged = (x, opts, patch) => panel(x, y6b, SWd, SHt, (put, w, h) => {
        const k = w / 3000;
        const stage = farmyard({ w, h, seed: 7, ...opts });
        const pud = place(puddle({ rx: stage.puddle.rx, ry: stage.puddle.ry, seed: 17, ...patch }), { x: stage.puddle.cx, y: stage.puddle.cy });
        const afterSky = [draw(place(cloud({ w: 420 * k, h: 100 * k, seed: 3, mood: opts.mood }), { x: w * 0.2, y: h * 0.36 }))];
        if (opts.mood === 'midday') afterSky.push(draw(place(sun({ r: 90 * k, rays: 12 }), { x: w * 0.93, y: h * 0.14 })));
        drawStage({ draw }, stage, { afterSky, extras: [{ y: stage.puddle.cy - stage.puddle.ry, markup: drawPuddle({ doc, draw }, pud, { sky: stage.sky, horizon: stage.top }) }] }).forEach((m) => put.raw(m));
      });
      staged(GAP, { view: 'usual', mood: 'nearlyMidday', wet: 0.5 }, PUDDLE_STAGES.pair);
      // the other side of the patch, the camera down at a snail's height: the reeds bend
      staged(GAP * 2 + SWd, { view: 'reverse', mood: 'midday', wet: 0, eye: 1010 * (SWd / 3000), height: 150, show: { pondBend: (t) => 0.3 * Math.sin(t * 6) } }, PUDDLE_STAGES.cracked);

      // --- row 8: small things ------------------------------------------------
      const y7 = y6b + SHt + GAP;
      const TH = 470;
      panel(GAP, y7, W - GAP * 2, TH, (put, w, h) => {
        const pl = plane({ eye: -400, base: h * 0.7, f: 1700 });
        put(yard({ w, h, top: -20, plane: pl, seed: 40, wet: 0.7, patches: 12, pebbles: 30 }));
        put(cobbles({ count: 11, spread: 170, squash: 0.36, seed: 3 }), { x: 230, y: 330 });
        put(cobble({ w: 190, squash: 0.36, seed: 4 }), { x: 560, y: 350 });
        put(grassTuft({ h: 110, blades: 7, seed: 2 }), { x: 760, y: 380 });
        put(grassTuft({ h: 80, blades: 5, seed: 3, tone: 1 }), { x: 860, y: 370 });
        put(grassTuft({ h: 90, blades: 6, seed: 4, tone: -1, lean: 0.6 }), { x: 950, y: 390 });
        put(grassEdge({ length: 420, seed: 6, gaps: 0.2 }), { x: 720, y: 140 });
        put(duckPrints({ count: 10, size: 34, gauge: 20, squash: 0.5, seed: 3, path: [[0, 0], [120, -40], [260, -50], [400, -20]] }), { x: 1090, y: 380 });
        put(puddle({ rx: 150, ry: 54, seed: 6, streaks: 2, sparkles: 0 }), { x: 1300, y: 150 });
        put(floatingLeaf({ len: 150, squash: 0.4, seed: 2 }), { x: 1300, y: 150 });
        put(puddle({ rx: 26, ry: 9, seed: 8, streaks: 1, sparkles: 0, wobble: 0.05 }), { x: 1540, y: 160 });
        ['pink', 'white', 'deep', 'blush'].forEach((c, i) => put(hollyhock({ height: 340 + (i % 2) * 60, color: c, seed: 20 + i, lean: (i - 1.5) * 0.3 }), { x: 1760 + i * 160, y: 440 }));
        [0, 0.35, -0.5].forEach((b, i) => put(reed({ h: 330, blades: 4, head: i !== 1, bend: b, seed: 30 + i }), { x: 2480 + i * 170, y: 440 }));
      });
      return out;
    },
  });
}
