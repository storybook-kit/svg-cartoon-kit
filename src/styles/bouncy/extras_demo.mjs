// A demonstration page for the bouncy style's expressive extras (accent flicks, motion
// arcs, outlined splash droplets), each turned on per figure through draw(fig, { extras }).
// Render it like any scene:
//   node bin/render.mjs src/styles/bouncy/extras_demo.mjs --out out/styles/bouncy --name extras_demo
// Bottom row: the tortoise pleased (accents), walking (motion arcs and accents on one side),
// wading (droplets), surprised with no extras for comparison, and curious (accents).
// Top row: surprised and wading pleased (both 'auto'), walking left (two motion arcs),
// alert (motion arcs and accents on the front).
import { place } from '../../figure.mjs';
import { compose, loadStyle } from '../../compose.mjs';
import { el } from '../../core/svg.mjs';
import { tortoise } from '../../../cast/example/tortoise.mjs';

export default async function extrasDemo({ style = 'bouncy', w = 3000, h = 1500 } = {}) {
  const k = w / 3000, s = 5.4 * k, y = h * 0.86, y2 = h * 0.43;
  return compose({
    style: await loadStyle(style), w, h, seed: 5, background: '#f6f1e7',
    build: ({ draw }) => [
      el('rect', { x: 0, y: y - 30 * k, width: w, height: h - y + 30 * k, fill: '#ebe3d2' }),
      draw(place(tortoise({ expr: 'pleased' }), { x: w * 0.1, y, s }), { extras: { accents: true } }),
      draw(place(tortoise({ pose: 'walk', phase: 1 }), { x: w * 0.3, y, s }), { extras: { motion: true, accents: { sides: 'back' } } }),
      draw(place(tortoise({ pose: 'rest', expr: 'pleased', wade: 3 }), { x: w * 0.5, y, s }), { extras: { splash: { n: 9 } } }),
      draw(place(tortoise({ expr: 'surprised', facing: 'left' }), { x: w * 0.7, y, s })),
      draw(place(tortoise({ expr: 'curious', facing: 'left' }), { x: w * 0.89, y, s }), { extras: { accents: true } }),
      draw(place(tortoise({ expr: 'surprised' }), { x: w * 0.12, y: y2, s }), { extras: 'auto' }),
      draw(place(tortoise({ pose: 'rest', expr: 'pleased', wade: 3 }), { x: w * 0.36, y: y2, s }), { extras: 'auto' }),
      draw(place(tortoise({ pose: 'walk', phase: 3, facing: 'left' }), { x: w * 0.6, y: y2, s }), { extras: { motion: { n: 2 } } }),
      draw(place(tortoise({ pose: 'alert', expr: 'curious' }), { x: w * 0.84, y: y2, s }), { extras: { motion: true, accents: { sides: 'front' } } }),
    ],
  });
}
