// PUDDLE-10: our puddle. Evening, the rain easing to its last few drops, a sunset glow of pink
// and gold breaking under the clouds. Seen closer in than PUDDLE-09: the best puddle fills the
// lower half of both pages and all five are in it. Left page: Bertram rolling on his back,
// beaming, and Juniper mid-splash with her wings flung up. Right page: Fennel mid-hop, Sprig
// bathing in a fan of droplets, and Clementine on her floating leaf in the foreground, looking
// at the sky in the water. The eye goes from the splash on the left to Clementine on the right.
import { place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, sun, glow, drops, puddle, drawPuddle, wadeRings, splash, drawStage, PUDDLE_STAGES } from '../../src/scenery/index.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';
import { setting, BED } from './common.mjs';
import { bandClouds } from './p07_kit.mjs';

export default async function p10({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'sunset';
  // closer in: the camera has walked up to the puddle and crouched, so the rain-swollen water
  // lies across both pages while the barn, the tree and the fence keep their distance
  const { W, H, pg, stage, cam, at } = setting({ mood, view: 'usual', words: 'top', seed, wet: 1,
    eye: 784, height: 330, f: 1881, z: 226, x: BED.x + 77, plan: { puddle: { x: BED.x, z: BED.z, rx: 919 } },
    band: { height: 150, opacity: 0.6 }, path: false });
  const P = stage.puddle;
  const CLEM = 1.3; // the book's rule: Clementine is drawn at 1.3 x at(y) where she shares the space with the others
  const B = { x: 650, y: 1040 }, J = { x: 1136, y: 1356 }, F = { x: 1850, y: 1262 }, S = { x: 2470, y: 1150 }, C = { x: 2250, y: 1384 };

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.45, 0.89],
    build: ({ draw, doc }) => {
      const afterSky = bandClouds({ draw, mood, opacity: 0.3, spots: [[640, 330, 1500, 170, 31], [2320, 230, 1500, 150, 32]] });
      // the low sun breaking under the clouds
      const theSun = [place(glow({ r: 520, mood, opacity: 0.5 }), { x: 1830, y: stage.top + 10 }), place(sun({ r: 84, mood, halo: 2.6 }), { x: 1830, y: stage.top - 24 })];
      theSun.forEach((f) => afterSky.push(draw(f)));
      const clouds = [
        place(cloud({ w: 760, h: 140, seed: 61, mood, under: 0.45 }), { x: 2500, y: 700 }),
        place(cloud({ w: 620, h: 120, seed: 62, mood, under: 0.45 }), { x: 1500, y: 690 }),
        place(cloud({ w: 480, h: 90, seed: 63, mood, under: 0.5 }), { x: 2080, y: 790 }),
        place(cloud({ w: 420, h: 84, seed: 64, mood, under: 0.5 }), { x: 2900, y: 820 }),
      ];
      clouds.forEach((c) => afterSky.push(draw(c)));

      const sq = cam.squash;
      const ber = place(bertram({ pose: 'roll', expr: 'blissful', facing: 'left', wade: 16 }), { x: B.x, y: B.y, s: at(B.y) });
      const jun = place(juniper({ pose: 'splash', expr: 'joyful', facing: 'right', wade: 7 }), { x: J.x, y: J.y, s: at(J.y) });
      const fen = place(fennel({ pose: 'hop', expr: 'sing', facing: 'right', lift: 40 }), { x: F.x, y: F.y, s: at(F.y) });
      const spr = place(sprig({ pose: 'bathe', expr: 'chirpy', facing: 'left', wade: 8 }), { x: S.x, y: S.y, s: at(S.y) });
      const clem = place(clementine({ pose: 'leaf', expr: 'pleased', facing: 'left', nod: 26, eyes: { closed: null, lidTop: [0.3, 0.3] } }), { x: C.x, y: C.y, s: at(C.y) * CLEM });
      pg.face('Bertram', ber); pg.face('Juniper', jun); pg.face('Fennel', fen); pg.face('Sprig', spr); pg.face('Clementine', clem);
      const leafHalf = 72 * at(C.y) * CLEM;
      pg.key("Clementine's leaf", [C.x - leafHalf, C.y - 30, C.x + leafHalf, C.y + 34]);
      pg.key("Juniper's splash", [J.x - 240, J.y - 330, J.x + 240, J.y + 40]);

      const pud = place(puddle({ rx: P.rx, ry: P.ry, seed: 17, streaks: 7, sparkles: 3, wobble: 0.022, ...PUDDLE_STAGES.full }), { x: P.cx, y: P.cy });
      const best = drawPuddle({ doc, draw }, pud, { sky: stage.sky, horizon: stage.top, clouds: [...theSun, ...clouds], figures: [ber, spr, fen, jun, clem],
        over: [
          place(wadeRings({ rx: 520, squash: sq(B.y), count: 3, seed: 2 }), { x: B.x, y: B.y }),
          place(wadeRings({ rx: 190, squash: sq(J.y), count: 3, seed: 3 }), { x: J.x, y: J.y }),
          place(wadeRings({ rx: 150, squash: sq(S.y), count: 2, seed: 4 }), { x: S.x, y: S.y }),
          place(wadeRings({ rx: 90, squash: sq(F.y), count: 2, seed: 5 }), { x: F.x, y: F.y }),
        ] });

      const extras = [
        { y: P.cy - P.ry, markup: best },
        { y: B.y - 1, fig: place(splash({ r: 330, count: 16, squash: sq(B.y), fan: 170, seed: 11 }), { x: B.x - 40, y: B.y - 4 }) },
        { y: B.y, fig: ber },
        { y: B.y + 1, fig: place(splash({ r: 150, count: 6, squash: sq(B.y), fan: 150, seed: 12 }), { x: B.x + 300, y: B.y + 14 }) },
        { y: S.y - 1, fig: place(splash({ r: 210, count: 18, squash: sq(S.y), fan: 178, seed: 13 }), { x: S.x, y: S.y - 4 }) },
        { y: S.y, fig: spr },
        { y: F.y, fig: fen },
        { y: J.y - 1, fig: place(splash({ r: 240, count: 18, squash: sq(J.y), fan: 176, seed: 5 }), { x: J.x, y: J.y - 6 }) },
        { y: J.y, fig: jun },
        { y: J.y + 1, fig: place(splash({ r: 130, count: 7, squash: sq(J.y), fan: 150, seed: 9 }), { x: J.x + 6, y: J.y + 16 }) },
        { y: C.y, fig: clem },
      ];
      const out = drawStage({ draw }, stage, { extras, afterSky });
      // the last few drops, none in the words band
      out.push(draw(drops({ w: W, h: H, seed: 8, count: 26, size: 9, color: '#fbeee2', opacity: 0.8, keep: [[0, 0, W, 520]] })));
      return out;
    },
  }));
}
