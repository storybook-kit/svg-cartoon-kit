// Scenery: every piece is a well-formed figure, the same seed gives the same figure,
// and the figure-model additions (anchors, combine, mirrored gradients) hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { figure, place, reflect, combine } from '../src/figure.mjs';
import * as scenery from '../src/scenery/index.mjs';

const BUILDERS = {
  sky: () => scenery.sky({ mood: 'eveningRain', band: {} }),
  sun: () => scenery.sun({ rays: 12 }),
  glow: () => scenery.glow(),
  cloud: (seed) => scenery.cloud({ seed, edge: 10, edgeSide: 1 }),
  rain: (seed) => scenery.rain({ seed, lightAbove: 450 }),
  drops: (seed) => scenery.drops({ seed }),
  yard: (seed) => scenery.yard({ seed, stones: 8, paths: [[[500, 880], [700, 1000], [900, 1100]]] }),
  hills: (seed) => scenery.hills({ seed }),
  cobbles: (seed) => scenery.cobbles({ seed }),
  cobble: (seed) => scenery.cobble({ seed }),
  grassTuft: (seed) => scenery.grassTuft({ seed }),
  grassEdge: (seed) => scenery.grassEdge({ seed }),
  duckPrints: (seed) => scenery.duckPrints({ seed }),
  vignette: (seed) => scenery.vignette({ seed }),
  rainRings: (seed) => scenery.rainRings({ seed }),
  floatingLeaf: (seed) => scenery.floatingLeaf({ seed }),
  wadeRings: (seed) => scenery.wadeRings({ seed }),
  splash: (seed) => scenery.splash({ seed }),
  barnWall: (seed) => scenery.barnWall({ seed, nest: 0.8, ends: { left: true, right: true } }),
  eaveDrips: (seed) => scenery.eaveDrips({ seed }),
  hollyhock: (seed) => scenery.hollyhock({ seed }),
  hollyhockRow: (seed) => scenery.hollyhockRow({ seed }),
  fence: (seed) => scenery.fence({ seed }),
  hayBale: (seed) => scenery.hayBale({ seed }),
  hayStack: (seed) => scenery.hayStack({ seed }),
  roundBale: (seed) => scenery.roundBale({ seed, side: -1 }),
  roundBales: (seed) => scenery.roundBales({ seed }),
  roundBalesRow: (seed) => scenery.roundBales({ seed, count: 2 }),
  trough: (seed) => scenery.trough({ seed }),
  appleTree: (seed) => scenery.appleTree({ seed }),
  reed: (seed) => scenery.reed({ seed, head: true, bend: 0.3 }),
  pondEdge: (seed) => scenery.pondEdge({ seed }),
  ...Object.fromEntries(Object.entries(scenery.PUDDLE_STAGES).map(([k, st]) => [`puddle:${k}`, (seed) => scenery.puddle({ seed, ...st })])),
};

function wellFormed(fig, label) {
  const seen = new Set();
  for (const p of fig.parts) {
    assert.ok(p.name, `${label}: a part has no name`);
    assert.ok(!seen.has(p.name), `${label}: part name "${p.name}" is used twice`);
    if (p.clip) assert.ok(seen.has(p.clip), `${label}: "${p.name}" clips to "${p.clip}", which is not an earlier part`);
    seen.add(p.name);
    assert.ok(p.pts && p.pts.length >= 2, `${label}: "${p.name}" has no points`);
    for (const q of p.pts) assert.ok(Number.isFinite(q[0]) && Number.isFinite(q[1]), `${label}: "${p.name}" has a non-finite point`);
    if (p.shadow) for (const q of p.shadow) assert.ok(Number.isFinite(q[0]) && Number.isFinite(q[1]), `${label}: "${p.name}" has a non-finite shadow point`);
    if (p.kind === 'shape' || p.kind === 'mark') assert.ok(p.fill, `${label}: "${p.name}" has no fill`);
  }
}

for (const [name, build] of Object.entries(BUILDERS)) {
  test(`${name}: well formed and repeatable`, () => {
    const a = build(3), b = build(3);
    wellFormed(a, name);
    assert.equal(JSON.stringify(a), JSON.stringify(b));
  });
}

test('pieces stay well formed at other sizes and seeds', () => {
  for (let seed = 1; seed <= 12; seed++) {
    for (const height of [220, 372, 540]) wellFormed(scenery.appleTree({ seed, height }), `appleTree ${seed} ${height}`);
    for (const w of [180, 600, 1250]) for (const soft of [false, true]) wellFormed(scenery.cloud({ seed, w, h: w * 0.22, soft }), `cloud ${seed} ${w}`);
    wellFormed(scenery.hills({ seed, w: 564, y: 300 }), `hills ${seed}`);
    wellFormed(scenery.puddle({ seed, rx: 30, ry: 8, level: 0, dry: seed / 12 }), `puddle ${seed}`);
  }
});

test('a seed changes the marks, and only the seed', () => {
  assert.notEqual(JSON.stringify(scenery.cobbles({ seed: 1 })), JSON.stringify(scenery.cobbles({ seed: 2 })));
  // the barn's planks have their own stream: asking for a nest does not move a seam
  const seams = (f) => JSON.stringify(f.parts.filter((p) => p.name.startsWith('seam')));
  assert.equal(seams(scenery.barnWall({ seed: 4 })), seams(scenery.barnWall({ seed: 4, nest: 0.5, door: null })));
});

test('puddleField and cloudBank return placed figures', () => {
  for (const f of [...scenery.puddleField({ seed: 2, rings: true }), ...scenery.cloudBank({ seed: 2 })]) wellFormed(f, f.name);
  const field = scenery.puddleField({ seed: 2, include: [{ x: 400, y: 1300, rx: 20 }] });
  assert.ok(field.some((f) => Math.abs(f.ground[0] - 400) < 1e-6 && Math.abs(f.ground[1] - 1300) < 1e-6));
});

test('anchors travel through place and reflect', () => {
  const bale = place(scenery.hayBale({ seed: 1 }), { x: 500, y: 900, s: 2 });
  const local = scenery.hayBale({ seed: 1 }).anchors.top;
  assert.deepEqual(bale.anchors.top, [500 + local[0] * 2, 900 + local[1] * 2]);
  const mirrored = reflect(bale, 900);
  assert.deepEqual(mirrored.anchors.top, [bale.anchors.top[0], 1800 - bale.anchors.top[1]]);
});

test('combine keeps names unique and clip targets in reach', () => {
  const row = scenery.hollyhockRow({ seed: 5 });
  wellFormed(row, 'hollyhockRow');
  const two = combine('two', [place(scenery.cobble({ seed: 1 }), { x: 0 }), place(scenery.cobble({ seed: 1 }), { x: 200 })]);
  wellFormed(two, 'two');
  assert.ok(two.anchors['0:top'] && two.anchors['1:top']);
});

test('a mirrored figure mirrors its gradients', () => {
  const f = figure('g', [{ name: 'a', pts: [[0, 0], [10, 0], [10, 10], [0, 10]], fill: { stops: [[0, '#000000'], [1, '#ffffff']], from: [0.2, 0], to: [0.2, 1] } }]);
  const r = reflect(f, 20).parts[0].fill;
  assert.deepEqual([r.from, r.to], [[0.2, 1], [0.2, 0]]);
  const fl = place(f, { flip: true }).parts[0].fill;
  assert.deepEqual([fl.from, fl.to], [[0.8, 0], [0.8, 1]]);
});

test('no scenery source uses unseeded randomness or the clock', async () => {
  const fs = await import('node:fs');
  for (const f of fs.readdirSync(new URL('../src/scenery/', import.meta.url))) {
    const src = fs.readFileSync(new URL('../src/scenery/' + f, import.meta.url), 'utf8');
    assert.ok(!/Math\.random|Date\.now|new Date/.test(src), f);
  }
});
