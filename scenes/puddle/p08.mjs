// PUDDLE-08: calling the rain. Late afternoon, soft grey-white clouds rolling back in over the
// blue. Left page: Fennel singing by the reeds, Bertram wiggling his tail, Juniper stamping.
// Right page: the dry cracked patch, Sprig flapping hard on top of a hay bale that has come
// near, Clementine at rest on a flat cobble, watching the clouds. The eye goes up to the clouds.
import { place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, cobble, cobbles, grassTuft, puddle, roundBale, drawStage, PUDDLE_STAGES } from '../../src/scenery/index.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';
import { setting } from './common.mjs';
import { boxOf, bandClouds } from './p07_kit.mjs';

export default async function p08({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'gathering';
  const B = { x: 640, y: 1064 }, J = { x: 1190, y: 1330 }, F = { x: 850, y: 1372 };
  const BALE = { x: 2690, y: 1424 }, C = { x: 1790, y: 1440 };
  const { W, H, pg, stage, cam, at } = setting({ mood, view: 'usual', words: 'top', seed, wet: 0.12,
    clear: [{ cx: J.x, cy: J.y - 200, rx: 150, ry: 120 }, { cx: C.x, cy: C.y - 40, rx: 240, ry: 90 }] });
  const P = stage.puddle;
  const CLEM = 1.3; // the book's rule: Clementine is drawn at 1.3 x at(y) where she shares the space with the others

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.45, 0.89],
    build: ({ draw }) => {
      // the words band: broad pale banks; the clouds proper roll in beneath it
      const afterSky = bandClouds({ draw, mood, opacity: 0.2, spots: [[560, 330, 1400, 160, 31], [2300, 230, 1500, 150, 32]] });
      const clouds = [
        place(cloud({ w: 560, h: 130, seed: 44, mood }), { x: 2900, y: 672 }),
        place(cloud({ w: 620, h: 150, seed: 41, mood }), { x: 1640, y: 700 }),
        place(cloud({ w: 820, h: 200, seed: 42, mood }), { x: 2330, y: 760 }),
        place(cloud({ w: 520, h: 120, seed: 43, mood }), { x: 1480, y: 810 }),
        place(cloud({ w: 600, h: 130, seed: 45, mood }), { x: 2960, y: 820 }),
      ];
      clouds.forEach((c) => afterSky.push(draw(c)));

      const ber = place(bertram({ pose: 'stand', expr: 'rain', facing: 'right', tail: { wag: 34, curl: 1.25 }, ears: { back: 40 }, head: { dy: -8, pitch: 28, dx: -10 } }), { x: B.x, y: B.y, s: at(B.y) });
      const jun = place(juniper({ pose: 'stomp', expr: 'rain', facing: 'right' }), { x: J.x, y: J.y, s: at(J.y) });
      const fen = place(fennel({ pose: 'sit', expr: 'sing', facing: 'right' }), { x: F.x, y: F.y, s: at(F.y) });
      pg.face('Bertram', ber); pg.face('Juniper', jun); pg.face('Fennel', fen);

      const patch = place(puddle({ rx: P.rx, ry: P.ry, seed: 17, wobble: 0.022, plateCount: 30, ...PUDDLE_STAGES.cracked }), { x: P.cx, y: P.cy });
      pg.key('the cracked patch', boxOf(patch, 'bed'));

      const bs = cam.scale(BALE.y);
      const bale = place(roundBale({ r: 150 * bs, depth: 118 * bs, side: -1, seed: 9 }), { x: BALE.x, y: BALE.y });
      const top = bale.anchors.top;
      const spr = place(sprig({ pose: 'flap', expr: 'chirpy', facing: 'left', beak: { open: 0.7 } }), { x: top[0], y: top[1] + 6, s: at(BALE.y) });
      pg.face('Sprig', spr);

      const stone = place(cobble({ w: 236, squash: cam.squash(C.y), seed: 3 }), { x: C.x, y: C.y, s: cam.scale(C.y) });
      const seat = stone.anchors.top;
      const clem = place(clementine({ pose: 'skyward', expr: 'calm', facing: 'left' }), { x: seat[0], y: seat[1], s: at(C.y) * CLEM });
      pg.face('Clementine', clem);

      const extras = [
        { y: P.cy - P.ry, fig: patch },
        { y: B.y, fig: ber },
        { y: J.y, fig: jun },
        { y: F.y, fig: fen },
        { y: BALE.y, fig: bale },
        { y: BALE.y + 1, fig: spr },
        { y: C.y, fig: stone },
        { y: C.y + 1, fig: clem },
        { y: 1440, fig: place(cobbles({ count: 5, spread: 130, squash: cam.squash(1440), seed: 24, size: [22, 38] }), { x: 1380, y: 1466, s: cam.scale(1462) * 0.8 }) },
        ...[[2420, 1498, 84, 42], [1560, 1500, 70, 43], [640, 1496, 76, 45], [2985, 1490, 110, 41]].map(([x, y, hh, sd]) => ({ y: 1502, fig: place(grassTuft({ h: hh, blades: 7, seed: sd, tone: -1 }), { x, y }) })),
      ];
      return drawStage({ draw }, stage, { extras, afterSky });
    },
  }));
}
