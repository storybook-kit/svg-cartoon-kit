// PUDDLE-06: Where did it go? Early afternoon, the same hot blue sky and bright sun, the yard
// steaming dry. The four stand round the place where the puddle was, staring down, dismayed:
// Juniper with her tuft drooping and eyes big, Bertram's snout lowered to the ground, Fennel's
// mouth closed for once, Sprig with feathers flat. Where the water was there is only a dark
// damp patch, already paling and cracking at its edges, with no shine and no reflection. The
// patch is on the right page, Juniper and Bertram to its left, Fennel and Sprig to its right.
// Clementine is a few snail-lengths behind Bertram, unseen, eye-stalks up. The eye goes to
// the empty patch.
import { figure, place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { sun, drawStage } from '../../src/scenery/index.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';
import { setting } from './common.mjs';
import { SUN, WET, bestPuddle, boxOf, poolOf, foreground, NEAR } from './p03_kit.mjs';

// Wisps of steam rising off the drying mud: pale wavering strokes. spots: [[x, y, h], ...]
function steam(spots) {
  return figure('steam', spots.map(([x, y, h], i) => {
    const pts = Array.from({ length: 6 }, (_, j) => { const t = j / 5; return [x + Math.sin(t * 5.2 + i * 1.7) * h * 0.09 * (0.4 + t), y - h * t]; });
    return { name: `wisp${i}`, kind: 'line', pts, color: '#fff6e6', width: h * 0.11, taper: [0.8, 1], opacity: 0.25, material: 'sky' };
  }));
}

export default async function p06({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'midday';
  const J = { x: 1716, y: 1322 }, B = { x: 806, y: 1100 }, F = { x: 2560, y: 1338 }, S = { x: 2664, y: 1196 }, C = { x: 330, y: 1066 };
  const { W, H, pg, stage, cam, at } = setting({ mood, view: 'usual', words: 'top', seed, wet: WET[6] });

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.52, 0.86],
    build: ({ draw }) => {
      const afterSky = [draw(place(sun({ r: 62, rays: 12, mood, halo: 1.9, seed: 3 }), { x: SUN.x - 70, y: SUN.y + 4 }))];

      const ber = place(bertram({ pose: 'stand', expr: 'dismayed', facing: 'right' }), { x: B.x, y: B.y, s: at(B.y) });
      pg.face('Bertram', ber);
      const jun = place(juniper({ pose: 'stand', expr: 'dismayed', facing: 'right', look: [0.45, 0.85] }), { x: J.x, y: J.y, s: at(J.y) });
      pg.face('Juniper', jun);
      const fen = place(fennel({ pose: 'sit', expr: 'dismayed', facing: 'left', mouth: { open: 0, smile: -0.9 }, look: [-0.5, 0.7] }), { x: F.x, y: F.y, s: at(F.y) });
      pg.face('Fennel', fen);
      const spr = place(sprig({ pose: 'perch', expr: 'sad', facing: 'left' }), { x: S.x, y: S.y, s: at(S.y) });
      pg.face('Sprig', spr);

      // where the puddle was: a damp patch, paling and cracking at its edges
      const pud = bestPuddle(stage, 'damp');
      pg.key('the patch', boxOf(pud, 'damp'));
      const patch = poolOf(pud, 'damp');

      // Clementine, a few snail-lengths behind Bertram, unseen
      const clem = place(clementine({ pose: 'alert', expr: 'calm', facing: 'right' }), { x: C.x, y: C.y, s: at(C.y) * NEAR });
      pg.face('Clementine', clem);

      const extras = [
        { y: C.y, fig: clem },
        { y: stage.puddle.cy - stage.puddle.ry, fig: pud },
        { y: patch.cy, fig: steam([[patch.cx - 170, patch.cy - 34, 180], [patch.cx - 40, patch.cy - 60, 250], [patch.cx + 150, patch.cy - 40, 210], [patch.cx + 290, patch.cy + 10, 150]]) },
        { y: B.y, fig: ber },
        { y: S.y, fig: spr },
        { y: J.y, fig: jun },
        { y: F.y, fig: fen },
        ...foreground(cam, { tufts: [[2950, 1486, 120, 41], [1500, 1500, 90, 42], [2230, 1498, 70, 43], [1010, 1494, 76, 45]], stones: { x: 2760, y: 1460, seed: 24 } }),
      ];
      return drawStage({ draw }, stage, { extras, afterSky });
    },
  }));
}
