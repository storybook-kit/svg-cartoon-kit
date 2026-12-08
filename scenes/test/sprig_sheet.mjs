// Sprig's model sheet: every pose and expression, both facings. No lettering.
import { sheet } from '../../src/rig/sheet.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';

export const CELLS = [
  { expr: 'chirpy' }, { expr: 'sad' }, { expr: 'fluffed' }, { expr: 'shouting' }, { pose: 'flutter' }, { pose: 'flap', expr: 'shouting' },
  { pose: 'bathe' }, { pose: 'flap' }, { pose: 'bathe', wade: 12 }, { facing: 'left' }, { facing: 'left', pose: 'flutter' }, { facing: 'left', expr: 'fluffed' },
];

export const THUMB_S = 1.9;
export const THUMB_BASE = 0.88;
export const thumbCells = () => CELLS.map((c) => ({ fig: sprig(c) }));

export default async function sprigSheet({ style = 'debug', w = 3000, cols = 6 } = {}) {
  const k = w / 3000;
  return sheet({ style, w, cols, cellH: 560 * k, s: 3.3 * k, baseline: 0.88, cells: thumbCells() });
}
