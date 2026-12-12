// The comparison card: the example tortoise large, in three moments that span
// its range (walking calm, alert and curious, resting pleased), on plain paper.
// At this size a style's line, shading and texture can be judged on a face.
import { place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { el } from '../../src/core/svg.mjs';
import { tortoise } from '../../cast/example/tortoise.mjs';

export default async function tortoiseCard({ style = 'debug', w = 2400, h = 1200 } = {}) {
  const s = (h / 1200) * 7.5, y = h * 0.86;
  const cast = [
    tortoise({ pose: 'walk', phase: 1, expr: 'calm', facing: 'right' }),
    tortoise({ pose: 'alert', expr: 'curious', facing: 'left' }),
    tortoise({ pose: 'rest', expr: 'pleased', facing: 'right' }),
  ];
  return compose({
    style: await loadStyle(style), w, h, seed: 11, background: '#f6f1e7',
    build: ({ draw }) => [
      el('rect', { x: 0, y: y - h * 0.02, width: w, height: h - y + h * 0.02, fill: '#ece4d3' }),
      draw(place(cast[0], { x: w * 0.19, y, s })),
      draw(place(cast[1], { x: w * 0.5, y, s })),
      draw(place(cast[2], { x: w * 0.81, y, s })),
    ],
  });
}
