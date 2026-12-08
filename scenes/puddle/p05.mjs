// PUDDLE-05: Mine, mine, mine. Midday: the sun has burst out from behind its cloud, high and
// round at the far right; a hot, clear sky, the light strong and golden. All four stand nose
// to beak in a noisy ring, heads up, eyes squeezed shut, mouths wide, feet planted: Juniper
// and Bertram on the left page, Fennel and Sprig on the right. Between their feet, low in the
// picture, the puddle has shrunk to a small thin pool no bigger than Juniper, ringed by a wide
// stretch of drying, paling mud. Nobody is looking at it. Clementine is by the tin trough.
// The eye goes from the shouting faces down to the little puddle at their feet.
import { figure, place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { sun, drawPuddle, drawStage } from '../../src/scenery/index.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';
import { setting } from './common.mjs';
import { SUN, WET, ROUTE, bestPuddle, boxOf, farClementine, foreground, NEAR } from './p03_kit.mjs';

// Short strokes flying from a shouting mouth: the noise. from: [x, y]; dir: degrees (0 right, -90 up).
function shout(name, [x, y], dir, r, color = '#ffffff') {
  const parts = [-26, 0, 26].map((d, i) => {
    const a = ((dir + d) * Math.PI) / 180, r0 = r * 0.55, r1 = r * (d ? 0.92 : 1.1);
    return { name: `${name}${i}`, kind: 'line', pts: [[x + Math.cos(a) * r0, y + Math.sin(a) * r0], [x + Math.cos(a) * r1, y + Math.sin(a) * r1]], color, width: r * 0.085, taper: [0.2, 0.8], opacity: 0.85 };
  });
  return figure(name, parts);
}

export default async function p05({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'midday';
  // a tight ring round the fold: every face sits just outside the strip, facing across it
  const J = { y: 1304 }, B = { x: 975, y: 992 }, F = { y: 1236 }, S = { y: 1142 };
  const LEFT = 1368, RIGHT = 1632; // the nearest a face box may come to the fold from either page
  // On this page the bed's deepest point lies nearer the fold and the foot of the page (page px
  // from the bed's centre), so the last pool sits between their feet.
  const POOL_SINK = [-600, 75];
  const { W, H, pg, stage, cam, at, spot } = setting({ mood, view: 'usual', words: 'top', seed, wet: WET[5] });

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.5, 0.87],
    build: ({ draw, doc }) => {
      // the sun, out at last: the words sit on clear blue
      const afterSky = [draw(place(sun({ r: 62, rays: 12, mood, halo: 1.9, seed: 3 }), { x: SUN.x, y: SUN.y }))];

      const ber = place(bertram({ pose: 'stand', expr: 'shouting', facing: 'right', mouth: { open: 1, smile: -0.55 }, brows: { tilt: -30, raise: -2 } }), { x: B.x, y: B.y, s: at(B.y) });
      pg.face('Bertram', ber);
      // x that brings a figure's face box (half-width hw cast units round its head) up to the fold
      const beside = (fig, hw, y, side) => (side < 0 ? LEFT - (fig.anchors.head[0] + hw) * at(y) : RIGHT - (fig.anchors.head[0] - hw) * at(y));
      const junFig = juniper({ pose: 'stand', expr: 'shouting', facing: 'right' });
      J.x = beside(junFig, 34, J.y, -1);
      const jun = place(junFig, { x: J.x, y: J.y, s: at(J.y) });
      pg.face('Juniper', jun);
      const fenFig = fennel({ pose: 'sit', expr: 'shouting', facing: 'left' });
      F.x = beside(fenFig, 22, F.y, 1);
      const fen = place(fenFig, { x: F.x, y: F.y, s: at(F.y) });
      pg.face('Fennel', fen);
      const sprFig = sprig({ pose: 'perch', expr: 'shouting', facing: 'left' });
      S.x = beside(sprFig, 22, S.y, 1) + 96;
      const spr = place(sprFig, { x: S.x, y: S.y, s: at(S.y) });
      pg.face('Sprig', spr);

      // the pool: no bigger than Juniper, and nobody looking
      const pud = bestPuddle(stage, 'juniper', { streaks: 2, sparkles: 2, sink: POOL_SINK });
      pg.key('the puddle', boxOf(pud, 'water'));
      const best = drawPuddle({ doc, draw }, pud, { sky: stage.sky, horizon: stage.top });

      // Clementine, by the tin trough
      const clem = farClementine(spot, ROUTE.trough[0] - 60, ROUTE.trough[1] - 60, NEAR);
      pg.face('Clementine', clem);

      const mouth = (f, k) => f.anchors[k];
      const extras = [
        { y: clem.ground[1], fig: clem },
        { y: stage.puddle.cy - stage.puddle.ry, markup: best },
        { y: B.y, fig: ber },
        { y: S.y, fig: spr },
        { y: J.y, fig: jun },
        { y: F.y, fig: fen },
        { y: 1490, fig: shout('sj', mouth(jun, 'billTip'), -38, 120) },
        { y: 1490, fig: shout('sb', mouth(ber, 'snout'), -30, 150) },
        { y: 1490, fig: shout('sf', mouth(fen, 'mouth'), -140, 84) },
        { y: 1490, fig: shout('ss', mouth(spr, 'beak'), -150, 96) },
        ...foreground(cam, { tufts: [[2950, 1486, 120, 41], [1730, 1500, 90, 42], [2420, 1498, 70, 43], [1010, 1494, 76, 45]], stones: { x: 2700, y: 1456, seed: 24 } }),
      ];
      return drawStage({ draw }, stage, { extras, afterSky });
    },
  }));
}
