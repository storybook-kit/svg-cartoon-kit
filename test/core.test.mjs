import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/rng.mjs';
import { fmt, pathD, ellipsePts, sample, ribbon, mChain, mRotate, mTranslate, applyPt } from '../src/core/geom.mjs';
import { mix, shadowOf } from '../src/core/color.mjs';
import { renderSvg, sha256 } from '../src/render.mjs';
import { figure, place, reflect } from '../src/figure.mjs';

test('rng streams are reproducible and independent by label', () => {
  const a = rng(7, 'grass'), b = rng(7, 'grass'), c = rng(7, 'clouds');
  const sa = Array.from({ length: 5 }, a.next), sb = Array.from({ length: 5 }, b.next), sc = Array.from({ length: 5 }, c.next);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  assert.ok(sa.every((v) => v >= 0 && v < 1));
});

test('fmt writes stable short numbers', () => {
  assert.equal(fmt(-0.001), '0');
  assert.equal(fmt(1.006), '1.01');
  assert.equal(fmt(12), '12');
});

test('pathD is byte-stable for a known shape', () => {
  const d = pathD(ellipsePts(0, 0, 10, 5, 4));
  assert.equal(d, pathD(ellipsePts(0, 0, 10, 5, 4)));
  assert.match(d, /^M0 -5C/);
  assert.ok(d.endsWith('Z'));
});

test('sample and ribbon give closed outlines of the expected size', () => {
  const s = sample([[0, 0], [50, 20], [100, 0]], { closed: false, per: 10 });
  assert.equal(s.length, 21);
  const r = ribbon([[0, 0], [50, 20], [100, 0]], 8, { per: 10 });
  assert.equal(r.length, 42);
});

test('matrices compose in order: first listed applies first', () => {
  const m = mChain(mTranslate(10, 0), mRotate(90));
  const [x, y] = applyPt(m, [0, 0]);
  assert.ok(Math.abs(x) < 1e-9 && Math.abs(y - 10) < 1e-9);
});

test('colour mixing stays in range and shadows are darker', () => {
  assert.equal(mix('#000000', '#ffffff', 0), '#000000');
  assert.equal(mix('#000000', '#ffffff', 1), '#ffffff');
  const lum = (h) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16);
  assert.ok(lum(shadowOf('#f5d33c')) < lum('#f5d33c'));
});

test('place and reflect move the ground point and mirror in the water line', () => {
  const f = figure('dot', [{ name: 'a', pts: [[0, -10], [5, 0], [-5, 0]] }]);
  const p = place(f, { x: 100, y: 200, s: 2 });
  assert.deepEqual(p.ground, [100, 200]);
  assert.deepEqual(p.parts[0].pts[0], [100, 180]);
  const r = reflect(p, 200);
  assert.deepEqual(r.parts[0].pts[0], [100, 220]);
});

test('resvg renders the same bytes twice', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100"><defs><filter id="n"><feTurbulence baseFrequency=".9" numOctaves="2" seed="3"/></filter></defs><rect width="200" height="100" fill="#fbeaa0"/><circle cx="100" cy="50" r="40" fill="#f5d33c" filter="url(#n)"/></svg>';
  assert.equal(sha256(renderSvg(svg).png), sha256(renderSvg(svg).png));
});
