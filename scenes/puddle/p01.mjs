// PUDDLE-01: the biggest, roundest, shiniest puddle. Early morning just after the rain.
// Left page: the barn, the hollyhocks, rain dripping from the eaves, and at the very foot of
// the hollyhocks a tiny Clementine setting off. Right page: the best puddle at its fullest,
// Juniper just landed in its shallows, joyful, a crown of droplets flying, her reflection
// beneath her. The eye goes to Juniper's splash.
import { place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, glow, cobbles, grassTuft, duckPrints, puddle, drawPuddle, wadeRings, splash, eaveDrips, drawStage, PUDDLE_STAGES } from '../../src/scenery/index.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';
import { setting } from './common.mjs';
import { waterBox, bandClouds, hollyhockSpot } from './p01_kit.mjs';

export default async function p01({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'greyMorning';
  const J = { x: 2270, y: 1200 };
  const { W, H, pg, stage, cam, at } = setting({ mood, view: 'usual', words: 'top', seed, wet: 1,
    clear: [{ cx: J.x, cy: J.y - 190, rx: 170, ry: 120 }] });
  const P = stage.puddle;

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.45, 0.89],
    build: ({ draw, doc }) => {
      const afterSky = bandClouds({ draw, mood });
      // where the grey is breaking: a pale silver light low over the right page
      afterSky.push(draw(place(glow({ r: 300, color: '#fbfaf2', n: 4, spread: 2.2, opacity: 0.5 }), { x: 2330, y: 830 })));
      // the grey breaking into pale silver: low clouds, well under the words
      const clouds = [
        place(cloud({ w: 640, h: 120, seed: 12, mood }), { x: 1790, y: 660 }),
        place(cloud({ w: 520, h: 104, seed: 11, mood }), { x: 2700, y: 640 }),
        place(cloud({ w: 420, h: 84, seed: 14, mood }), { x: 1260, y: 610 }),
      ];
      clouds.forEach((c) => afterSky.push(draw(c)));
      const held = { mood, fill: '#f7f8f8', underFill: '#d3d9e2', under: 0.28 };
      const mirrored = [
        place(cloud({ w: 520, h: 110, seed: 12, ...held }), { x: 1960, y: 640 }),
        place(cloud({ w: 420, h: 96, seed: 11, ...held }), { x: 2700, y: 590 }),
        place(cloud({ w: 560, h: 110, seed: 13, ...held }), { x: 2560, y: 420 }),
      ];

      // Juniper, just landed
      const jun = place(juniper({ pose: 'splash', expr: 'joyful', facing: 'left', wade: 7 }), { x: J.x, y: J.y, s: at(J.y) });
      pg.face('Juniper', jun);
      const sq = cam.squash(J.y);
      const crownBack = place(splash({ r: 300, count: 22, squash: sq, fan: 176, seed: 5 }), { x: J.x, y: J.y - 6 });
      const crownFront = place(splash({ r: 96, count: 0, squash: sq, fan: 130, seed: 9 }), { x: J.x + 4, y: J.y + 14 });
      pg.key('the splash', [J.x - 300, J.y - 340, J.x + 300, J.y + 40]);

      const pud = place(puddle({ rx: P.rx, ry: P.ry, seed: 17, streaks: 5, wobble: 0.022, ...PUDDLE_STAGES.full }), { x: P.cx, y: P.cy });
      pg.key('the puddle', waterBox(pud));
      const best = drawPuddle({ doc, draw }, pud, { sky: stage.sky, horizon: stage.top, clouds: mirrored, figures: [jun],
        over: [place(wadeRings({ rx: 150, squash: sq, count: 3, seed: 3 }), { x: J.x, y: J.y })] });

      // Clementine, tiny, at the very foot of the hollyhocks, just setting off
      const c = hollyhockSpot(stage);
      const clem = place(clementine({ pose: 'glide', expr: 'calm', facing: 'right' }), { x: c.x, y: c.y + 6, s: c.s * 1.5 });
      pg.face('Clementine', clem);

      const lesser = [[1150, 930, 44, 62], [1420, 1330, 70, 61]].map(([x, y, rx, sd]) => {
        const small = place(puddle({ rx, ry: cam.ry(rx, y) * 1.15, seed: sd, streaks: 1, sparkles: 0, wobble: 0.05 }), { x, y });
        return { y: y - 20, markup: drawPuddle({ doc, draw }, small, { sky: stage.sky, horizon: stage.top }) };
      });

      const extras = [
        { y: stage.anchors.eaveLeft[1] + 400, fig: eaveDrips({ x0: stage.anchors.eaveLeft[0] + 60, x1: stage.anchors.eaveRight[0] - 20, y: stage.anchors.eaveLeft[1], count: 11, fall: 270, seed: 4 }) },
        { y: 900, fig: duckPrints({ count: 9, size: 36, gauge: 17, squash: cam.squash(1000), seed: 5, opacity: 0.6, path: stage.way.slice(1).map(([x, y]) => [x + 14, y + 4]) }) },
        ...lesser,
        { y: c.y + 2, fig: clem },
        { y: P.cy - P.ry, markup: best },
        { y: J.y - 1, fig: crownBack },
        { y: J.y, fig: jun },
        { y: J.y + 1, fig: crownFront },
        { y: 1330, fig: place(cobbles({ count: 6, spread: 140, squash: cam.squash(1345), seed: 24, size: [22, 40] }), { x: 1180, y: 1440, s: cam.scale(1440) * 0.8 }) },
        ...[[2950, 1486, 120, 41], [1700, 1500, 90, 42], [2130, 1498, 70, 43], [960, 1492, 76, 45]].map(([x, y, hh, sd]) => ({ y: 1502, fig: place(grassTuft({ h: hh, blades: 7, seed: sd, tone: -1 }), { x, y }) })),
      ];
      return drawStage({ draw }, stage, { extras, afterSky });
    },
  }));
}
