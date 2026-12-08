// PUDDLE-04: Sprig. Nearly midday: more blue than grey, the sun glowing behind one last thin
// cloud at the far right, the light brighter and warmer. Left page: Sprig fluttering down from
// the barn eaves in a busy whirl of wings, beak open, in a tearing hurry. Right page: Juniper,
// Bertram and Fennel round the puddle, chests out, all claiming it at once. The puddle is
// smaller again: only big enough for Juniper and Fennel together, with a broad band of drying
// mud round it. Clementine is beside the apple tree's roots, under the rope swing. The eye
// follows Sprig's dive down toward the little shining water.
import { figure, place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, glow, drawPuddle, wadeRings, drawStage } from '../../src/scenery/index.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';
import { setting } from './common.mjs';
import { SUN, WET, ROUTE, bestPuddle, boxOf, bandClouds, farClementine, foreground, airShadow } from './p03_kit.mjs';

export default async function p04({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'nearlyMidday';
  const J = { x: 1835, y: 1252 }, B = { x: 2020, y: 978 }, F = { x: 2420, y: 1330 }, S = { x: 1130, y: 1160, s: 2.4 };
  const { W, H, pg, stage, cam, at, spot } = setting({ mood, view: 'usual', words: 'top', seed, wet: WET[4] });

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.47, 0.88],
    build: ({ draw, doc }) => {
      // the words band: more blue than grey, one thin soft bank left over
      const afterSky = bandClouds({ draw, mood, opacity: 0.2, spots: [[560, 330, 1150, 120, 31]] });
      // the sun glowing behind one last thin cloud
      afterSky.push(draw(place(glow({ r: 250, mood, n: 5, spread: 2.3, opacity: 0.7 }), { x: SUN.x, y: SUN.y + 20 })));
      afterSky.push(draw(place(glow({ r: 96, color: '#fffbe0', n: 2, spread: 1.5, opacity: 0.9 }), { x: SUN.x, y: SUN.y + 20 })));
      const clouds = [
        place(cloud({ w: 400, h: 74, seed: 19, mood, edge: 7, opacity: 0.9, under: 0.2 }), { x: SUN.x - 10, y: SUN.y + 78 }),
        place(cloud({ w: 430, h: 92, seed: 12, mood }), { x: 1700, y: 650 }),
      ];
      clouds.forEach((c) => afterSky.push(draw(c)));
      const held = { mood, under: 0.2 };
      const mirrored = [place(cloud({ w: 300, h: 70, seed: 12, ...held }), { x: 2120, y: 612 })];

      // the three at the puddle, chests out
      const ber = place(bertram({ pose: 'stand', expr: 'stubborn', facing: 'left', look: [-0.8, -0.5] }), { x: B.x, y: B.y, s: at(B.y) });
      pg.face('Bertram', ber);
      const jun = place(juniper({ pose: 'stand', expr: 'stubborn', facing: 'right', wade: 4, chest: 1, look: [0.2, -0.8] }), { x: J.x, y: J.y, s: at(J.y) });
      pg.face('Juniper', jun);
      const fen = place(fennel({ pose: 'sit', expr: 'stubborn', facing: 'left', look: [-0.6, -0.7] }), { x: F.x, y: F.y, s: at(F.y) });
      pg.face('Fennel', fen);

      // Sprig, coming down in a whirl
      const spr = place(sprig({ pose: 'flutter', expr: 'chirpy', facing: 'right', beak: { open: 1 }, lift: 0 }), { x: S.x, y: S.y, s: S.s, rot: 14 });
      pg.face('Sprig', spr);
      // the hurry he is in: a few quick strokes of air behind him
      const whirl = figure('whirl', [0, 1, 2].map((i) => {
        const x0 = S.x - 250 + i * 34, y0 = S.y - 300 + i * 52, l = 120 - i * 22;
        return { name: `w${i}`, kind: 'line', pts: [[x0, y0], [x0 + l * 0.5, y0 + l * 0.36], [x0 + l, y0 + l * 0.62]], color: '#fff8ea', width: 9 - i * 2, taper: [1, 0.3], opacity: 0.7 };
      }));

      // the puddle: only big enough for Juniper and Fennel together
      const pud = bestPuddle(stage, 'pair', { streaks: 3, sparkles: 3 });
      pg.key('the puddle', boxOf(pud, 'water'));
      const best = drawPuddle({ doc, draw }, pud, { sky: stage.sky, horizon: stage.top, clouds: mirrored,
        figures: [{ fig: jun, waterY: J.y - 30 }],
        over: [place(wadeRings({ rx: 90, squash: cam.squash(J.y), seed: 3 }), { x: J.x, y: J.y })] });

      // Clementine, beside the roots of the apple tree, under the rope swing
      const clem = farClementine(spot, ROUTE.swing[0] + 110, ROUTE.swing[1] - 20);
      pg.face('Clementine', clem);

      const extras = [
        { y: clem.ground[1], fig: clem },
        { y: B.y, fig: ber },
        { y: B.y + 1, markup: best },
        { y: J.y, fig: jun },
        { y: F.y, fig: fen },
        { y: 1399, fig: airShadow({ x: S.x + 60, y: S.y + 120, rx: 120, ry: 22, opacity: 0.16 }) },
        { y: 1400, fig: whirl },
        { y: 1401, fig: spr },
        ...foreground(cam, { tufts: [[2950, 1486, 120, 41], [1730, 1500, 90, 42], [2230, 1498, 70, 43], [1010, 1494, 76, 45]], stones: { x: 2700, y: 1456, seed: 24 } }),
      ];
      return drawStage({ draw }, stage, { extras, afterSky });
    },
  }));
}
