// Juniper's model sheet: every expression, then every pose, the front view
// and a left-facing check. No lettering. Reading order, six to a row:
//   row 1  neutral, proud, stubborn, dismayed, joyful (splash), shouting
//   row 2  sorry, surprised, sleepy, sad (sitting), breath, rain
//   row 3  walk 0, walk 1, walk 2, walk 3, stomp, jump
//   row 4  sit, splash, front neutral, front joyful, left-facing proud, left-facing dismayed wading
import { sheet } from '../../src/rig/sheet.mjs';
import { juniper } from '../../cast/puddle/juniper.mjs';

export const CELLS = [
  { expr: 'neutral' }, { expr: 'proud' }, { expr: 'stubborn' }, { expr: 'dismayed' }, { expr: 'joyful', pose: 'splash' }, { expr: 'shouting' },
  { expr: 'sorry' }, { expr: 'surprised' }, { expr: 'sleepy' }, { expr: 'sad', pose: 'sit' }, { expr: 'breath' }, { expr: 'rain' },
  { pose: 'walk', phase: 0 }, { pose: 'walk', phase: 1 }, { pose: 'walk', phase: 2 }, { pose: 'walk', phase: 3 }, { pose: 'stomp', expr: 'stubborn' }, { pose: 'jump', expr: 'joyful' },
  { pose: 'sit' }, { pose: 'splash', expr: 'surprised' }, { view: 'front' }, { view: 'front', expr: 'joyful' }, { facing: 'left', expr: 'proud' }, { facing: 'left', expr: 'dismayed', wade: 6 },
];

export const THUMB_S = 1.75;
export const thumbCells = () => CELLS.map((c) => ({ fig: juniper(c) }));

export default async function juniperSheet({ style = 'debug', w = 3000, cols = 6, only = '' } = {}) {
  const pick = only === '' ? CELLS : String(only).split('+').map((i) => CELLS[+i]);
  const k = w / 3000;
  return sheet({ style, w, cols: Math.min(cols, pick.length), cellH: 560 * k * (6 / Math.min(cols, pick.length)), s: 3.2 * k * (6 / Math.min(cols, pick.length)), baseline: 0.88, cells: pick.map((c) => ({ fig: juniper(c) })) });
}
