// PUDDLE-07: Clementine arrives. Early afternoon, still sunny, one small soft cloud at the left.
// The one view from the other side of the patch, low, down near Clementine's eye level: the
// southern fence and the hills close the yard, the pond lies across it on the right.
// Left page: the dry cracked patch with the four sitting sadly round it. Right page foreground:
// Clementine at the edge of the dry mud, calm and kind, looking up at her friends.
// The eye goes from the sad faces on the left to Clementine on the right.
import { place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, cobbles, grassTuft, puddle, drawStage, PUDDLE_STAGES } from '../../src/scenery/index.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';
import { setting, BED } from './common.mjs';
import { boxOf, strayPlates } from './p07_kit.mjs';

export default async function p07({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'midday';
  // the patch as the low camera sees it: the bed's far rim, middle and near rim projected
  const PATCH = { cx: 760, cy: 1034, rx: 500, ry: 94 };
  const B = { x: 345, y: 948 }, S = { x: 1278, y: 1046 }, J = { x: 966, y: 1080 }, F = { x: 300, y: 1140 };
  const C = { x: 1960, y: 1404 };
  const { W, H, pg, stage, cam, at } = setting({ mood, view: 'reverse', words: 'top', seed, wet: 0,
    eye: 860, height: 150, f: 1400, z: BED.z + 1280, x: -167, path: false,
    clear: [PATCH, { cx: C.x, cy: C.y - 60, rx: 420, ry: 160 }] });

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.45, 0.89],
    build: ({ draw }) => {
      // one small soft cloud has drifted into the blue at the left
      const afterSky = [draw(place(cloud({ w: 420, h: 120, seed: 21, mood, under: 0.26 }), { x: 1010, y: 660 }))];

      const patch = place(puddle({ rx: PATCH.rx, ry: PATCH.ry, seed: 17, wobble: 0.022, plateCount: 30, ...PUDDLE_STAGES.cracked }), { x: PATCH.cx, y: PATCH.cy });
      pg.key('the cracked patch', boxOf(patch, 'bed'));

      const ber = place(bertram({ pose: 'lie', expr: 'sad', facing: 'right' }), { x: B.x, y: B.y, s: at(B.y) });
      const spr = place(sprig({ pose: 'perch', expr: 'fluffed', facing: 'right' }), { x: S.x, y: S.y, s: at(S.y) });
      const jun = place(juniper({ pose: 'sit', expr: 'sad', facing: 'right', look: [0.5, 0.6] }), { x: J.x, y: J.y, s: at(J.y) });
      const fen = place(fennel({ pose: 'slump', expr: 'sad', facing: 'right' }), { x: F.x, y: F.y, s: at(F.y) });
      const clem = place(clementine({ pose: 'alert', expr: 'kind', facing: 'left', look: [-0.6, -0.5] }), { x: C.x, y: C.y, s: at(C.y) });
      pg.face('Bertram', ber); pg.face('Sprig', spr); pg.face('Juniper', jun); pg.face('Fennel', fen); pg.face('Clementine', clem);

      const extras = [
        { y: PATCH.cy - PATCH.ry - 60, fig: patch },
        { y: PATCH.cy - PATCH.ry - 59, fig: strayPlates({ seed: 5, squash: cam.squash, spots: [[1196, 1134, 30], [1262, 1118, 24], [1150, 1160, 26], [1240, 1168, 32], [1320, 1150, 22], [1330, 1204, 26], [1420, 1186, 16]] }) },
        { y: B.y, fig: ber },
        { y: S.y, fig: spr },
        { y: J.y, fig: jun },
        { y: F.y, fig: fen },
        { y: C.y, fig: clem },
        { y: 1300, fig: place(cobbles({ count: 5, spread: 150, squash: cam.squash(1320), seed: 24, size: [26, 46] }), { x: 2760, y: 1330 }) },
        ...[[2960, 1490, 150, 41], [1640, 1500, 110, 42], [60, 1496, 130, 45], [1040, 1500, 90, 46]].map(([x, y, hh, sd]) => ({ y: 1502, fig: place(grassTuft({ h: hh, blades: 7, seed: sd, tone: -1 }), { x, y }) })),
      ];
      return drawStage({ draw }, stage, { extras, afterSky });
    },
  }));
}
