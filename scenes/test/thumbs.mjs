// The thumbnail test: every model-sheet cell at about 300 px, where a pose or
// an expression has to read at a glance. No lettering.
//   --set who=tortoise   (default tortoise; any scenes/test/<who>_sheet.mjs)
import { sheet } from '../../src/rig/sheet.mjs';

export default async function thumbs({ style = 'debug', who = 'tortoise', cols = 6, px = 300 } = {}) {
  const mod = await import(`./${who}_sheet.mjs`);
  const cells = mod.thumbCells();
  return sheet({ style, w: cols * px, cols, cellH: px, s: mod.THUMB_S * (px / 300), baseline: mod.THUMB_BASE ?? 0.9, cells });
}
