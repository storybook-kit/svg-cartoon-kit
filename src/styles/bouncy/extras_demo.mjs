// A demonstration page for the bouncy style's expressive extras (accent flicks, motion
// arcs, outlined splash droplets), each turned on per figure through draw(fig, { extras }).
// Render it like any scene:
//   node bin/render.mjs src/styles/bouncy/extras_demo.mjs --out out/styles/bouncy --name extras_demo
// Bottom row: Juniper joyful (accents), jumping (motion arcs and accents on one side),
// splashing (droplets), surprised with no extras for comparison, Bertram surprised (accents).
// Top row: Fennel hopping and Juniper surprised (both 'auto'), Juniper walking (two motion
// arcs), Bertram jumping (motion arcs and accents).
import { place } from '../../figure.mjs';
import { compose, loadStyle } from '../../compose.mjs';
import { el } from '../../core/svg.mjs';
import { juniper } from '../../../cast/puddle/juniper.mjs';
import { bertram } from '../../../cast/puddle/bertram.mjs';
import { fennel } from '../../../cast/puddle/fennel.mjs';

export default async function extrasDemo({ style = 'bouncy', w = 3000, h = 1500 } = {}) {
  const k = w / 3000, s = 2.7 * k, y = h * 0.86, y2 = h * 0.43;
  return compose({
    style: await loadStyle(style), w, h, seed: 5, background: '#f6f1e7',
    build: ({ draw }) => [
      el('rect', { x: 0, y: y - 30 * k, width: w, height: h - y + 30 * k, fill: '#ebe3d2' }),
      draw(place(bertram({ expr: 'surprised', facing: 'left' }), { x: w * 0.84, y, s: s * 0.56 }), { extras: { accents: true } }),
      draw(place(bertram({ pose: 'jump', expr: 'eager', facing: 'left' }), { x: w * 0.76, y: y2 + 10 * k, s: s * 0.44 }), { extras: { motion: true, accents: { sides: 'front' } } }),
      draw(place(juniper({ expr: 'joyful' }), { x: w * 0.08, y, s }), { extras: { accents: true } }),
      draw(place(juniper({ pose: 'jump', expr: 'joyful' }), { x: w * 0.23, y, s }), { extras: { motion: true, accents: { sides: 'back' } } }),
      draw(place(juniper({ pose: 'splash', expr: 'joyful', wade: 5 }), { x: w * 0.41, y, s }), { extras: { splash: { n: 9 } } }),
      draw(place(juniper({ expr: 'surprised', facing: 'left' }), { x: w * 0.58, y, s })),
      draw(place(fennel({ pose: 'hop', expr: 'cheerful' }), { x: w * 0.12, y: y2 + 60 * k, s }), { extras: 'auto' }),
      draw(place(juniper({ expr: 'surprised' }), { x: w * 0.34, y: y2 + 120 * k, s }), { extras: 'auto' }),
      draw(place(juniper({ pose: 'walk', phase: 1, expr: 'proud', facing: 'left' }), { x: w * 0.54, y: y2 + 120 * k, s }), { extras: { motion: { n: 2 } } }),
    ],
  });
}
