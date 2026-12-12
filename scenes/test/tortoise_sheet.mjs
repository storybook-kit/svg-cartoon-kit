// The example tortoise's model sheet: every pose and expression, both facings. No lettering.
import { sheet } from '../../src/rig/sheet.mjs';
import { tortoise } from '../../cast/example/tortoise.mjs';

export const CELLS = [
  { pose: 'walk', phase: 0 }, { pose: 'walk', phase: 1 }, { pose: 'walk', phase: 2 }, { pose: 'rest' }, { pose: 'alert' }, { pose: 'tucked' },
  { expr: 'calm' }, { expr: 'curious' }, { expr: 'pleased' }, { pose: 'alert', expr: 'curious' }, { facing: 'left', expr: 'pleased' }, { facing: 'left', pose: 'rest', expr: 'calm' },
];

export const THUMB_S = 3.1;
export const THUMB_BASE = 0.84;
export const thumbCells = () => CELLS.map((c) => ({ fig: tortoise(c) }));

export default async function tortoiseSheet({ style = 'debug', w = 3000, cols = 6 } = {}) {
  const k = w / 3000;
  return sheet({ style, w, cols, cellH: 440 * k, s: 5.2 * k, baseline: 0.84, cells: thumbCells() });
}
