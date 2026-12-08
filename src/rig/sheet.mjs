// Model sheets: figures in a grid on plain paper, no lettering. A cell is
// { fig, s, ox } with fig a local (unplaced) figure; `s` overrides the sheet's
// scale, `k` multiplies it (a figure too wide for its cell), `ox` shifts the
// figure sideways by local units to centre it in its cell.
import { place } from '../figure.mjs';
import { compose, loadStyle } from '../compose.mjs';
import { el } from '../core/svg.mjs';

export async function sheet({ style = 'debug', cells, cols = 6, w = 3000, cellH = 520, s = 3, baseline = 0.86, seed = 11, background = '#f6f1e7', panel = '#efe8da' }) {
  const rows = Math.ceil(cells.length / cols);
  const cw = w / cols;
  return compose({
    style: await loadStyle(style), w, h: rows * cellH, seed, background,
    build: ({ draw }) => cells.map((c, i) => {
      if (!c) return '';
      const col = i % cols, row = Math.floor(i / cols);
      const x = (col + 0.5) * cw + (c.ox || 0) * (c.s ?? s) * (c.k ?? 1), y = (row + (c.baseline ?? baseline)) * cellH;
      const tile = (col + row) % 2 ? el('rect', { x: col * cw, y: row * cellH, width: cw, height: cellH, fill: panel }) : '';
      return tile + draw(place(c.fig, { x, y, s: (c.s ?? s) * (c.k ?? 1) }));
    }),
  });
}
