import test from 'node:test';
import assert from 'node:assert/strict';
import { page, layoutOf } from '../src/edition/page.mjs';
import { figure, place } from '../src/figure.mjs';

const head = (x, y) => place({ ...figure('tortoise', [{ name: 'b', kind: 'shape', pts: [[-10, -10], [10, -10], [10, 10]] }]), anchors: { head: [0, -60] } }, { x, y, s: 1 });

test('a face clear of the words, the fold and the edges passes', () => {
  const pg = page({ w: 3000, h: 1500 });
  pg.face('tortoise', head(2200, 1100));
  assert.deepEqual(pg.breaches(), []);
});

test('the fold strip, the words band and the margin are each caught', () => {
  const pg = page({ w: 3000, h: 1500 });
  pg.face('in the fold', head(1500, 1100));
  pg.face('in the words', head(2200, 480));
  pg.key('at the edge', [2950, 900, 2990, 1000]);
  const b = pg.breaches();
  assert.equal(b.length, 3);
  assert.match(b[0], /fold/); assert.match(b[1], /words/); assert.match(b[2], /edge/);
});

test('the cover keeps only the front top band for words', () => {
  const pg = page({ w: 3000, h: 1500, words: 'front-top' });
  pg.face('back cover face', head(700, 300));
  assert.deepEqual(pg.breaches(), []);
});

test('stamp writes a record layoutOf reads back', () => {
  const pg = page({ w: 3000, h: 1500 });
  pg.key('puddle', [1800, 1000, 2600, 1300]);
  const rec = layoutOf(pg.stamp('<svg xmlns="http://www.w3.org/2000/svg"></svg>'));
  assert.equal(rec.keys[0].name, 'puddle');
  assert.deepEqual(rec.breaches, []);
});

import { decodePng, quietMask, wordsQuiet } from '../src/edition/quiet.mjs';
import { renderSvg } from '../src/render.mjs';

test('the quiet mask finds an ink line in the words band and nothing in flat sky', () => {
  const svg = (extra) => `<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="1500"><rect width="3000" height="1500" fill="#bcd"/>${extra}</svg>`;
  const flat = wordsQuiet(quietMask(decodePng(renderSvg(svg('')).png)), [0, 0, 3000, 450]);
  assert.equal(flat.busy, 0);
  const inked = wordsQuiet(quietMask(decodePng(renderSvg(svg('<path d="M300 300 H900" stroke="#222" stroke-width="8"/>')).png)), [0, 0, 3000, 450]);
  assert.ok(inked.sources > 0 && inked.busy > inked.sources, 'busy cells grow beyond their source');
});

test('a key object can be given as a placed figure', () => {
  const pg = page({ w: 3000, h: 1500 });
  pg.key('leaf', place(figure('leaf', [{ name: 'l', kind: 'shape', pts: [[0, 0], [100, 0], [100, 40]] }]), { x: 2000, y: 1200 }));
  assert.deepEqual(pg.record().keys[0].box, [2000, 1200, 2100, 1240]);
});
