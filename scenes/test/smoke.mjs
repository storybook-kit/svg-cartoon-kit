// Pipeline smoke test: one blob figure with a reflection, in any style.
import { ellipsePts } from '../../src/core/geom.mjs';
import { figure, place, reflect } from '../../src/figure.mjs';
import { compose, loadStyle } from '../../src/compose.mjs';

export default async function smoke({ style = 'debug', w = 1200, h = 600 } = {}) {
  const blob = figure('blob', [
    { name: 'body', pts: ellipsePts(0, -40, 50, 40, 12), fill: '#f5d33c' },
    { name: 'belly', pts: ellipsePts(10, -25, 30, 22, 12), fill: '#fbeaa0', clip: 'body' },
    { name: 'eye', kind: 'mark', pts: ellipsePts(20, -55, 5, 6, 8), fill: '#111' },
    { name: 'smile', kind: 'line', pts: [[5, -40], [20, -34], [34, -40]], width: 3 },
  ], { contact: { cx: 0, cy: 0, rx: 45, ry: 8 } });
  return compose({
    style: await loadStyle(style), w, h, seed: 3, background: '#cfe3ee',
    build: ({ draw }) => { const f = place(blob, { x: 600, y: 380, s: 2.5 }); return [draw(reflect(f, 380), { reflected: true }), draw(f)]; },
  });
}
