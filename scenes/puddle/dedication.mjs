// PUDDLE dedication: a small spot picture on open paper, on the right page. One round puddle
// holding the reflection of a single soft cloud, a little trail of webbed duckling footprints
// leading up to its edge, and Clementine on the far side, looking into it. The words sit above
// the spot picture, on flat paper.
import { figure, place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, vignette, grassTuft, duckPrints, puddle, drawPuddle } from '../../src/scenery/index.mjs';
import palette from '../../cast/puddle/palette.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';
import { setting } from './common.mjs';
import { waterBox } from './p01_kit.mjs';

export const WORDS = { x0: 1700, y0: 240, x1: 2800, y1: 760 };

export default async function dedication({ style = 'bouncy', seed = 7 } = {}) {
  const { W, H, pg } = setting({ yard: false, words: WORDS });
  const P = { cx: 2250, cy: 1130, rx: 340, ry: 108 };
  const U = 3.3; // page px per cast unit: the spot picture is drawn close in

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.45, 0.89],
    build: ({ draw, doc }) => {
      const paper = figure('paper', [{ name: 'paper', kind: 'mark', pts: [[0, 0], [W, 0], [W, H], [0, H]], smooth: 0, fill: palette.paper }]);
      const ground = place(vignette({ rx: 640, ry: 200, seed: 3 }), { x: P.cx - 20, y: P.cy + 24 });

      const pud = place(puddle({ rx: P.rx, ry: P.ry, seed: 17, streaks: 2, sparkles: 1, wobble: 0.03, tint: 0.1,
        sky: ['#e9eef2', '#b7c7d6'] }), { x: P.cx, y: P.cy });
      pg.key('the puddle', waterBox(pud));

      // Clementine on the far side, looking in
      const clem = place(clementine({ pose: 'waterward', expr: 'kind', facing: 'left' }), { x: P.cx + 190, y: P.cy - P.ry * 1.1, s: U });
      pg.face('Clementine', clem);

      // the single soft cloud the water holds: it floats above the top of the picture, so only
      // its reflection is seen
      const held = place(cloud({ w: 300, h: 84, seed: 14, flat: false, under: 0, fill: '#ffffff' }), { x: P.cx - 90, y: P.cy - 170 });
      const water = drawPuddle({ doc, draw }, pud, { figures: [{ fig: held, waterY: P.cy - 78, opacity: 0.92 }, { fig: clem, waterY: P.cy - P.ry * 0.98 }] });

      // where a duckling waddled up to the edge
      const prints = place(duckPrints({ count: 7, size: 40, gauge: 20, squash: 0.36, seed: 5, opacity: 0.6,
        path: [[0, 0], [150, -40], [270, -58], [372, -60]] }), { x: P.cx - 590, y: P.cy + 150 });

      return [
        draw(paper), draw(ground), draw(prints), water, draw(clem),
        draw(place(grassTuft({ h: 62, blades: 6, seed: 41 }), { x: P.cx + 430, y: P.cy + 70 })),
        draw(place(grassTuft({ h: 44, blades: 5, seed: 42 }), { x: P.cx - 450, y: P.cy - 36 })),
      ];
    },
  }));
}
