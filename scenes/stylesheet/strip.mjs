// One row of the PUDDLE cast's style sheet: a character in the poses and expressions the book
// asks of them, in story order. No lettering; the sheet's captions name the cells.
//   who: juniper | bertram | fennel | sprig | clementine
import { sheet } from '../../src/rig/sheet.mjs';
import juniperSheet from '../test/juniper_sheet.mjs';
import bertramSheet from '../test/bertram_sheet.mjs';
import { CELLS as FENNEL } from '../test/fennel_sheet.mjs';
import { CELLS as SPRIG } from '../test/sprig_sheet.mjs';
import { CELLS as CLEMENTINE } from '../test/clementine_sheet.mjs';
import { fennel } from '../../cast/puddle/fennel.mjs';
import { sprig } from '../../cast/puddle/sprig.mjs';
import { clementine } from '../../cast/puddle/clementine.mjs';

// Indices into each character sheet's CELLS, and what each cell shows (for the sheet's captions).
export const PICKS = {
  juniper: { cells: [1, 16, 3, 5, 6, 4], shows: ['proud', 'stubborn, stamping', 'dismayed', 'shouting "mine"', 'sorry', 'joyful, mid-splash'] },
  bertram: { cells: [1, 6, 7, 18, 16], shows: ['polite', 'stubborn', 'shouting "mine"', 'lying sad, chin down', 'rolling, blissful'] },
  fennel: { cells: [0, 1, 6, 4, 2, 5], shows: ['cheerful', 'singing', 'mid-hop', 'shouting "mine"', 'slumped, sad', 'dismayed'] },
  sprig: { cells: [0, 4, 5, 6, 1, 2], shows: ['chirpy', 'fluttering down', 'flapping, shouting', 'bathing', 'sad, feathers flat', 'fluffed into a ball'] },
  clementine: { cells: [0, 2, 3, 4, 7, 5], shows: ['gliding', 'alert, eye-stalks up', 'looking at the sky', 'looking into the water', 'kind', 'on her leaf'] },
};

const OTHERS = {
  fennel: { make: fennel, CELLS: FENNEL, cellH: 500, s: 4.8, baseline: 0.86 },
  sprig: { make: sprig, CELLS: SPRIG, cellH: 560, s: 3.3, baseline: 0.88 },
  clementine: { make: clementine, CELLS: CLEMENTINE, cellH: 440, s: 5.2, baseline: 0.84, fit: { 5: { k: 0.62, ox: 6 } } },  // her leaf is wider than a cell
};

export default async function strip({ style = 'bouncy', who = 'juniper' } = {}) {
  const p = PICKS[who];
  if (!p) throw new Error(`strip: unknown character "${who}"`);
  if (who === 'juniper') return juniperSheet({ style, only: p.cells.join('+'), cols: 6 });
  if (who === 'bertram') return bertramSheet({ style, only: p.cells.join('+'), cols: 5 });
  const o = OTHERS[who];
  return sheet({ style, w: 3000, cols: 6, cellH: o.cellH, s: o.s, baseline: o.baseline, cells: p.cells.map((i, n) => ({ fig: o.make(o.CELLS[i]), ...(o.fit?.[n] || {}) })) });
}
