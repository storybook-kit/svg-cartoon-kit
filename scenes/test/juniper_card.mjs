// The comparison card: the test character large, in three expressions that
// span her acting range (proud, stubborn, joyful mid-jump), on plain paper.
// At this size a style's line, shading and texture can be judged on a face.
import { place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { el } from '../../src/core/svg.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';

export default async function juniperCard({ style = 'debug', w = 2400, h = 1200 } = {}) {
  const s = (h / 1200) * 5.6, y = h * 0.9;
  const cast = [
    juniper({ expr: 'proud', facing: 'right' }),
    juniper({ pose: 'stand', expr: 'stubborn', facing: 'left' }),
    juniper({ pose: 'jump', expr: 'joyful', facing: 'right' }),
  ];
  return compose({
    style: await loadStyle(style), w, h, seed: 11, background: '#f6f1e7',
    build: ({ draw }) => [
      el('rect', { x: 0, y: y - h * 0.02, width: w, height: h - y + h * 0.02, fill: '#ece4d3' }),
      draw(place(cast[0], { x: w * 0.19, y, s })),
      draw(place(cast[1], { x: w * 0.5, y, s })),
      draw(place(cast[2], { x: w * 0.81, y: y - h * 0.02, s })),
    ],
  });
}
