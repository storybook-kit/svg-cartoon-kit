// Every pose and expression of the example cast builds, in both facings, and two
// builds of the same figure are identical.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tortoise, POSES, EXPRESSIONS, VIEWS } from '../cast/example/tortoise.mjs';
import { place, reflect } from '../src/figure.mjs';
import debug from '../src/styles/debug.mjs';
import { inside } from '../src/rig/shapes.mjs';
import { Doc } from '../src/core/svg.mjs';

const svgOf = (fig) => { const doc = new Doc(800, 800); return doc.toString(debug.figure(doc, place(fig, { x: 400, y: 700, s: 1 }), {})); };

function checkFigure(fig, label) {
  assert.ok(fig.parts.length > 8, `${label}: has parts`);
  const names = new Set();
  for (const p of fig.parts) {
    assert.ok(p.name, `${label}: every part is named`);
    assert.ok(!names.has(p.name), `${label}: duplicate part name ${p.name}`);
    names.add(p.name);
    assert.ok(Array.isArray(p.pts) && p.pts.length >= 2, `${label}: ${p.name} has pts`);
    assert.ok(p.d === undefined, `${label}: ${p.name} uses pts, not a raw path`);
    for (const [x, y] of p.pts) assert.ok(Number.isFinite(x) && Number.isFinite(y), `${label}: ${p.name} has a finite outline`);
    if (p.clip) assert.ok(names.has(p.clip), `${label}: ${p.name} clips to an earlier part (${p.clip})`);
  }
  assert.deepEqual(fig.ground, [0, 0], `${label}: ground point at the origin`);
}

function sweep(name, make, poses, exprs, views) {
  test(`${name}: every pose x expression builds, both facings`, () => {
    for (const pose of poses) for (const expr of exprs) for (const facing of ['right', 'left']) {
      for (const phase of pose === 'walk' ? [0, 1, 2, 3] : [0]) checkFigure(make({ pose, expr, facing, phase }), `${name} ${pose}/${expr}/${facing}/${phase}`);
    }
  });
  test(`${name}: every view builds`, () => {
    for (const view of views) for (const pose of poses) for (const facing of ['right', 'left']) checkFigure(make({ pose, view, facing }), `${name} ${view}/${pose}/${facing}`);
  });
  test(`${name}: two builds are identical`, () => {
    for (const pose of poses) for (const expr of exprs) {
      const o = { pose, expr, facing: 'left', look: [0.4, -0.3], squash: 1.05 };
      assert.equal(JSON.stringify(make(o)), JSON.stringify(make(o)), `${pose}/${expr} figure`);
      assert.equal(svgOf(make(o)), svgOf(make(o)), `${pose}/${expr} svg`);
    }
  });
  test(`${name}: wading cuts at the waterline and reflects`, () => {
    for (const pose of poses) {
      const fig = make({ pose, wade: { tortoise: 3 }[name] });
      checkFigure(fig, `${name} wading ${pose}`);
      for (const p of fig.parts) if (!p.clip) for (const [, y] of p.pts) assert.ok(y <= 1e-6, `${name} ${pose}: ${p.name} stays above the water`);
      assert.equal(fig.contact, null);
      const placed = place(fig, { x: 100, y: 500, s: 2 });
      assert.equal(reflect(placed, 500).parts.length, placed.parts.length);
    }
  });
  test(`${name}: unknown names are rejected`, () => {
    assert.throws(() => make({ pose: 'nope' }));
    assert.throws(() => make({ expr: 'nope' }));
    assert.throws(() => make({ view: 'nope' }));
  });
}

sweep('tortoise', tortoise, POSES, EXPRESSIONS, VIEWS);

const all = () => POSES.flatMap((pose) => EXPRESSIONS.flatMap((expr) => ['right', 'left'].map((facing) => ({ pose, expr, facing }))));

test('tortoise: the lighter top plate is in every drawing', () => {
  for (const o of all()) assert.ok(tortoise(o).parts.some((p) => p.name === 'plate:top'), `${o.pose}/${o.expr}/${o.facing}`);
});

test('tortoise: the eye sits inside the head whenever the head is out', () => {
  for (const o of all()) {
    const fig = tortoise({ ...o, look: [1, -1] });
    const head = fig.parts.find((p) => p.name === 'head');
    if (o.pose === 'tucked') { assert.equal(head, undefined, 'tucked: no head'); continue; }
    const eye = fig.parts.find((p) => p.name === 'eye');
    const c = eye.pts.reduce((a, q) => [a[0] + q[0] / eye.pts.length, a[1] + q[1] / eye.pts.length], [0, 0]);
    assert.ok(inside(c, head.pts), `${o.pose}/${o.expr}/${o.facing}: eye at ${c}`);
  }
});

test('tortoise: tucked in, the shell rests on the ground with no legs showing', () => {
  const fig = tortoise({ pose: 'tucked' });
  assert.ok(!fig.parts.some((p) => p.name.startsWith('leg')));
  const shell = fig.parts.find((p) => p.name === 'shell');
  assert.ok(Math.abs(Math.max(...shell.pts.map(([, y]) => y))) < 1e-6, 'the shell touches y 0');
});

test('tortoise: the walk steps the legs through four different phases', () => {
  const legs = (phase) => JSON.stringify(tortoise({ pose: 'walk', phase }).parts.filter((p) => p.name.startsWith('leg')));
  assert.equal(new Set([0, 1, 2, 3].map(legs)).size, 4);
  assert.equal(legs(4), legs(0));
});

test('tortoise: facing left mirrors the anchors', () => {
  const r = tortoise({ facing: 'right' }).anchors, l = tortoise({ facing: 'left' }).anchors;
  for (const k of Object.keys(r)) assert.deepEqual(l[k], [-r[k][0], r[k][1]], k);
});
