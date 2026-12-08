// Clementine's model sheet: every pose and expression, both facings. No lettering.
import { sheet } from '../../src/rig/sheet.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';

export const CELLS = [
  { pose: 'glide' }, { pose: 'rest' }, { pose: 'alert' }, { pose: 'skyward' }, { pose: 'waterward' }, { pose: 'leaf' },
  { expr: 'calm', pose: 'rest' }, { expr: 'kind' }, { expr: 'pleased' }, { pose: 'skyward', expr: 'pleased' }, { facing: 'left', expr: 'kind' }, { facing: 'left', pose: 'leaf', expr: 'pleased' },
];

export const THUMB_S = 3.1;
export const THUMB_BASE = 0.84;
// on her leaf (twice her length) she is drawn smaller, so the whole leaf fits the cell
export const thumbCells = () => CELLS.map((c) => ({ fig: clementine(c), k: c.pose === 'leaf' ? 0.56 : 1 }));

export default async function clementineSheet({ style = 'debug', w = 3000, cols = 6 } = {}) {
  const k = w / 3000;
  return sheet({ style, w, cols, cellH: 440 * k, s: 5.2 * k, baseline: 0.84, cells: thumbCells() });
}
