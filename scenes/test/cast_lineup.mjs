// The five animals at true relative scale: every figure placed with the same
// `s` on one ground line, smallest to biggest. Juniper is as tall as Bertram's
// snout is long.
import { place } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';
import { el } from '../../src/core/svg.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';

export default async function castLineup({ style = 'debug', w = 3000, h = 1500 } = {}) {
  const s = (w / 3000) * 2.6, y = h * 0.84;
  return compose({
    style: await loadStyle(style), w, h, seed: 5, background: '#f6f1e7',
    build: ({ draw }) => [
      el('rect', { x: 0, y, width: w, height: h - y, fill: '#ebe3d2' }),
      draw(place(bertram({ expr: 'polite', facing: 'left' }), { x: w * 0.74, y, s })),
      draw(place(juniper({ expr: 'proud', facing: 'right' }), { x: w * 0.42, y, s })),
      draw(place(sprig({ facing: 'right' }), { x: w * 0.29, y, s })),
      draw(place(fennel({ facing: 'right', expr: 'sing' }), { x: w * 0.17, y, s })),
      draw(place(clementine({ facing: 'right', expr: 'kind' }), { x: w * 0.06, y, s })),
    ],
  });
}
