// PUDDLE-09: the rain comes back. Evening, a warm silvery rain in fine light streaks, the clouds
// lit from beneath by a low golden glow. The yard is dotted with shining puddles; the best
// puddle is back at its fullest on the right page, rain rings spreading across it. All five
// stand round its rim, dripping: Juniper at the near edge, chest puffed, eyes wide, taking a big
// breath; Bertram at the left edge, Fennel on the near rim, Sprig at the right, all turned to her. Clementine has a tiny puddle just her size.
// The eye goes to Juniper, set against the light of the water.
import { place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, grassTuft, puddle, drawPuddle, puddleField, rainRings, drawStage, PUDDLE_STAGES } from '../../src/scenery/index.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';
import { setting } from './common.mjs';
import { boxOf, bandClouds, rainBelow, drips } from './p07_kit.mjs';

export default async function p09({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'eveningRain';
  const J = { x: 2000, y: 1368 }, B = { x: 968, y: 1112 }, F = { x: 2340, y: 1394 }, S = { x: 2800, y: 1322 }, C = { x: 1690, y: 1438 };
  const SNAIL_PUDDLE = { x: 1912, y: 1440, rx: 110 };
  const { W, H, pg, stage, cam, at } = setting({ mood, view: 'usual', words: 'top', seed, wet: 1,
    band: { height: 120, opacity: 0.55 },
    clear: [{ cx: J.x, cy: J.y - 150, rx: 160, ry: 170 }] });
  const P = stage.puddle;
  const CLEM = 1.3; // the book's rule: Clementine is drawn at 1.3 x at(y) where she shares the space with the others

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.45, 0.89],
    build: ({ draw, doc }) => {
      const afterSky = bandClouds({ draw, mood, opacity: 0.3, spots: [[640, 340, 1500, 170, 31], [2300, 240, 1500, 150, 32]] });
      // rain clouds, lit from beneath
      const clouds = [
        place(cloud({ w: 760, h: 150, seed: 51, mood, under: 0.42 }), { x: 1700, y: 680 }),
        place(cloud({ w: 640, h: 130, seed: 52, mood, under: 0.42 }), { x: 2640, y: 650 }),
        place(cloud({ w: 520, h: 100, seed: 53, mood, under: 0.45 }), { x: 2200, y: 790 }),
        place(cloud({ w: 460, h: 90, seed: 54, mood, under: 0.45 }), { x: 1330, y: 800 }),
        place(cloud({ w: 420, h: 84, seed: 55, mood, under: 0.45 }), { x: 2930, y: 810 }),
      ];
      clouds.forEach((c) => afterSky.push(draw(c)));

      const jun = place(juniper({ pose: 'stand', expr: 'breath', facing: 'right' }), { x: J.x, y: J.y, s: at(J.y) });
      const ber = place(bertram({ pose: 'stand', expr: 'surprised', facing: 'right', look: [0.9, 0.5], mouth: { open: 0.12, smile: -0.9 }, brows: { tilt: 20, raise: 12 }, ears: { perk: 0, droop: 30 }, head: { dx: -20, dy: 0, pitch: 7 } }), { x: B.x, y: B.y, s: at(B.y) });
      const fen = place(fennel({ pose: 'sit', expr: 'cheerful', facing: 'left', look: [-0.9, -0.1], mouth: { open: 0.2, smile: -0.5 }, eyes: { size: 1.12, lidTop: [0, 0], lidBot: [0, 0], closed: null, glint: 1.2 }, blush: 0.3 }), { x: F.x, y: F.y, s: at(F.y) });
      const spr = place(sprig({ pose: 'perch', expr: 'sad', facing: 'left', head: { tilt: 2, dy: 1 } }), { x: S.x, y: S.y, s: at(S.y) });
      const clem = place(clementine({ pose: 'alert', expr: 'calm', facing: 'right', look: [0.7, -0.5] }), { x: C.x, y: C.y, s: at(C.y) * CLEM });
      pg.face('Juniper', jun); pg.face('Bertram', ber); pg.face('Fennel', fen); pg.face('Sprig', spr); pg.face('Clementine', clem);

      // wet through: drips falling from chins, bills, tails and feathers
      const u = (fig, dx, dy, s) => [fig.ground[0] + dx * fig.unit, fig.ground[1] + dy * fig.unit, s * fig.unit];
      const wet = drips({ spots: [
        u(ber, 262, -128, 7), u(ber, 150, -44, 6), u(ber, -60, -30, 6), u(ber, -262, -150, 6), u(ber, 30, -40, 5),
        u(jun, 34, -52, 4.6), u(jun, -34, -12, 4), u(jun, 30, -8, 3.6),
        u(fen, -30, -8, 3.6), u(fen, 28, -6, 3.2),
        u(spr, -42, -44, 4), u(spr, 46, -6, 3.6), u(spr, 8, -4, 3.2),
        u(clem, 30, -6, 3), u(clem, -8, -44, 2.6),
      ] });

      // the best puddle, full again, holding the evening sky and the rain's rings
      const pud = place(puddle({ rx: P.rx, ry: P.ry, seed: 17, streaks: 5, wobble: 0.022, ...PUDDLE_STAGES.full }), { x: P.cx, y: P.cy });
      pg.key('the puddle', boxOf(pud, 'water'));
      const best = drawPuddle({ doc, draw }, pud, { sky: stage.sky, horizon: stage.top, clouds, figures: [spr, fen, jun],
        over: [place(rainRings({ rx: P.rx * 0.92, ry: P.ry * 0.9, count: 9, seed: 6, size: [0.07, 0.16] }), { x: P.cx, y: P.cy })] });

      // puddles everywhere, and one just right for a snail
      const field = puddleField({ w: W, h: H, top: stage.top + 30, plane: cam, count: 30, size: [30, 150], seed: 12, rings: true,
        include: [SNAIL_PUDDLE],
        clear: [{ cx: P.cx, cy: P.cy, rx: P.rx * 1.12, ry: P.ry * 1.25 }, { cx: 150, cy: 1420, rx: 470, ry: 230 },
          { cx: B.x, cy: B.y, rx: 460, ry: 44 }, { cx: F.x, cy: F.y, rx: 80, ry: 30 }, { cx: C.x, cy: C.y, rx: 110, ry: 26 }, { cx: J.x, cy: J.y, rx: 90, ry: 30 }] });
      const lesser = field.flatMap((f) => [
        { y: f.ground[1] - 30, markup: drawPuddle({ doc, draw }, f, { sky: stage.sky, horizon: stage.top, clouds }) },
        f.rings && { y: f.ground[1] - 29, fig: f.rings },
      ]);

      const extras = [
        ...lesser,
        { y: P.cy - P.ry, markup: best },
        { y: B.y, fig: ber },
        { y: F.y, fig: fen },
        { y: S.y, fig: spr },
        { y: J.y, fig: jun },
        { y: C.y, fig: clem },
        { y: 1499, fig: wet },
        ...[[2960, 1490, 110, 41], [2150, 1500, 80, 42], [1010, 1496, 76, 45]].map(([x, y, hh, sd]) => ({ y: 1502, fig: place(grassTuft({ h: hh, blades: 7, seed: sd, tone: -1 }), { x, y }) })),
      ];
      const out = drawStage({ draw }, stage, { extras, afterSky });
      // the rain: fine and light, and none of it in the words band
      out.push(draw(rainBelow({ w: W, h: H, seed: 3, count: 260, angle: 10, len: [44, 100], width: 2.4, opacity: 0.6, mood, from: 520, fade: 260, keep: pg.record().keys.filter((k) => k.kind === 'face').map((k) => k.box) })));
      return out;
    },
  }));
}
