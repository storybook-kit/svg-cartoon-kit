// Bertram's model sheet: every expression, then every pose and both facings.
// No lettering. Reading order, five to a row:
//   row 1  content, polite, eager, sad, surprised
//   row 2  blissful, stubborn, shouting, dismayed, rain
//   row 3  walk 0, walk 1, walk 2 wading (polite), walk 3, sit
//   row 4  lie, roll facing right, jump, lie facing right (turned view), roll facing left
//   row 5  facing right: stand, walk, sit (all plain side views, a heart on that flank too), stubborn in the
//          turned view, and facing left in the turned view
import { sheet } from '../../src/rig/sheet.mjs';
import { bertram } from '../../cast/puddle/bertram.mjs';
import { figureBox } from '../../src/figure.mjs';

export const CELLS = [
  { expr: 'content' }, { expr: 'polite' }, { expr: 'eager' }, { expr: 'sad' }, { expr: 'surprised' },
  { expr: 'blissful' }, { expr: 'stubborn' }, { expr: 'shouting' }, { expr: 'dismayed' }, { expr: 'rain' },
  { pose: 'walk', phase: 0 }, { pose: 'walk', phase: 1, expr: 'eager' }, { pose: 'walk', phase: 2, expr: 'polite', wade: 38 }, { pose: 'walk', phase: 3 }, { pose: 'sit', expr: 'polite' },
  { pose: 'lie' }, { pose: 'roll', expr: 'blissful', facing: 'right' }, { pose: 'jump', expr: 'eager' }, { pose: 'lie', expr: 'sad', facing: 'right', view: 'turned' }, { pose: 'roll', expr: 'blissful', facing: 'left' },
  { facing: 'right' }, { facing: 'right', pose: 'walk', phase: 0, expr: 'polite' }, { facing: 'right', pose: 'sit', expr: 'eager' }, { facing: 'right', expr: 'stubborn', view: 'turned' }, { facing: 'left', view: 'turned', expr: 'surprised' },
];

export const THUMB_S = 0.425;
// he is longer in front of his ground point than behind it: centre him in the cell
const cell = (c) => { const fig = bertram(c); const b = figureBox(fig); return { fig, ox: -(b.x0 + b.x1) / 2 }; };
export const THUMB_BASE = 0.86;
export const thumbCells = () => CELLS.map(cell);

export default async function bertramSheet({ style = 'debug', w = 3000, cols = 5, only = '' } = {}) {
  const pick = only === '' ? CELLS : String(only).split('+').map((i) => CELLS[+i]);
  const n = Math.min(cols, pick.length);
  const k = (w / 3000) * (5 / n);
  return sheet({ style, w, cols: n, cellH: 520 * k, s: 0.8 * k, baseline: 0.9, cells: pick.map(cell) });
}
