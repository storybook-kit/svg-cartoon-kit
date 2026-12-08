// PUDDLE-03: Fennel. Late morning: the clouds are parting, the first patch of blue opens over
// the right page, and the cloud in front of the sun shines with a silver edge at the far right.
// Left page: Fennel mid-hop up from the reedy edge of the pond, mouth wide in song, the reeds
// bending to it. Right page: Juniper and Bertram at the puddle, both turned to the newcomer,
// both stubborn. The puddle is clearly smaller: Bertram could only just fit, the ring of dark
// wet mud is wider, with a paler drying edge. Clementine is past the end of the barn wall,
// on the way to the hay bales. The eye goes from Fennel's open mouth to the shrinking water.
import { place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { cloud, glow, puddle, drawPuddle, wadeRings, drawStage } from '../../src/scenery/index.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { setting } from './common.mjs';
import { SUN, WET, bestPuddle, boxOf, bandClouds, farClementine, foreground, airShadow, partsFrom } from './p03_kit.mjs';

export default async function p03({ style = 'bouncy', seed = 7 } = {}) {
  const mood = 'firstBlue';
  const J = { x: 2445, y: 1226 }, B = { x: 2082, y: 1022 }, F = { x: 700, y: 1392 };
  const { W, H, pg, stage, cam, at, spot } = setting({ mood, view: 'usual', words: 'top', seed, wet: WET[3],
    // the reeds bend away from the song, most beside the singer
    show: { pondBend: (t) => -0.1 - 0.34 * Math.sin(Math.PI * Math.min(1, t * 1.1)) },
    clear: [{ cx: F.x + 30, cy: F.y - 190, rx: 200, ry: 150 }] });

  return pg.stamp(compose({
    style: await loadStyle(style), w: W, h: H, seed, light: [0.45, 0.89],
    build: ({ draw, doc }) => {
      // the words band: soft cloud still over the left page, open blue over the right
      const afterSky = bandClouds({ draw, mood, opacity: 0.27, fill: '#eef1f3', spots: [[420, 310, 1400, 150, 31], [960, 430, 1250, 120, 33]] });
      // the hidden sun: a glow, and in front of it a grey cloud with a bright silver edge
      afterSky.push(draw(place(glow({ r: 250, mood, n: 4, spread: 2.1, opacity: 0.5 }), { x: SUN.x, y: SUN.y + 50 })));
      const clouds = [
        place(cloud({ w: 520, h: 150, seed: 15, mood, edge: 13, edgeSide: 0 }), { x: SUN.x - 60, y: SUN.y + 112 }),
        place(cloud({ w: 560, h: 116, seed: 12, mood }), { x: 1700, y: 668 }),
        place(cloud({ w: 380, h: 84, seed: 14, mood, fill: '#eef1f3' }), { x: 2200, y: 600 }),
      ];
      clouds.forEach((c) => afterSky.push(draw(c)));
      const held = { mood, fill: '#f1f3f5', underFill: '#c3ccd8', under: 0.28 };
      const mirrored = [place(cloud({ w: 420, h: 96, seed: 12, ...held }), { x: 2470, y: 640 })];

      // Bertram behind the water and Juniper in it, both turned to the newcomer
      const ber = place(bertram({ pose: 'stand', expr: 'stubborn', facing: 'left', look: [-0.9, 0.35] }), { x: B.x, y: B.y, s: at(B.y) });
      pg.face('Bertram', ber);
      const jun = place(juniper({ pose: 'stand', expr: 'stubborn', facing: 'left', wade: 5, look: [-0.9, 0.1] }), { x: J.x, y: J.y, s: at(J.y) });
      pg.face('Juniper', jun);

      // the puddle: Bertram could only just fit
      const pud = bestPuddle(stage, 'bertram', { streaks: 4 });
      pg.key('the puddle', boxOf(pud, 'water'));
      const best = drawPuddle({ doc, draw }, pud, { sky: stage.sky, horizon: stage.top, clouds: mirrored, figures: [{ fig: ber, opacity: 0.3 }, { fig: partsFrom(ber, 'earFar'), opacity: 0.85 }, { fig: jun, waterY: J.y - 32 }],
        over: [place(wadeRings({ rx: 92, squash: cam.squash(J.y), seed: 3 }), { x: J.x, y: J.y })] });

      // Fennel, mid-hop up from the pond, singing
      const fen = place(fennel({ pose: 'hop', expr: 'sing', facing: 'right', lift: 74, tilt: -30, sac: 0.35, armNear: { x: 17, y: 5, rel: true }, armFar: { x: 24, y: 1, rel: true } }), { x: F.x, y: F.y, s: at(F.y) });
      pg.face('Fennel', fen);

      // Clementine, past the end of the barn wall, on the way to the bales
      const clem = farClementine(spot, -520, 2600);
      pg.face('Clementine', clem);

      // one last small puddle elsewhere, nearly gone
      const small = place(puddle({ rx: 74, ry: cam.ry(74, 1330) * 1.15, seed: 61, streaks: 1, sparkles: 0, wobble: 0.05, level: 0.7 }), { x: 1250, y: 1330 });

      const extras = [
        { y: clem.ground[1], fig: clem },
        { y: 1310, markup: drawPuddle({ doc, draw }, small, { sky: stage.sky, horizon: stage.top }) },
        { y: B.y, fig: ber },
        { y: B.y + 1, markup: best },
        { y: J.y, fig: jun },
        { y: F.y - 2, fig: airShadow({ x: F.x - 20, y: F.y + 6, rx: 78, ry: 17 }) },
        { y: F.y, fig: fen },
        ...foreground(cam, { tufts: [[2950, 1486, 120, 41], [1730, 1500, 90, 42], [2330, 1498, 70, 43], [1010, 1494, 76, 45]], stones: { x: 2620, y: 1452, seed: 24 } }),
      ];
      return drawStage({ draw }, stage, { extras, afterSky });
    },
  }));
}
