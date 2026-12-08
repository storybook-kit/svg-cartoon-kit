// The PUDDLE palette as colour chips on paper, no lettering: each character's colours from
// CAST.md, then the book's palette (buttercup yellow, barn red, hollyhock pink, mud brown,
// sky blue, puddle silver) and the bouncy style's ink.
import { PALETTE } from '../../cast/puddle/scale.mjs';
import { palette } from '../../cast/puddle/palette.mjs';

export const GROUPS = [
  ['Juniper', [PALETTE.juniper.fluff, PALETTE.juniper.chest, PALETTE.juniper.bill]],
  ['Bertram', [PALETTE.bertram.skin, PALETTE.bertram.snout, PALETTE.bertram.mud]],
  ['Fennel', [PALETTE.fennel.skin, PALETTE.fennel.spot, PALETTE.fennel.belly, PALETTE.fennel.eye, PALETTE.fennel.duckweed]],
  ['Sprig', [PALETTE.sprig.back, PALETTE.sprig.streak, PALETTE.sprig.belly, PALETTE.sprig.crown, PALETTE.sprig.bib]],
  ['Clementine', [PALETTE.clementine.body, PALETTE.clementine.band, PALETTE.clementine.shell, PALETTE.clementine.leaf]],
  ['The book', [palette.buttercup, palette.barn.red, palette.hollyhock.pink, palette.mud.mid, palette.sky.midday.stops[1], palette.water.silver, palette.ink]],
];

export default function swatches() {
  const W = 3000, H = 300, gap = 40, chip = 96;
  const n = GROUPS.reduce((a, [, cs]) => a + cs.length, 0);
  const step = (W - 2 * gap - gap * (GROUPS.length - 1)) / n;
  let x = gap, out = '';
  for (const [, cs] of GROUPS) {
    for (const c of cs) {
      out += `<rect x="${(x + (step - chip) / 2).toFixed(1)}" y="${(H - chip) / 2}" width="${chip}" height="${chip}" rx="22" fill="${c}" stroke="${palette.ink}" stroke-width="6"/>`;
      x += step;
    }
    x += gap;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#f6f1e7"/>${out}</svg>`;
}
