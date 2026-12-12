// Test scene: a big puddle in the farmyard, the grey morning after the rain. One example tortoise
// rests in its shallows, another walks out from the barn side, both reflected. The yard is staged
// by farmyard() from the usual side: barn and hollyhocks along the left, the pond's reeds in the
// near left corner, round bales beyond the barn wall, the apple tree and the trough by the fence,
// the puddle toward the right.
//
// Layout (3000 x 1500, a 2:1 spread):
//   the words' calm area   the top band of both pages, y 0..450: sky and two pale cloud banks
//   the fold strip         x 1380..1620: sky, hills, fence, mud and water only
//   the focal point        the wading tortoise and its reflection on the right page, x about 2060,
//                          on the light of the puddle (the lightest large shape, set in the darkest mud)
//   margins                faces and the puddle's rim at least 60 px inside every edge
//
// Options: style (any module in src/styles), guides (true draws the layout lines).
import { figure, place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, cobbles, grassTuft, puddle, drawPuddle, wadeRings, eaveDrips, farmyard, drawStage } from '../../src/scenery/index.mjs';
import { tortoise } from '../../cast/example/tortoise.mjs';

const W = 3000, H = 1500;

export const LAYOUT = {
  calm: { x: 0, y: 0, w: W, h: 450 },
  fold: { x: 1380, y: 0, w: 240, h: H },
  margin: 60,
  wading: { x: 2060, y: 1152 },
  walking: { x: 820, y: 1090 },
};

export default async function yardScene({ style = 'debug', guides = false, seed = 7 } = {}) {
  const L = LAYOUT;
  const mood = 'greyMorning';
  const stage = farmyard({ w: W, h: H, view: 'usual', mood, seed, wet: 1, clear: [{ cx: L.wading.x, cy: L.wading.y - 120, rx: 170, ry: 90 }] });
  const cam = stage.cam;
  const CAST = 4.2; // page px per cast unit at the puddle's middle
  const at = (y) => CAST * cam.scale(y);

  return compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.45, 0.89],
    build: ({ draw, doc }) => {
      // sky: calm in the top band (two broad pale banks), the clouds proper keep low
      const afterSky = [
        draw(place(cloud({ w: 1250, h: 150, seed: 31, soft: true, flat: true, opacity: 0.42, mood }), { x: 640, y: 330 })),
        draw(place(cloud({ w: 1050, h: 130, seed: 32, soft: true, flat: true, opacity: 0.42, mood }), { x: 2330, y: 250 })),
      ];
      const clouds = [
        place(cloud({ w: 600, h: 124, seed: 12, mood }), { x: 1640, y: 640 }),
        place(cloud({ w: 520, h: 110, seed: 11, mood }), { x: 2790, y: 600 }),
        place(cloud({ w: 400, h: 86, seed: 14, mood }), { x: 1330, y: 560 }),
      ];
      clouds.forEach((c) => afterSky.push(draw(c)));
      // what the puddle holds: the low cloud by the fold, and one from higher up, above
      // the top of the page. Both a little paler than in the sky, so the water stays calm.
      const held = { mood, fill: '#f7f8f8', underFill: '#d3d9e2', under: 0.28 };
      const mirrored = [
        place(cloud({ w: 600, h: 124, seed: 12, ...held }), { x: 1640, y: 640 }),
        place(cloud({ w: 620, h: 116, seed: 13, ...held }), { x: 1560, y: 436 }),
      ];

      // the two tortoises
      const j = L.wading, b = L.walking;
      const jun = place(tortoise({ pose: 'rest', expr: 'pleased', facing: 'left', wade: 3 }), { x: j.x, y: j.y, s: at(j.y) });
      const ber = place(tortoise({ pose: 'walk', phase: 1, expr: 'curious', facing: 'right' }), { x: b.x, y: b.y, s: at(b.y) });

      // the big puddle, holding the sky, the clouds and both tortoises
      const P = stage.puddle;
      const pud = place(puddle({ rx: P.rx, ry: P.ry, seed: 17, streaks: 5, wobble: 0.022 }), { x: P.cx, y: P.cy });
      const best = drawPuddle({ doc, draw }, pud, { sky: stage.sky, horizon: stage.top, clouds: mirrored, figures: [ber, jun],
        over: [place(wadeRings({ rx: 120, squash: cam.squash(j.y), seed: 3 }), { x: j.x, y: j.y })] });
      // lesser puddles around it
      const lesser = [[2830, 1310, 86, 61], [1196, 912, 40, 62], [2772, 1010, 36, 63]].map(([x, y, rx, sd]) => {
        const small = place(puddle({ rx, ry: cam.ry(rx, y) * 1.15, seed: sd, streaks: 1, sparkles: 0, wobble: 0.05 }), { x, y });
        return { y: y - 20, markup: drawPuddle({ doc, draw }, small, { sky: stage.sky, horizon: stage.top }) };
      });

      const extras = [
        // rain still dripping from the eaves
        { y: stage.anchors.eaveLeft[1] + 400, fig: eaveDrips({ x0: stage.anchors.eaveLeft[0] + 60, x1: stage.anchors.eaveRight[0] - 20, y: stage.anchors.eaveLeft[1], count: 9, fall: 250, seed: 4 }) },
        ...lesser,
        { y: P.cy - P.ry, markup: best },
        { y: b.y, fig: ber },
        { y: j.y, fig: jun },
        // near things, darker, to frame the page
        { y: 1330, fig: place(cobbles({ count: 6, spread: 140, squash: cam.squash(1345), seed: 24, size: [22, 40] }), { x: 2520, y: 1470, s: cam.scale(1470) * 0.8 }) },
        ...[[2930, 1480, 120, 41], [2760, 1500, 90, 42], [2230, 1494, 70, 43], [3004, 1260, 80, 44], [960, 1492, 76, 45]].map(([x, y, hh, sd]) => ({ y: 1502, fig: place(grassTuft({ h: hh, blades: 7, seed: sd, tone: -1 }), { x, y }) })),
      ];
      const out = drawStage({ draw }, stage, { extras, afterSky });

      if (guides) {
        const line = (pts) => draw(figure('guide', [{ name: 'g', kind: 'line', pts, smooth: 0, color: '#e0206a', width: 3, taper: [0, 0] }]));
        out.push(line([[0, L.calm.h], [W, L.calm.h]]), line([[L.fold.x, 0], [L.fold.x, H]]), line([[L.fold.x + L.fold.w, 0], [L.fold.x + L.fold.w, H]]),
          line([[L.margin, L.margin], [W - L.margin, L.margin], [W - L.margin, H - L.margin], [L.margin, H - L.margin], [L.margin, L.margin]]));
      }
      return out;
    },
  });
}
