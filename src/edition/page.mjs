// A picture-book spread's page rules, and a check that the faces and key objects keep them.
//
// A spread is two square pages side by side (2:1). The sample books' layout rules:
//   words    the calm area the words are set on: by default the top band of both pages,
//            the top 30 % of the height (the cover's title: the front's top 35 %). No face or
//            key object in it, and flat colour only (src/edition/quiet.mjs measures it).
//   fold     the strip 4 % of the spread's width either side of the centre line: the fold
//            in print and the cut between pages on screen. No face or key object in it.
//   margin   anything important at least 0.5 in (4 % of the height) inside every edge.
//
//   const pg = page({ words: 'top' });          // or 'front-top' (cover), 'none', or { x0, y0, x1, y1 }
//   pg.face('Juniper', placedJuniper);          // her head, from the rig's head anchor
//   pg.key('the puddle', [x0, y0, x1, y1]);     // any key object, as a page box
//   const svg = pg.stamp(compose({ ... }));     // adds the layout record bin/render.mjs checks
//
// stamp() writes the keys and any breach into an SVG comment. bin/render.mjs copies it into
// the render's JSON record, prints each breach, and with --strict-layout exits with status 3.
import { figure, figureBox } from '../figure.mjs';

// Scenes are drawn on a 3000 x 1500 page (the size the scenery and the camera are tuned for)
// and rendered at 3200 x 1600 with bin/render.mjs --width 3200.
export const SPREAD = { w: 3000, h: 1500, renderWidth: 3200 };

// Head half-sizes in cast units (Juniper standing = 100) around each rig's head anchor,
// wide enough to hold the eyes, the bill or snout, and the ears or tuft.
const HEAD = {
  juniper: [34, 40], bertram: [62, 52], fennel: [22, 18], sprig: [22, 22], clementine: [20, 22],
};

const round = (v) => Math.round(v);
const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

export function page({ w = SPREAD.w, h = SPREAD.h, words = 'top', band = 0.3, fold = 0.04, margin = 0.04 } = {}) {
  const m = margin * h;
  const foldBox = [w / 2 - fold * w, 0, w / 2 + fold * w, h];
  const wordsBox = words === 'none' ? null
    : words === 'top' ? [0, 0, w, band * h]
    : words === 'front-top' ? [w / 2, 0, w, 0.35 * h]
    : [words.x0, words.y0, words.x1, words.y1];
  const keys = [];

  const pg = {
    w, h, margin: m, fold: foldBox, words: wordsBox,
    // a face: the head box around the rig's head anchor; r overrides the half-size [rx, ry] in cast units
    face(name, fig, r = null) {
      const a = fig.anchors?.head;
      if (!a) throw new Error(`page.face: ${name} has no head anchor`);
      const [rx, ry] = r || HEAD[fig.name] || [30, 30];
      const u = fig.unit || 1;
      keys.push({ name, kind: 'face', box: [a[0] - rx * u, a[1] - ry * u, a[0] + rx * u, a[1] + ry * u].map(round) });
      return fig;
    },
    // a key object: a page box [x0, y0, x1, y1], or a placed figure (its whole bounding box)
    key(name, boxOrFig, { words: inWords = false } = {}) {
      const b = Array.isArray(boxOrFig) ? null : figureBox(boxOrFig);
      const box = b ? [b.x0, b.y0, b.x1, b.y1] : boxOrFig;
      keys.push({ name, kind: 'key', box: box.map(round), allowWords: inWords });
      return boxOrFig;
    },
    breaches() {
      const out = [];
      for (const k of keys) {
        const [x0, y0, x1, y1] = k.box;
        if (hits(k.box, foldBox)) out.push(`${k.name}: in the fold strip (x ${x0}..${x1} meets ${round(foldBox[0])}..${round(foldBox[2])})`);
        if (wordsBox && !k.allowWords && hits(k.box, wordsBox)) out.push(`${k.name}: in the words area (top ${y0} above ${round(wordsBox[3])})`);
        if (x0 < m || y0 < m || x1 > w - m || y1 > h - m) out.push(`${k.name}: within ${round(m)} px of an edge (box ${x0},${y0},${x1},${y1})`);
      }
      return out;
    },
    record() {
      return { w, h, words: wordsBox && wordsBox.map(round), fold: foldBox.map(round), margin: round(m), keys, breaches: pg.breaches() };
    },
    stamp(svg) {
      return svg.replace(/<\/svg>\s*$/, `<!--layout ${JSON.stringify(pg.record())}--></svg>`);
    },
    // draft guides: the words area, the fold strip and the margin, as figures to draw on top
    guides() {
      const line = (pts) => ({ name: 'guide', kind: 'line', pts, smooth: 0, color: '#e0206a', width: 4, taper: [0, 0] });
      const box = ([x0, y0, x1, y1]) => line([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]);
      const parts = [box([m, m, w - m, h - m]), box(foldBox)];
      if (wordsBox) parts.push(box(wordsBox));
      for (const k of keys) parts.push({ ...box(k.box), color: k.kind === 'face' ? '#1d8fe0' : '#20a050', width: 3 });
      return figure('guides', parts);
    },
  };
  return pg;
}

// Read the record stamp() left in an SVG, or null.
export function layoutOf(svg) {
  const mt = svg.match(/<!--layout (\{.*?\})-->/s);
  return mt ? JSON.parse(mt[1]) : null;
}
