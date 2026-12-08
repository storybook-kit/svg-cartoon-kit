// PUDDLE cover: a wraparound. The front is the right half, its top 35 % kept calm for the title.
// Front: the best puddle, big, round and shining, holding the clouds; Juniper proud in its
// shallows, chest out, eyes closed, bill up, her reflection beneath her. Back (left half): the
// others on their way, each eyeing the puddle: Bertram squelching out from the barn, Fennel
// peeping up from the reeds at the pond's edge, Sprig on the barn eaves, and far behind them
// all a tiny Clementine setting off from under the hollyhocks.
import { place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, glow, cobbles, grassTuft, duckPrints, puddle, drawPuddle, wadeRings, eaveDrips, drawStage, PUDDLE_STAGES } from '../../src/scenery/index.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';
import { setting, PLAN } from './common.mjs';
import { waterBox, hollyhockSpot } from './p01_kit.mjs';

export default async function cover({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'greyMorning';
  const J = { x: 2300, y: 1196 };
  const B = { x: 880, y: 992 };
  // the apple tree a little lower still, so its crown stays under the title band (y 525)
  const { W, H, pg, stage, cam, at } = setting({ mood, view: 'usual', words: 'front-top', seed, wet: 1,
    plan: { tree: { ...PLAN.tree, height: 880 } },
    clear: [{ cx: J.x, cy: J.y - 180, rx: 160, ry: 120 }] });
  const P = stage.puddle;

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.45, 0.89],
    build: ({ draw, doc }) => {
      const afterSky = [
        // the back's sky may be livelier; the front's top band holds one broad pale bank only
        draw(place(cloud({ w: 1300, h: 140, seed: 32, soft: true, flat: true, opacity: 0.3, mood }), { x: 2280, y: 300 })),
        draw(place(cloud({ w: 1200, h: 150, seed: 31, soft: true, flat: true, opacity: 0.34, mood }), { x: 640, y: 300 })),
        draw(place(glow({ r: 300, color: '#fbfaf2', n: 4, spread: 2.2, opacity: 0.5 }), { x: 2330, y: 840 })),
      ];
      const clouds = [
        place(cloud({ w: 560, h: 104, seed: 12, mood }), { x: 1840, y: 716 }),
        place(cloud({ w: 500, h: 96, seed: 11, mood }), { x: 2760, y: 700 }),
        place(cloud({ w: 420, h: 84, seed: 14, mood }), { x: 1330, y: 640 }),
        place(cloud({ w: 600, h: 130, seed: 15, mood }), { x: 420, y: 430 }),
      ];
      clouds.forEach((c) => afterSky.push(draw(c)));
      const held = { mood, fill: '#f7f8f8', underFill: '#d3d9e2', under: 0.28 };
      const mirrored = [
        place(cloud({ w: 520, h: 110, seed: 12, ...held }), { x: 1960, y: 640 }),
        place(cloud({ w: 460, h: 100, seed: 11, ...held }), { x: 2720, y: 600 }),
        place(cloud({ w: 560, h: 110, seed: 13, ...held }), { x: 2000, y: 400 }),
      ];

      const jun = place(juniper({ pose: 'stand', expr: 'proud', facing: 'right', wade: 5 }), { x: J.x, y: J.y, s: at(J.y) });
      pg.face('Juniper', jun);
      const ber = place(bertram({ pose: 'walk', phase: 0, expr: 'eager', facing: 'right', wade: 14, look: [0.9, 0.2] }), { x: B.x, y: B.y, s: at(B.y) });
      pg.face('Bertram', ber);
      const hide = stage.anchors.pondHide;
      const F = { x: hide[0] + 20, y: hide[1] - 6 };
      const fen = place(fennel({ pose: 'sit', expr: 'cheerful', facing: 'right', look: [0.9, -0.3] }), { x: F.x, y: F.y, s: at(F.y) });
      pg.face('Fennel', fen);
      const perch = stage.anchors.perch;
      const spr = place(sprig({ pose: 'perch', expr: 'chirpy', facing: 'right' }), { x: perch[0], y: perch[1] + 2, s: at(stage.items.find((i) => i.name === 'barn').y) * 1.5 });
      pg.face('Sprig', spr);
      const c = hollyhockSpot(stage);
      const clem = place(clementine({ pose: 'glide', expr: 'calm', facing: 'right' }), { x: c.x, y: c.y + 6, s: c.s * 1.5 });
      pg.face('Clementine', clem);

      const pud = place(puddle({ rx: P.rx, ry: P.ry, seed: 17, streaks: 5, sparkles: 3, wobble: 0.022, ...PUDDLE_STAGES.full }), { x: P.cx, y: P.cy });
      pg.key('the puddle', waterBox(pud));
      const best = drawPuddle({ doc, draw }, pud, { sky: stage.sky, horizon: stage.top, clouds: mirrored, figures: [jun],
        over: [place(wadeRings({ rx: 84, squash: cam.squash(J.y), seed: 3 }), { x: J.x, y: J.y })] });

      const lesser = [[1180, 1120, 60, 62], [1470, 1350, 76, 61], [300, 1010, 40, 63]].map(([x, y, rx, sd]) => {
        const small = place(puddle({ rx, ry: cam.ry(rx, y) * 1.15, seed: sd, streaks: 1, sparkles: 0, wobble: 0.05 }), { x, y });
        return { y: y - 20, markup: drawPuddle({ doc, draw }, small, { sky: stage.sky, horizon: stage.top }) };
      });

      const extras = [
        { y: stage.anchors.eaveLeft[1] + 300, fig: eaveDrips({ x0: stage.anchors.eaveLeft[0] + 60, x1: stage.anchors.eaveRight[0] - 20, y: stage.anchors.eaveLeft[1], count: 10, fall: 250, seed: 4 }) },
        { y: stage.anchors.eaveLeft[1] + 301, fig: spr },
        { y: 900, fig: duckPrints({ count: 9, size: 36, gauge: 17, squash: cam.squash(1000), seed: 5, opacity: 0.6, path: stage.way.slice(1).map(([x, y]) => [x + 14, y + 4]) }) },
        ...lesser,
        { y: c.y + 2, fig: clem },
        { y: B.y, fig: ber },
        { y: P.cy - P.ry, markup: best },
        { y: J.y, fig: jun },
        { y: H + 2, fig: fen },
        { y: 1330, fig: place(cobbles({ count: 6, spread: 140, squash: cam.squash(1345), seed: 24, size: [22, 40] }), { x: 1180, y: 1440, s: cam.scale(1440) * 0.8 }) },
        ...[[2950, 1486, 120, 41], [1700, 1500, 90, 42], [2130, 1498, 70, 43], [960, 1492, 76, 45]].map(([x, y, hh, sd]) => ({ y: 1502, fig: place(grassTuft({ h: hh, blades: 7, seed: sd, tone: -1 }), { x, y }) })),
      ];
      return drawStage({ draw }, stage, { extras, afterSky });
    },
  }));
}
