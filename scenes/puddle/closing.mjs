// PUDDLE closing: another rainy day at Hollyhock Farm, soft silver light and gentle rain. The
// best puddle, full and round, on the right page. Juniper, Bertram, Fennel and Sprig are all
// leaping into it at the same moment, mid-air, delighted. Clementine is already there in the
// middle of it on her leaf, calm and perfectly pleased. The eye goes to Clementine.
import { figure, place, figureBox } from '../../src/figure.mjs';
import { ellipsePts } from '../../src/core/geom.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, rain, cobbles, grassTuft, puddle, drawPuddle, rainRings, wadeRings, eaveDrips, drawStage, PUDDLE_STAGES } from '../../src/scenery/index.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';
import { setting } from './common.mjs';
import { waterBox, bandClouds } from './p01_kit.mjs';

// Rain that stops under the words band: nothing above `top`, and thin for a while below it.
function gentleRain({ W, H, mood, seed, top = 520, full = 760, keep = [] }) {
  const fig = rain({ w: W, h: H, seed, count: 190, angle: 10, len: [46, 100], width: 2.4, opacity: 0.6, mood });
  const hit = ([x, y]) => keep.some(([x0, y0, x1, y1]) => { const pad = (x1 - x0) * 0.5; return x > x0 - pad && x < x1 + pad && y > y0 - pad && y < y1 + pad; });
  const parts = fig.parts.filter((p) => p.pts[0][1] > top && !hit(p.pts[0]) && !hit(p.pts[1]) && !hit([(p.pts[0][0] + p.pts[1][0]) / 2, (p.pts[0][1] + p.pts[1][1]) / 2])).map((p) => {
    const k = Math.min(1, (p.pts[0][1] - top) / (full - top));
    return { ...p, opacity: p.opacity * (0.35 + 0.65 * k) };
  });
  return { ...fig, parts };
}

// The shadow a leaper throws on the water beneath it.
function waterShadow({ x, y, rx, squash }) {
  return figure('waterShadow', [
    { name: 'soft', kind: 'mark', pts: ellipsePts(x, y, rx * 1.3, rx * 1.3 * squash, 12), fill: '#5f7890', opacity: 0.2, material: 'wet' },
    { name: 'core', kind: 'mark', pts: ellipsePts(x, y, rx * 0.8, rx * 0.8 * squash, 12), fill: '#5f7890', opacity: 0.3, material: 'wet' },
  ]);
}

// The arc a leaper came along: a few pale tapering lines trailing behind it, from `from`
// (far end, thin) to `to` (just behind the leaper), bowed upward.
function whoosh({ from, to, n = 3, spread = 26, bow = 60, width = 7, seed = 1 }) {
  const parts = [];
  const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * spread, k = 1 - 0.22 * Math.abs(i - (n - 1) / 2), t0 = (1 - k) * 0.6;
    const a = [from[0] + dx * t0 + nx * o, from[1] + dy * t0 + ny * o], b = [to[0] + nx * o * 0.7, to[1] + ny * o * 0.7];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - bow];
    parts.push({ name: `w${seed}_${i}`, kind: 'line', pts: [a, m, b], color: '#ffffff', width: width * k, taper: [1, 0.4], opacity: 0.6, material: 'wet' });
  }
  return figure('whoosh', parts);
}

export default async function closing({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'silverRain';
  const { W, H, pg, stage, cam, at } = setting({ mood, view: 'usual', words: 'top', seed, wet: 1 });
  const P = stage.puddle;
  const C = { x: P.cx + 10, y: P.cy + 14 };
  const B = { x: 740, y: 1150 };
  const J = { x: 1905, y: 1312 };
  const F = { x: 2640, y: 1296 };
  const S = { x: 2540, y: 1280 };

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.5, 0.89],
    build: ({ draw, doc }) => {
      const afterSky = bandClouds({ draw, mood, opacity: 0.3 });
      const clouds = [
        place(cloud({ w: 900, h: 130, seed: 41, mood }), { x: 2050, y: 690 }),
        place(cloud({ w: 620, h: 110, seed: 42, mood }), { x: 2840, y: 640 }),
        place(cloud({ w: 520, h: 90, seed: 43, mood }), { x: 1400, y: 640 }),
      ];
      clouds.forEach((c) => afterSky.push(draw(c)));
      const held = { mood, fill: '#eef1f3', underFill: '#c3ccd8', under: 0.3 };
      const mirrored = [
        place(cloud({ w: 520, h: 100, seed: 41, ...held }), { x: 2820, y: 520 }),
        place(cloud({ w: 440, h: 90, seed: 42, ...held }), { x: 1840, y: 640 }),
      ];

      // Clementine, already there, in the middle on her leaf
      const clem = place(clementine({ pose: 'leaf', expr: 'pleased', facing: 'left' }), { x: C.x, y: C.y, s: at(C.y) * 1.3 });
      pg.face('Clementine', clem);
      const lb = figureBox({ parts: clem.parts.filter((p) => p.name.startsWith('leaf')) });
      pg.key("Clementine's leaf", [lb.x0, lb.y0, lb.x1, lb.y1]);

      // the four, all in the air at once, every one of them looking at her
      const ber = place(bertram({ pose: 'jump', expr: 'blissful', facing: 'right', body: { dy: -60, tilt: 10 }, ears: { back: 110 }, head: { dy: 60 }, look: [0.9, 0.3] }), { x: B.x, y: B.y, s: at(B.y) });
      pg.face('Bertram', ber);
      const jun = place(juniper({ pose: 'jump', expr: 'joyful', facing: 'right', hop: 58 }), { x: J.x, y: J.y, s: at(J.y), rot: 8 });
      pg.face('Juniper', jun);
      const fen = place(fennel({ pose: 'hop', expr: 'cheerful', facing: 'left', lift: 62, mouth: { open: 0.7, smile: 1 }, look: [-0.7, 0.6] }), { x: F.x, y: F.y, s: at(F.y) });
      pg.face('Fennel', fen);
      const spr = place(sprig({ pose: 'flutter', expr: 'chirpy', facing: 'left', lift: 128, lean: 14, legs: { tuck: 1 } }), { x: S.x, y: S.y, s: at(S.y) });
      pg.face('Sprig', spr);

      const pud = place(puddle({ rx: P.rx, ry: P.ry, seed: 17, streaks: 4, wobble: 0.022, ...PUDDLE_STAGES.full }), { x: P.cx, y: P.cy });
      pg.key('the puddle', waterBox(pud));
      const best = drawPuddle({ doc, draw }, pud, { sky: stage.sky, horizon: stage.top, clouds: mirrored, figures: [clem],
        over: [place(rainRings({ rx: P.rx, ry: P.ry, count: 9, size: [0.05, 0.11], seed: 12 }), { x: P.cx, y: P.cy }),
          waterShadow({ x: J.x, y: J.y, rx: 70, squash: cam.squash(J.y) }), waterShadow({ x: F.x, y: F.y, rx: 52, squash: cam.squash(F.y) }), waterShadow({ x: S.x, y: S.y, rx: 50, squash: cam.squash(S.y) }),
          place(wadeRings({ rx: 300, squash: cam.squash(C.y), count: 2, seed: 6 }), { x: C.x - 8, y: C.y + 4 })] });

      const lesser = [[1150, 1150, 70, 62], [1440, 1350, 80, 61], [330, 1040, 46, 63], [640, 1250, 60, 64]].map(([x, y, rx, sd]) => {
        const ry = cam.ry(rx, y) * 1.15;
        const small = place(puddle({ rx, ry, seed: sd, streaks: 1, sparkles: 0, wobble: 0.05 }), { x, y });
        return { y: y - 20, markup: drawPuddle({ doc, draw }, small, { sky: stage.sky, horizon: stage.top, over: [place(rainRings({ rx, ry, count: 2, size: [0.2, 0.34], seed: sd }), { x, y })] }) };
      });

      const extras = [
        { y: stage.anchors.eaveLeft[1] + 300, fig: eaveDrips({ x0: stage.anchors.eaveLeft[0] + 60, x1: stage.anchors.eaveRight[0] - 20, y: stage.anchors.eaveLeft[1], count: 12, fall: 270, seed: 4 }) },
        ...lesser,
        { y: B.y - 1, fig: whoosh({ from: [150, 690], to: [330, 790], n: 4, spread: 60, bow: 50, width: 12, seed: 1 }) },
        { y: B.y, fig: ber },
        { y: P.cy - P.ry, markup: best },
        { y: S.y - 1, fig: whoosh({ from: [2920, 640], to: [2750, 770], n: 3, spread: 22, bow: 34, width: 6, seed: 2 }) },
        { y: S.y, fig: spr },
        { y: C.y, fig: clem },
        { y: F.y - 1, fig: whoosh({ from: [2950, 1190], to: [2790, 1110], n: 3, spread: 18, bow: 50, width: 6, seed: 3 }) },
        { y: F.y, fig: fen },
        { y: J.y - 1, fig: whoosh({ from: [1640, 1180], to: [1790, 1030], n: 3, spread: 24, bow: 50, width: 7, seed: 4 }) },
        { y: J.y, fig: jun },
        { y: 1330, fig: place(cobbles({ count: 6, spread: 140, squash: cam.squash(1345), seed: 24, size: [22, 40] }), { x: 1180, y: 1440, s: cam.scale(1440) * 0.8 }) },
        ...[[2950, 1486, 120, 41], [1700, 1500, 90, 42], [2130, 1498, 70, 43], [960, 1492, 76, 45]].map(([x, y, hh, sd]) => ({ y: 1502, fig: place(grassTuft({ h: hh, blades: 7, seed: sd, tone: -1 }), { x, y }) })),
        { y: 2000, fig: gentleRain({ W, H, mood, seed: 3, keep: pg.record().keys.filter((k) => k.kind === 'face').map((k) => k.box) }) },
      ];
      return drawStage({ draw }, stage, { extras, afterSky });
    },
  }));
}
