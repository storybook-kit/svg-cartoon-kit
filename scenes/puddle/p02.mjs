// PUDDLE-02: Bertram. Mid-morning, the grey thinning to white, a brighter glow where the sun
// hides. Left page: Bertram squelching in from the barn side, knees deep in mud, smiling, his
// head politely lowered toward the water. Right page: Juniper standing in the puddle, stubborn,
// feet planted, wings out wide. The water has drawn back a little: a thin dark rim of wet mud
// all round. Clementine is out from under the hollyhocks and onto the first cobbles.
// The eye goes from Bertram's smile across to Juniper's planted feet.
import { figure, place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, glow, cobble, cobbles, grassTuft, duckPrints, puddle, drawPuddle, wadeRings, drawStage, PUDDLE_STAGES } from '../../src/scenery/index.mjs';
import { blob } from '../../src/scenery/shapes.mjs';
import { rng } from '../../src/core/rng.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';
import { setting } from './common.mjs';
import { waterBox, bandClouds } from './p01_kit.mjs';

const MUD = { wet: '#5a3e2d', dark: '#46301f', mid: '#967253', shine: '#c9b49c' };

// The mud Bertram wades through: a dark churned wallow, its near lip in front of his legs,
// and the deep holes his trotters left on the way from the barn.
function wallow({ rx, ry, seed }) {
  const rnd = rng(seed, 'wallow');
  const back = [
    { name: 'soft', kind: 'mark', pts: blob(0, 0, rx * 1.16, ry * 1.3, { n: 14, wobble: 0.07, rnd }), fill: MUD.wet, opacity: 0.45, material: 'ground' },
    { name: 'pool', kind: 'mark', pts: blob(0, 0, rx, ry, { n: 14, wobble: 0.06, rnd }), fill: MUD.dark, opacity: 0.92, material: 'ground' },
    { name: 'gleam', kind: 'mark', pts: blob(-rx * 0.5, ry * 0.42, rx * 0.26, ry * 0.1, { n: 8, wobble: 0.05, rnd }), fill: MUD.shine, opacity: 0.5, material: 'wet' },
    { name: 'gleam2', kind: 'mark', pts: blob(rx * 0.34, ry * 0.6, rx * 0.2, ry * 0.07, { n: 8, wobble: 0.05, rnd }), fill: MUD.shine, opacity: 0.4, material: 'wet' },
  ];
  return figure('wallow', back);
}
function squelch({ xs, r, seed }) {
  // a ring of pushed-up mud and a few flying clods round each leg, at the mud's surface
  const rnd = rng(seed, 'squelch');
  const parts = [];
  xs.forEach((x, i) => {
    parts.push({ name: `ring${i}`, kind: 'mark', pts: blob(x, 0, r, r * 0.3, { n: 9, wobble: 0.12, rnd }), fill: MUD.wet, opacity: 0.95, material: 'ground' });
    parts.push({ name: `lip${i}`, kind: 'line', pts: [[x - r * 0.8, r * 0.1], [x, r * 0.3], [x + r * 0.8, r * 0.1]], color: MUD.shine, width: Math.max(2, r * 0.07), taper: [1, 1], opacity: 0.55, material: 'wet' });
    for (let k = 0; k < 3; k++) {
      const a = rnd.range(-2.7, -0.45), d = r * rnd.range(1.1, 1.9), s = r * rnd.range(0.1, 0.2);
      parts.push({ name: `clod${i}_${k}`, pts: blob(x + Math.cos(a) * d, Math.sin(a) * d * 0.7, s, s * 0.8, { n: 6, wobble: 0.15, rnd }), fill: MUD.wet, width: 0.5, shade: 0.3, material: 'ground' });
    }
  });
  return figure('squelch', parts);
}
function holes({ path, count, size, squash, seed }) {
  const rnd = rng(seed, 'holes');
  const parts = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count, n = path.length - 1, k = Math.min(n - 1, Math.floor(t * n)), u = t * n - k;
    const x = path[k][0] + (path[k + 1][0] - path[k][0]) * u + (i % 2 ? 1 : -1) * size * 0.9, y = path[k][1] + (path[k + 1][1] - path[k][1]) * u + rnd.range(-3, 3);
    const s = size * (0.55 + 0.45 * t);
    parts.push({ name: `hole${i}`, kind: 'mark', pts: blob(x, y, s, s * squash * 1.6, { n: 8, wobble: 0.1, rnd }), fill: MUD.dark, opacity: 0.8, material: 'ground' });
    parts.push({ name: `wink${i}`, kind: 'mark', pts: blob(x - s * 0.15, y + s * squash * 0.5, s * 0.5, s * squash * 0.4, { n: 6, wobble: 0.1, rnd }), fill: MUD.shine, opacity: 0.4, material: 'wet' });
  }
  return figure('holes', parts);
}

export default async function p02({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'whiteGlow';
  const J = { x: 1990, y: 1214 };
  const B = { x: 916, y: 1046 };
  const { W, H, pg, stage, cam, at, spot } = setting({ mood, view: 'usual', words: 'top', seed, wet: 0.9,
    clear: [{ cx: J.x, cy: J.y - 170, rx: 150, ry: 110 }] });
  const P = stage.puddle;

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.55, 0.89],
    build: ({ draw, doc }) => {
      const afterSky = [
        // the sun, hidden: a white glow low at the right, under the words
        draw(place(glow({ r: 330, mood, n: 5, spread: 2.4, opacity: 0.6 }), { x: 2520, y: 760 })),
        ...bandClouds({ draw, mood, opacity: 0.26 }),
      ];
      const clouds = [
        place(cloud({ w: 700, h: 120, seed: 21, mood, edge: 8 }), { x: 2460, y: 700 }),
        place(cloud({ w: 520, h: 96, seed: 22, mood }), { x: 1700, y: 640 }),
        place(cloud({ w: 380, h: 74, seed: 23, mood }), { x: 2940, y: 600 }),
      ];
      clouds.forEach((c) => afterSky.push(draw(c)));
      const held = { mood, fill: '#f8f9f8', underFill: '#d5dbe3', under: 0.26 };
      const mirrored = [
        place(cloud({ w: 520, h: 100, seed: 21, ...held }), { x: 2560, y: 610 }),
        place(cloud({ w: 440, h: 90, seed: 22, ...held }), { x: 2180, y: 430 }),
      ];

      const jun = place(juniper({ pose: 'stand', expr: 'stubborn', facing: 'left', wade: 5, look: [-0.8, -0.1] }), { x: J.x, y: J.y, s: at(J.y) });
      pg.face('Juniper', jun);
      const ber = place(bertram({ pose: 'walk', phase: 0, expr: 'polite', facing: 'right', wade: 20, look: [0.9, 0.15], head: { dy: 22 }, mouth: { smile: 1 } }), { x: B.x, y: B.y, s: at(B.y) });
      pg.face('Bertram', ber);
      const u = at(B.y);

      const pud = place(puddle({ rx: P.rx, ry: P.ry, seed: 17, streaks: 5, wobble: 0.022, ...PUDDLE_STAGES.rim }), { x: P.cx, y: P.cy });
      pg.key('the puddle', waterBox(pud));
      const best = drawPuddle({ doc, draw }, pud, { sky: stage.sky, horizon: stage.top, clouds: mirrored, figures: [jun],
        over: [place(wadeRings({ rx: 84, squash: cam.squash(J.y), seed: 3 }), { x: J.x, y: J.y })] });

      // Clementine, a little nearer: out from under the hollyhocks and onto the first cobbles
      const c = spot(-2010, 1990);
      const stone = place(cobble({ w: 330, squash: 0.3, seed: 8 }), { x: c.x, y: c.y, s: c.s / 2.1 });
      const clem = place(clementine({ pose: 'glide', expr: 'calm', facing: 'right' }), { x: stone.anchors.top[0], y: stone.anchors.top[1], s: c.s * 1.3 });
      pg.face('Clementine', clem);

      const door = stage.way[0];
      const extras = [
        { y: 900, fig: duckPrints({ count: 9, size: 36, gauge: 17, squash: cam.squash(1000), seed: 5, opacity: 0.4, path: stage.way.slice(1).map(([x, y]) => [x + 14, y + 4]) }) },
        { y: 901, fig: holes({ path: [[door[0] + 20, door[1] + 26], [door[0] + 120, 930], [B.x - 330, 990]], count: 7, size: 20, squash: 0.2, seed: 6 }) },
        { y: c.y - 2, fig: stone },
        { y: c.y, fig: clem },
        { y: B.y - 60, fig: place(wallow({ rx: 520, ry: 76, seed: 3 }), { x: B.x + 20, y: B.y + 4 }) },
        { y: B.y, fig: ber },
        { y: B.y + 1, fig: place(squelch({ xs: [-150 * u, -52 * u, 104 * u, 152 * u], r: 34 * u, seed: 4 }), { x: B.x, y: B.y + 2 }) },
        { y: P.cy - P.ry, markup: best },
        { y: J.y, fig: jun },
        { y: 1330, fig: place(cobbles({ count: 6, spread: 140, squash: cam.squash(1345), seed: 24, size: [22, 40] }), { x: 1180, y: 1440, s: cam.scale(1440) * 0.8 }) },
        ...[[2950, 1486, 120, 41], [1700, 1500, 90, 42], [2130, 1498, 70, 43], [960, 1492, 76, 45]].map(([x, y, hh, sd]) => ({ y: 1502, fig: place(grassTuft({ h: hh, blades: 7, seed: sd, tone: -1 }), { x, y }) })),
      ];
      return drawStage({ draw }, stage, { extras, afterSky });
    },
  }));
}
