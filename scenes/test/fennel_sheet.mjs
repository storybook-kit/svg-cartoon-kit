// Fennel's model sheet: every pose and expression, both facings. No lettering.
import { sheet } from '../../src/rig/sheet.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';

export const CELLS = [
  { expr: 'cheerful' }, { expr: 'sing' }, { expr: 'sad', pose: 'slump' }, { expr: 'stubborn' }, { expr: 'shouting' }, { expr: 'dismayed' },
  { pose: 'hop' }, { pose: 'hop', expr: 'sing' }, { pose: 'slump' }, { expr: 'sad' }, { facing: 'left', look: [-0.8, -0.3] }, { facing: 'left', expr: 'sing', wade: 5 },
];

export const THUMB_S = 2.9;
export const THUMB_BASE = 0.86;
export const thumbCells = () => CELLS.map((c) => ({ fig: fennel(c) }));

export default async function fennelSheet({ style = 'debug', w = 3000, cols = 6 } = {}) {
  const k = w / 3000;
  return sheet({ style, w, cols, cellH: 500 * k, s: 4.8 * k, baseline: 0.86, cells: thumbCells() });
}
