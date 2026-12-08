// Every pose and expression of the cast builds, in both facings, and two
// builds of the same figure are identical.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { juniper, POSES as JP, EXPRESSIONS as JE, VIEWS as JV } from '../cast/puddle/juniper.mjs';
import { bertram, POSES as BP, EXPRESSIONS as BE, VIEWS as BV } from '../cast/puddle/bertram.mjs';
import { fennel, POSES as FP, EXPRESSIONS as FE, VIEWS as FV } from '../cast/puddle/fennel.mjs';
import { sprig, POSES as SP, EXPRESSIONS as SE, VIEWS as SV } from '../cast/puddle/sprig.mjs';
import { clementine, POSES as CP, EXPRESSIONS as CE, VIEWS as CV } from '../cast/puddle/clementine.mjs';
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
      const fig = make({ pose, wade: { juniper: 8, bertram: 40, fennel: 4, sprig: 8, clementine: 3 }[name] });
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

sweep('juniper', juniper, JP, JE, JV);
sweep('bertram', bertram, BP, BE, BV);
sweep('fennel', fennel, FP, FE, FV);
sweep('sprig', sprig, SP, SE, SV);
sweep('clementine', clementine, CP, CE, CV);

test('each small animal carries its mark in every drawing', () => {
  const has = (fig, name) => fig.parts.some((p) => p.name === name);
  for (const facing of ['right', 'left']) {
    for (const pose of FP) for (const expr of FE) assert.ok(has(fennel({ pose, expr, facing }), 'duckweed'));
    for (const pose of SP) for (const expr of SE) assert.ok(has(sprig({ pose, expr, facing }), 'scruff'));
    for (const pose of CP) for (const expr of CE) assert.ok(has(clementine({ pose, expr, facing }), 'daisy'));
  }
});

test('juniper: the curl hooks forward, toward her bill, in both facings', () => {
  for (const [facing, dir] of [['right', 1], ['left', -1]]) {
    const fig = juniper({ facing });
    const t = fig.parts.find((p) => p.name === 'tuft');
    const root = t.pts[0][0];
    const reach = Math.max(...t.pts.map((q) => (q[0] - root) * dir));
    assert.ok(reach > 5, `${facing}: the hook reaches forward of its root`);
    assert.ok((fig.anchors.billTip[0] - fig.anchors.head[0]) * dir > 0, `${facing}: the bill is on that side too`);
  }
});

test('juniper: the bill clears both eyes at every expression, pose, look, view and facing', () => {
  let least = Infinity;
  for (const expr of JE) for (const pose of JP) for (const look of [[0, 0], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) for (const view of JV) for (const facing of ['right', 'left']) {
    const fig = juniper({ expr, pose, look, view, facing });
    const bill = fig.parts.find((p) => p.name === 'bill').pts;
    for (const name of ['eyeNear', 'eyeFar']) {
      const eye = fig.parts.find((p) => p.name === name);
      if (eye.kind !== 'mark') continue;      // closed eyes are lines
      for (const a of eye.pts) {
        assert.ok(!inside(a, bill), `${expr}/${pose}/${look}/${view}/${facing}: ${name} overlaps the bill`);
        for (const q of bill) least = Math.min(least, Math.hypot(a[0] - q[0], a[1] - q[1]));
      }
    }
  }
  assert.ok(least > 1.5, `least gap ${least.toFixed(2)} units`);
});

test('bertram: a heart shows in every view and pose, whichever way he faces', () => {
  for (const pose of BP) for (const facing of ['right', 'left']) for (const view of BV) {
    const fig = bertram({ pose, facing, view });
    assert.equal(fig.heart, true);
    assert.ok(fig.parts.some((p) => p.name === 'heart'), `${pose}/${facing}/${view}`);
  }
  assert.equal(bertram({ facing: 'right' }).view, 'side', 'facing right is a plain side view');
  assert.equal(bertram({ facing: 'right', view: 'turned' }).view, 'turned');
  const snoutX = (f) => bertram({ facing: f }).anchors.snout[0];
  assert.ok(snoutX('right') > 0 && snoutX('left') < 0, 'his snout points the way he faces');
});

test('bertram: a closed mouth line stays on his face in every expression, pose, look and facing', () => {
  for (const expr of BE) for (const pose of BP) for (const facing of ['right', 'left']) for (const view of ['side', 'turned']) for (const look of [[0, 0], [0, 1], [1, -1], [-1, 1]]) {
    const fig = bertram({ expr, pose, facing, view, look });
    const line = fig.parts.find((p) => p.name === 'mouthLine');
    if (!line || line.closed) continue;        // an open mouth has its own jaw
    const face = ['head', 'snout'].map((n) => fig.parts.find((p) => p.name === n).pts);
    for (const q of line.pts) assert.ok(face.some((f) => inside(q, f)), `${expr}/${pose}/${facing}/${view}/${look}: mouth line leaves the silhouette`);
  }
});

test('sprig: the scruffy feather breaks the line of his back from either side', () => {
  for (const facing of ['right', 'left']) for (const expr of SE) {
    const fig = sprig({ facing, expr });
    const top = (name) => Math.min(...fig.parts.find((p) => p.name === name).pts.map((q) => q[1]));
    assert.ok(top('scruff') < top('body') - 6, `${facing}/${expr}: it rises above the back`);
  }
});
