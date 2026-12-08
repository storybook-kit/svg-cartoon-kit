// SPDX-License-Identifier: AGPL-3.0-only
// Juniper the duckling as a posable 3D model, after the 2D rig in cast/puddle/juniper.mjs: a round ball on a soft
// pear, eyes low and wide, a small flat bill, a question-mark curl of fluff whose hook curls forward toward her bill.
//
//   makeJuniper({ expr, detail, ...tweaks }) -> THREE.Group
//
// Units: 100 from the ground to the top of her head. She faces +z, y is up, +x is her left. The origin is the ground
// point between her feet.
//   expr     one of EXPRESSIONS: a preset that drives posture, head, wings, tuft, eyes, brows and bill together
//   detail   mesh fineness (1 = final, 0.6 = draft)
//   tweaks   any key of BASE overrides the preset, e.g. { head: { yaw: 20 }, bill: { open: 0.3 } }
//
// Every lit surface is a plain MeshLambertMaterial, so the group can be drawn as it is or handed to a toon pass.
// group.rig (a plain property, so cloning the group for a reflection does not copy it):
//   fluff, pale, skin, marks   groups: the yellow feathers; the cream chest; the bill, legs and feet; eyes and drawn
//                      lines (so a toon pass can give each its own shadow tint and outline colour). A clone finds
//                      them by name.
//   placeCatchlights(camera, [x, y])   puts the two glints of each eye toward the camera's upper left (call once the
//                                      group is in the scene and posed; before cloning it for a reflection)
//   anchors            { head, billTip, tuft } in the group's space
import * as THREE from 'three';
import { meshSDF, sweep } from '/comparison/threejs/kit.js';
import { rad, clamp, lerp, smin, smax, ell, tubeField, smoothCurve, surfacePatch, surfaceAlong, gradient } from './sdf.js';

export const PALETTE = {
  fluff: '#f5d33c', chest: '#fbeaa0', bill: '#f08a24', billLow: '#e27c22', sheen: '#ffb057', blush: '#f6b23a',
  mouth: '#8a2c1e', tongue: '#f28a7c', eye: '#1a1310', line: '#8a5f17', lash: '#2e1c10', nostril: '#a95513', glint: '#ffffff',
};
export const EXPRESSIONS = ['neutral', 'proud', 'stubborn', 'dismayed', 'joyful'];

const R = 27;                         // head radius
const HINGE = [0, -8.5, 23.8];          // where the bill opens, in head space
const BILL_W = 10, BILL_L = 16.5;

// Every pose parameter with its resting value. Angles in degrees.
const BASE = {
  hop: 0,                 // body lifted off the ground
  lean: 0,                // body leans forward (+) or back (-)
  stretch: 1,             // squash and stretch along the body's own axis
  chest: 0,               // 0..1.3 chest pushed out
  head: { pitch: 0, tilt: 0, yaw: 0, dz: 0, dy: 0 },      // pitch + lifts the bill; tilt rolls the head; dz forward, dy down
  // raise: out from the flank; swing: tip forward (+) or back (-); twist: turns the flat of the wing to the front
  wingL: { raise: 20, swing: -12, twist: 0, len: 1.06, wide: 1.06 },
  wingR: { raise: 20, swing: -12, twist: 0, len: 1.06, wide: 1.06 },
  // x: out to her side, z: forward; lift and pitch raise the foot and tip its toes down; rel: given under the body (in the air)
  legL: { x: 8.5, z: 1, lift: 0, pitch: 0, heading: 15, rel: false },
  legR: { x: 8.5, z: -1, lift: 0, pitch: 0, heading: 15, rel: false },
  tail: { up: 32, len: 1 },
  tuft: { h: 1, sway: 0, droop: 0, curl: 1 },             // sway + leans forward, droop flops it over, curl 0 straightens it
  eyes: { size: 1, tall: 1, lid: [0, 0], closed: null, glint: 1 },   // lid: [inner, outer] share of the eye covered from the top
  brows: { tilt: 0, raise: 0, show: 1 },                  // tilt + lifts the inner ends (worried), - lowers them (cross)
  bill: { open: 0, smile: 0.5, lift: 0 },
  blush: 0.6,
  look: [0, 0],           // gaze, each -1..1: x toward her left, y down
  turn: 0,                // the head turned on the neck, added to head.yaw (toward her left +)
};

const EXPR = {
  neutral: {},
  proud: {
    chest: 1.2, lean: -10, head: { pitch: 22, dz: -2 }, eyes: { closed: 'calm' }, brows: { raise: 2.2, tilt: 6 }, bill: { smile: 1 },
    wingL: { raise: 24, swing: -46, len: 0.96 }, wingR: { raise: 24, swing: -46, len: 0.96 }, tail: { up: 58 }, tuft: { h: 1.08, sway: -6 },
  },
  stubborn: {
    lean: 9, head: { pitch: -8, dy: 1.5, dz: 1 }, legL: { x: 15.5, heading: 26 }, legR: { x: 15.5, heading: 26 },
    wingL: { raise: 78, swing: 8, twist: 78, len: 1.2 }, wingR: { raise: 84, swing: 4, twist: 78, len: 1.2 },
    eyes: { lid: [0.46, 0.1] }, brows: { tilt: -26, raise: -1.6 }, bill: { smile: -0.9 }, tuft: { sway: 14 }, tail: { up: 46 }, blush: 0.3,
  },
  dismayed: {
    stretch: 0.96, lean: -2, head: { dy: 2, pitch: -5, tilt: 5 }, look: [0.15, 0.6],
    eyes: { size: 1.28, glint: 1.25 }, brows: { tilt: 24, raise: 1.8 }, bill: { open: 0.26, smile: -0.8 },
    wingL: { raise: 11, swing: 2, len: 1.06 }, wingR: { raise: 11, swing: 2, len: 1.06 }, tuft: { droop: 100, h: 0.96 }, tail: { up: -8 }, blush: 0.4,
  },
  joyful: {
    stretch: 1.05, lean: -4, hop: 9, head: { pitch: 12 }, eyes: { closed: 'happy' }, brows: { raise: 1.8, tilt: 6 }, bill: { open: 0.85, smile: 1 },
    wingL: { raise: 120, swing: 22, twist: 84, len: 1.3 }, wingR: { raise: 134, swing: 8, twist: 84, len: 1.3 },
    legL: { x: 10, z: 4, lift: 5.5, pitch: 22, rel: true }, legR: { x: 9.5, z: -4, lift: 3.5, pitch: 40, rel: true },
    tuft: { h: 1.1, sway: -8 }, tail: { up: 60 }, blush: 0.9,
  },
};

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function layer(base, ...over) {
  const out = {};
  for (const k of Object.keys(base)) out[k] = isObj(base[k]) ? { ...base[k] } : base[k];
  for (const o of over) for (const k of Object.keys(o || {})) {
    if (!(k in base)) continue;
    out[k] = isObj(base[k]) && isObj(o[k]) ? { ...out[k], ...o[k] } : o[k];
  }
  return out;
}

const M4 = () => new THREE.Matrix4();
const T = (x, y, z) => M4().makeTranslation(x, y, z);
const RX = d => M4().makeRotationX(rad(d)), RY = d => M4().makeRotationY(rad(d)), RZ = d => M4().makeRotationZ(rad(d));
const S = (x, y, z) => M4().makeScale(x, y, z);
const chain = (...ms) => ms.reduce((a, b) => a.multiply(b), M4());
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// p -> the 3x4 inverse of m applied to p, without allocating (the fields below run millions of times)
function inverse34(m) { const e = m.clone().invert().elements; return [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]]; }

function place(mesh, matrix) { mesh.matrixAutoUpdate = false; mesh.matrix.copy(matrix); return mesh; }

// --- the curl -----------------------------------------------------------------------------------------------------
// Three centre lines from the root on the crown, as [x, y, z] offsets: the question mark, its straightened twin, and
// the flop. Blended by curl and droop.
const CURL = [[0, 0, 0], [0, 5.4, -1.8], [0, 11, -4.6], [0.2, 17, -5], [1, 21.4, -0.9], [2.4, 20.8, 5], [3.8, 16.4, 8.7], [4.6, 11.8, 8], [4.6, 10.6, 5.2]];   // drifting a little to her left, so the hook shows from the front too
const UP = [[0, 0, 0], [0, 6.5, -0.6], [0, 13, -1.2], [0, 19.5, -1.6], [0, 25, -0.6], [0.2, 28.6, 2.6], [0.4, 27.4, 6], [0.5, 23.6, 6.6], [0.5, 22, 4.6]];
const TUFT_ROOT = [0, 24.4, 4.4];
// the flop: up a little, then over backward like a wilted stem, the tip hanging clear behind the crown
const DROOP = [[0, 0, 0], [0, 5.5, -1.5], [-0.8, 10, -5], [-2, 12, -10], [-3.5, 11.5, -15.5], [-5, 9, -20], [-6, 5.5, -23.5], [-6.5, 2, -25.5], [-6.2, -0.8, -27.6]];
function tuftLine(t) {
  const k = clamp(t.curl, 0, 1.2), wd = clamp(t.droop / 100, 0, 1), keys = [];
  for (let i = 0; i < 9; i++) {
    const u = i / 8, p = [0, 1, 2].map(a => lerp(lerp(UP[i][a], CURL[i][a], k) * (a === 1 ? t.h : 1), DROOP[i][a], wd));
    // sway leans it about the root, more toward the tip
    const a = rad(t.sway * (0.35 + 0.65 * u)) * (1 - wd), c = Math.cos(a), s = Math.sin(a);
    keys.push([p[0] + TUFT_ROOT[0], p[1] * c - p[2] * s + TUFT_ROOT[1], p[1] * s + p[2] * c + TUFT_ROOT[2]]);
  }
  // Only the thick stem joins the skin (its root melts into the crown); the whole curl is a swept tube over it.
  // The skin is meshed coarsely on purpose (see makeJuniper), and a coarse mesh cannot hold the thin tip.
  const pts = smoothCurve(keys, 44), radius = u => 4.7 - 3.1 * u ** 0.8 - 0.45 * u ** 3, flat = [];
  pts.forEach((p, i) => { const u = i / (pts.length - 1); if (radius(u) >= 2.7) flat.push(p.x, p.y, p.z, radius(u)); });
  return { stem: tubeField(flat), pts, radius, top: pts.reduce((a, b) => (b.y > a.y ? b : a)) };
}
const WISP = [[0, 24.5, 0.8], [0, 27.6, -1.6], [0, 29.8, -4.6]];      // a small lick behind the curl's root

// --- fields -------------------------------------------------------------------------------------------------------
const skull = (x, y, z) => smin(ell(x, y, z, 0, 0, 0, 28.2, 26.4, 27), ell(Math.abs(x), y, z, 13, -9, 9, 16, 14.5, 16), 9);

function bodyField(P) {
  const c = P.chest, ta = rad(P.tail.up), tl = 19 * P.tail.len;
  const tail = tubeField([0, 21, -21, 10, 0, 21 + Math.sin(ta) * tl * 0.55, -21 - Math.cos(ta) * tl * 0.55, 6.6, 0, 21 + Math.sin(ta) * tl, -21 - Math.cos(ta) * tl, 2.4]);
  return (x, y, z) => {
    let d = smin(ell(x, y, z, 0, 24.5, -2, 26.5, 20.5, 27.5), ell(x, y, z, 0, 44, 1.5, 19.5, 17, 19.5), 12);
    // a full throat: the chin runs into the chest without folding over it (a fold there draws a stray line)
    d = smin(d, ell(x, y, z, 0, 51, 8.5, 13.5, 10, 12), 8);
    if (c > 0) d = smin(d, ell(x, y, z, 0, 37 + 2 * c, 8.5 + 5 * c, 17, 15.5, 15), 8);
    return smin(d, tail.sdf(x, y, z), 6);
  };
}

const WING = (x, y, z) => {
  const main = smin(ell(x, y, z, 0, -9, 0.5, 3.2, 10.5, 6.6), ell(x, y, z, 0, -14.5, -0.6, 3.1, 9.5, 8.2), 3);
  const tips = Math.min(ell(x, y, z, 0, -20.5, -3.9, 2.6, 6.5, 3.4), ell(x, y, z, 0, -20, 0.6, 2.6, 5.9, 3.2), ell(x, y, z, 0, -17.6, 4.6, 2.5, 5.2, 3));
  return smin(main, tips, 0.9);
};

const FOOT = (() => {
  const TM = rad(27), toe = (a, L) => tubeField([0, 1.5, 0, 1.9, Math.sin(a) * L, 1.35, Math.cos(a) * L, 1.5]).sdf;
  const toes = [toe(-TM, 15.5), toe(0, 17.5), toe(TM, 15.5)];
  return (x, y, z) => {
    const r = Math.hypot(x, z), th = Math.atan2(x, z);
    const reach = 16.6 * (0.8 + 0.2 * Math.abs(Math.cos(Math.PI * th / TM)));
    const web = smax(Math.max(r - reach, (Math.abs(th) - TM) * r), Math.abs(y - 0.85) - 0.85, 0.8);
    const t = Math.min(toes[0](x, y, z), toes[1](x, y, z), toes[2](x, y, z));
    return smin(smin(t, web, 1.2), ell(x, y, z, 0, 1.7, 0, 2.7, 2, 2.7), 1);
  };
})();

// The spoon of the bill, hinge at the origin, pointing along +z. `top` and `bot` give the faces above the lip line.
function billField(wide, long, top, bot) {
  const a = BILL_W * 1.07 * wide, b = BILL_L * 1.04 * long, L = BILL_L * long;
  return (x, y, z) => {
    const f = clamp(z / L), ux = Math.abs(x) / a, uz = Math.max(z, 0) / b;
    const g = ux ** 2.6 + uz ** 3.4 - 1;
    const d2 = g / Math.max(Math.hypot(2.6 / a * ux ** 1.6, 3.4 / b * uz ** 2.4), 0.04);
    const lip = 2.6 * f * f, dome = 1 - 0.5 * Math.min(1, ux * ux);
    const dy = Math.max(y - (lip + top(f) * dome), lip + bot(f) * dome - y);
    return Math.max(smax(d2 + 0.7, dy + 0.7, 1.4) - 0.7, -z - 7);
  };
}

const cache = new Map();
function cached(key, make) { if (!cache.has(key)) { const g = make(); g.userData.keep = true; cache.set(key, g); } return cache.get(key); }

// --- the model ----------------------------------------------------------------------------------------------------
export function makeJuniper(o = {}) {
  const expr = o.expr || 'neutral', detail = o.detail ?? 1;
  if (!EXPR[expr]) throw new Error(`juniper: unknown expression "${expr}"`);
  const P = layer(BASE, EXPR[expr], o);
  // The skin's mesh is coarse on purpose. A toon outline is the same mesh pushed out by a few pixels; where a fine
  // mesh is hollow toward the camera (the neck, the root of the tail) its small triangles turn over under that push
  // and show as stray dashes. Triangles a few times wider than the outline cannot. Normals come from the field, so
  // shading stays smooth, and at this size the silhouette is still round to a fraction of a pixel. (toon.js now
  // guards against this itself, and a fine skin no longer dashes at the neck; the tail root seen end-on still reads
  // cleaner coarse.)
  const cell = 1.9 / detail;
  const root = new THREE.Group();
  root.name = 'juniper';
  const lit = (name, color, flags) => { const m = new THREE.MeshLambertMaterial({ color }); m.name = name; if (flags) m.userData.toon = flags; return m; };
  const flat = (name, color) => { const m = new THREE.MeshBasicMaterial({ color }); m.name = name; return m; };
  const mat = {
    fluff: lit('fluff', PALETTE.fluff), chest: lit('chest', PALETTE.chest, { outline: false }),
    blush: lit('blush', new THREE.Color(PALETTE.fluff).lerp(new THREE.Color(PALETTE.blush), 0.75 * clamp(P.blush)), { outline: false }),
    lid: lit('lid', PALETTE.fluff, { outline: false }),
    bill: lit('bill', PALETTE.bill), billLow: lit('billLow', PALETTE.billLow), skin: lit('skin', PALETTE.bill),
    tongue: lit('tongue', PALETTE.tongue, { outline: false }), sheen: lit('sheen', PALETTE.sheen, { outline: false }),
    mouth: flat('mouth', PALETTE.mouth), eye: flat('eye', PALETTE.eye), line: flat('line', PALETTE.line), lash: flat('lash', PALETTE.lash),
    nostril: flat('nostril', PALETTE.nostril), glint: flat('glint', PALETTE.glint),
  };
  for (const k of ['chest', 'blush', 'lid', 'sheen']) { mat[k].polygonOffset = true; mat[k].polygonOffsetFactor = -1; mat[k].polygonOffsetUnits = -2; }
  const parts = { fluff: new THREE.Group(), pale: new THREE.Group(), skin: new THREE.Group(), marks: new THREE.Group() };
  for (const k of Object.keys(parts)) { parts[k].name = k; root.add(parts[k]); }
  const add = (geo, material, matrix, { cast = true, part = 'marks', name = material.name } = {}) => {
    const m = place(new THREE.Mesh(geo, material), matrix || M4());
    m.name = name; m.castShadow = cast; m.receiveShadow = true;
    parts[part].add(m);
    return m;
  };

  // frames
  const sx = 1 / Math.sqrt(P.stretch);
  const Mb = chain(T(0, P.hop + 8, 0), RX(P.lean), S(sx, P.stretch, sx), T(0, -8, 0));
  const neck = V(0, 55, 3).applyMatrix4(Mb);
  const hc = neck.clone().add(V(0, 18 - P.head.dy, 2 + P.head.dz).applyAxisAngle(V(1, 0, 0), rad(P.lean * 0.35)));
  const Mh = chain(T(hc.x, hc.y - 0.8 * R, hc.z), RZ(P.head.tilt), T(0, 0.8 * R, 0), RY(P.head.yaw + P.turn), RX(-P.head.pitch));

  // --- feathers: body, head, tail and curl as one skin ---
  const tuft = tuftLine(P.tuft);
  const tb = { min: tuft.stem.min.map(v => v - 5), max: tuft.stem.max.map(v => v + 5) };
  const headF = (x, y, z) => {
    let d = skull(x, y, z);
    if (x > tb.min[0] && x < tb.max[0] && y > tb.min[1] && y < tb.max[1] && z > tb.min[2] && z < tb.max[2]) d = smin(d, tuft.stem.sdf(x, y, z), 4);
    return d;
  };
  const bodyF = bodyField(P), ib = inverse34(Mb), ih = inverse34(Mh);
  const toBody = (x, y, z) => [ib[0] * x + ib[1] * y + ib[2] * z + ib[3], ib[4] * x + ib[5] * y + ib[6] * z + ib[7], ib[8] * x + ib[9] * y + ib[10] * z + ib[11]];
  const toHead = (x, y, z) => [ih[0] * x + ih[1] * y + ih[2] * z + ih[3], ih[4] * x + ih[5] * y + ih[6] * z + ih[7], ih[8] * x + ih[9] * y + ih[10] * z + ih[11]];
  const tuftReach = Math.max(...tuft.stem.max, ...tuft.stem.min.map(v => -v), 32) + 6;
  const skinF = (x, y, z) => {
    const b = toBody(x, y, z), h = toHead(x, y, z);
    const farB = Math.hypot(b[0], b[1] - 27, b[2] + 6) - 47, farH = Math.hypot(h[0], h[1], h[2]) - tuftReach;
    if (farB > 4 && farH > 4) return Math.min(farB, farH);
    return smin(bodyF(b[0], b[1], b[2]) * Math.min(sx, P.stretch), headF(h[0], h[1], h[2]), 7);
  };
  const box = new THREE.Box3();
  for (const [m, lo, hi] of [[Mb, [-31, 0, -48], [31, 64, 33]], [Mh, [Math.min(-31, tb.min[0]), -30, Math.min(-30, tb.min[2])], [Math.max(31, tb.max[0]), Math.max(30, tb.max[1]), Math.max(31, tb.max[2])]]]) {
    for (let i = 0; i < 8; i++) box.expandByPoint(V(i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]).applyMatrix4(m));
  }
  box.expandByScalar(2);
  const skinGeo = meshSDF(skinF, [box.min.toArray(), box.max.toArray()], cell);
  add(skinGeo, mat.fluff, null, { part: 'fluff', name: 'feathers' });
  add(sweep(tuft.pts, t => tuft.radius(t) * 0.985, { radial: 14, capRings: 5 }), mat.fluff, Mh, { part: 'fluff', name: 'curl' });
  add(sweep(smoothCurve(WISP, 10), t => 2.4 - 1.35 * t, { radial: 10 }), mat.fluff, Mh, { part: 'fluff', name: 'wisp' });

  // cream chest: a patch of the same surface
  const chestGeo = surfacePatch(skinGeo, (x, y, z) => {
    const b = toBody(x, y, z), h = toHead(x, y, z);
    const oval = 1 - (b[0] / 15.5) ** 2 - ((b[1] - 26.5 - P.chest) / 21.5) ** 2;
    return Math.min(oval, b[2] * 0.1, (skull(h[0], h[1], h[2]) - 2.5) * 0.2);
  }, 0.12);
  add(chestGeo, mat.chest, null, { cast: false, part: 'pale' });

  // head-space helpers: a point on the skull by azimuth (toward her left) and elevation, and the frame there
  const onHead = (az, el, lift = 0) => {
    const d = [Math.sin(rad(az)) * Math.cos(rad(el)), Math.sin(rad(el)), Math.cos(rad(az)) * Math.cos(rad(el))];
    const p = surfaceAlong(skull, [0, 0, 0], d), n = gradient(skull, p);
    return V(p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift);
  };
  const frameAt = (az, el) => {
    const p = onHead(az, el), n = V(...gradient(skull, p.toArray()));
    const u = V(0, 1, 0).cross(n).normalize(), v = n.clone().cross(u).normalize();
    return { p, n, u, v };
  };
  const headLine = (points, radius, material, radial = 8) => {
    const path = smoothCurve(points.map(p => p.toArray()), Math.max(12, points.length * 5));
    return add(sweep(path, radius, { radial, ref: V(0, 0, 1) }), material, Mh, { cast: false });
  };

  // cheeks
  if (P.blush > 0.02) {
    const fs = [-1, 1].map(s => frameAt(s * 47, -17));
    const blushGeo = surfacePatch(skinGeo, (x, y, z) => {
      const h = toHead(x, y, z);
      let best = -1;
      for (const f of fs) {
        const dx = h[0] - f.p.x, dy = h[1] - f.p.y, dz = h[2] - f.p.z;
        const a = dx * f.u.x + dy * f.u.y + dz * f.u.z, b = dx * f.v.x + dy * f.v.y + dz * f.v.z, c = dx * f.n.x + dy * f.n.y + dz * f.n.z;
        best = Math.max(best, Math.min(1 - (a / 6.4) ** 2 - (b / 4.1) ** 2, 1 + c / 5));
      }
      return best;
    }, 0.14);
    add(blushGeo, mat.blush, null, { cast: false, part: 'fluff' });
  }

  // --- eyes ---
  const E = P.eyes, eyes = [];
  for (const s of [-1, 1]) {                         // -1 her right eye, +1 her left
    const az = s * 31 + P.look[0] * 6, el = 1 - P.look[1] * 6;
    const f = frameAt(az, el);
    const rx = 5 * E.size, ry = 6.3 * E.size * E.tall, rz = 2.7;
    const inner = -s;                                // toward the bill along u
    const basis = M4().makeBasis(f.u, f.v, f.n).setPosition(f.p.clone().addScaledVector(f.n, -1.0));
    const brow = () => {
      if (!P.brows.show) return;
      const B = P.brows, c = el + (ry + 4.2 + B.raise) / R * 57.3, pts = [];
      for (let i = 0; i <= 6; i++) {
        const q = i / 3 - 1;                         // -1..1 along the brow, +1 at the inner end
        pts.push(onHead(az + inner * q * 8.2 * (E.closed ? 1 : Math.min(1.15, E.size)), c + q * Math.sin(rad(B.tilt)) * 8.5 + 1.6 * (1 - q * q), 0.35));
      }
      headLine(pts, t => 1.0 * (0.5 + 0.5 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05))), mat.line);
    };
    if (E.closed) {
      const pts = [];
      if (E.closed === 'tight') {
        for (const [a, b] of [[-1, 0.9], [0.75, 0], [-1, -0.9]]) pts.push(onHead(az + inner * a * 8, el + b * 7, 0.4));
        add(sweep(pts.flatMap((p, i) => (i ? [pts[i - 1].clone().lerp(p, 0.5), p] : [p])), 0.9, { radial: 8, ref: V(0, 0, 1) }), mat.lash, Mh, { cast: false });
      } else {
        const up = E.closed === 'happy' ? -1 : 1;    // calm: a bowl; happy: an arch
        for (let i = 0; i <= 8; i++) { const q = i / 4 - 1; pts.push(onHead(az + q * 11.5, el + up * 7.5 * (q * q - 0.55), 0.4)); }
        headLine(pts, t => 1.02 * (0.45 + 0.55 * Math.sin(Math.PI * t)), mat.lash);
      }
      brow();
      continue;
    }
    const eye = add(new THREE.SphereGeometry(1, 40, 24), mat.eye, chain(Mh, basis, S(rx, ry, rz)), { cast: false, name: s < 0 ? 'eyeR' : 'eyeL' });
    eye.receiveShadow = false;
    eyes.push({ basis: chain(Mh, basis), rx, ry, rz, glint: E.glint });
    // lids: a cap of fluff over the top of the bead, lower at one end
    const lidIn = E.lid[0], lidOut = E.lid[1];
    if (Math.max(lidIn, lidOut) > 0.12) {
      const NT = 28, NS = 8, pos = [], nor = [], idx = [], edge = [];
      const at = (t, yy) => { const zz = Math.sqrt(Math.max(0, 1 - t * t - yy * yy)); return [t * rx * 1.05, yy * ry * 1.05, zz * rz * 1.22 + 0.05]; };
      for (let i = 0; i <= NT; i++) {
        const t = (i / NT * 2 - 1) * 0.999, chord = Math.sqrt(1 - t * t);
        const cover = lerp(lidOut, lidIn, (t * inner + 1) / 2), cut = (1 - 2 * cover) * chord;
        for (let j = 0; j <= NS; j++) {
          const yy = lerp(cut, chord, j / NS), p = at(t, yy);
          pos.push(...p); nor.push(p[0] / (rx * rx), p[1] / (ry * ry), p[2] / (rz * rz));
          if (j === 0) edge.push(V(p[0], p[1], p[2] + 0.3));
        }
      }
      for (let i = 0; i < NT; i++) for (let j = 0; j < NS; j++) { const a = i * (NS + 1) + j, b = a + NS + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
      g.normalizeNormals();
      add(g, mat.lid, chain(Mh, basis), { cast: false, part: 'fluff' });
      add(sweep(edge.slice(1, -1), t => 0.7 * (0.5 + 0.5 * Math.sin(Math.PI * t)), { radial: 8, ref: V(0, 0, 1) }), mat.lash, chain(Mh, basis), { cast: false });
    }
    brow();
  }

  // --- bill ---
  const B = P.bill, upDeg = 2 + B.lift + B.open * 9, loDeg = 2 - B.open * 40;
  const upper = cached('billUpper', () => meshSDF(billField(1, 1, f => 6.4 - 4 * f, () => 0), [[-13, -2, -7.5], [13, 10, 19.5]], 0.36));
  const lower = cached('billLower', () => meshSDF(billField(0.92, 0.94, () => -0.15, f => -(3.6 - 1.8 * f)), [[-12, -5.5, -7.5], [12, 4, 18.5]], 0.36));
  const Mup = chain(Mh, T(...HINGE), RX(-upDeg)), Mlo = chain(Mh, T(...HINGE), RX(-loDeg));
  add(lower, mat.billLow, Mlo, { part: 'skin', name: 'billLower' });
  add(upper, mat.bill, Mup, { part: 'skin', name: 'billUpper' });
  // a pale sheen along the top of the bill, a patch of its own surface
  const sheen = cached('billSheen', () => surfacePatch(upper, (x, y, z) => Math.min(1 - (x / 5.4) ** 2 - ((z - 6.8) / 2.9) ** 2, y - 3), 0.06));
  add(sheen, mat.sheen, Mup, { cast: false, part: 'skin' });
  for (const s of [-1, 1]) {
    const n = add(new THREE.SphereGeometry(1, 16, 10), mat.nostril, chain(Mup, T(s * BILL_W * 0.34, 5.02, BILL_L * 0.32), RY(s * 12), S(0.75, 0.3, 1.45)), { cast: false });
    n.receiveShadow = false;
  }
  if (B.open > 0.06) {
    const floor = cached('mouthFloor', () => meshSDF(billField(0.92 * 0.84, 0.94 * 0.93, () => 0.32, () => -0.6), [[-11, -2, -7.5], [11, 4.5, 17]], 0.36));
    const roof = cached('mouthRoof', () => meshSDF(billField(0.86, 0.94, () => 0.5, () => -0.36), [[-11.5, -2, -7.5], [11.5, 4.5, 17.5]], 0.36));
    add(floor, mat.mouth, Mlo, { cast: false }); add(roof, mat.mouth, Mup, { cast: false });
    add(new THREE.SphereGeometry(1, 24, 14), mat.mouth, chain(Mh, T(...HINGE), RX(-(upDeg + loDeg) / 2), T(0, 0, 2.2), S(8.2, 1.2 + B.open * 3.2, 3.4)), { cast: false });
    const ton = add(new THREE.SphereGeometry(1, 24, 14), mat.tongue, chain(Mlo, T(0, 0.75, BILL_L * 0.4), RX(-7), S(BILL_W * 0.5, 1.15, BILL_L * 0.3)), { cast: false, part: 'skin' });
    ton.receiveShadow = false;
  }
  // mouth corners: the crease that carries the smile onto the cheek
  if (Math.abs(B.smile) > 0.08) {
    for (const s of [-1, 1]) {
      const a0 = Math.atan(BILL_W * 1.06 / 24) * 57.3, e0 = Math.asin((HINGE[1] - 0.4) / R) * 57.3 - B.open * 4, pts = [];
      for (let i = 0; i <= 4; i++) { const q = i / 4; pts.push(onHead(s * (a0 + q * 12.5), e0 + B.smile * 7.5 * q * q, 0.3)); }
      headLine(pts, t => 0.72 * (1 - 0.75 * t), mat.line);
    }
  }

  // --- wings ---
  const wingGeo = cached('wing', () => meshSDF(WING, [[-4.5, -28.5, -10.5], [4.5, 3.5, 10.5]], 0.6));
  for (const s of [-1, 1]) {                         // +1 her left
    const w = s > 0 ? P.wingL : P.wingR;
    const local = chain(T(20.2, 45, -1), RZ(w.raise), RX(-w.swing), RY(w.twist), S(1, w.len, w.wide));
    const M = s > 0 ? chain(Mb, local) : chain(Mb, S(-1, 1, 1), local, S(-1, 1, 1));
    add(wingGeo, mat.fluff, M, { part: 'fluff', name: s > 0 ? 'wingL' : 'wingR' });
  }

  // --- legs and feet ---
  const footGeo = cached('foot', () => meshSDF(FOOT, [[-10.5, -0.6, -4], [10.5, 4.4, 19.5]], 0.34));
  for (const s of [-1, 1]) {
    const L = s > 0 ? P.legL : P.legR;
    const hip = V(s * 7.5, 10.5, 0).applyMatrix4(Mb);
    const heel = L.rel ? V(s * L.x, -2.5 + L.lift, L.z).applyMatrix4(Mb) : V(s * L.x, L.lift, L.z);
    const Mf = chain(T(heel.x, heel.y, heel.z), RY(s * L.heading), RX(L.pitch));
    add(footGeo, mat.skin, Mf, { part: 'skin', name: s > 0 ? 'footL' : 'footR' });
    const ankle = V(0, 1.7, 0).applyMatrix4(Mf), d = hip.clone().sub(ankle), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
    add(new THREE.CapsuleGeometry(2.5, len, 6, 18), mat.skin, M4().compose(ankle.clone().addScaledVector(d, 0.5), q, V(1, 1, 1)), { part: 'skin', name: 'leg' });
  }

  // --- catchlights ---
  const glints = [];
  const placeCatchlights = (camera, at = [-0.3, 0.36]) => {
    for (const g of glints) parts.marks.remove(g);
    glints.length = 0;
    root.updateMatrixWorld(true); camera.updateMatrixWorld(true);
    const inv = M4().copy(root.matrixWorld).invert();
    const right = V(1, 0, 0).transformDirection(camera.matrixWorld).transformDirection(inv), up = V(0, 1, 0).transformDirection(camera.matrixWorld).transformDirection(inv);
    for (const e of eyes) {
      const u = V(0, 0, 0).setFromMatrixColumn(e.basis, 0).normalize(), v = V(0, 0, 0).setFromMatrixColumn(e.basis, 1).normalize(), n = V(0, 0, 0).setFromMatrixColumn(e.basis, 2).normalize();
      for (const [ox, oy, r] of [[at[0], at[1], 0.34 * e.glint], [-at[0] * 0.95, -at[1] * 0.95, 0.15 * e.glint]]) {
        // the offset on screen, read in the eye's own plane, then up onto the bead
        const a = clamp(ox * right.dot(u) + oy * up.dot(u), -0.7, 0.7), b = clamp(ox * right.dot(v) + oy * up.dot(v), -0.7, 0.7), c = Math.sqrt(Math.max(0.05, 1 - a * a - b * b));
        const nn = u.clone().multiplyScalar(a / e.rx).addScaledVector(v, b / e.ry).addScaledVector(n, c / e.rz).normalize();
        const tu = u.clone().addScaledVector(nn, -u.dot(nn)).normalize(), tv = nn.clone().cross(tu);
        const pos = V(a * e.rx, b * e.ry, c * e.rz).applyMatrix4(e.basis).addScaledVector(nn, 0.07);
        const disc = place(new THREE.Mesh(new THREE.CircleGeometry(1, 28), mat.glint), M4().makeBasis(tu, tv, nn).setPosition(pos).multiply(S(r * e.rx, r * e.rx * 1.12, 1)));
        disc.name = 'glint';
        parts.marks.add(disc); glints.push(disc);
      }
    }
  };

  root.rig = { ...parts, placeCatchlights, materials: mat, pose: P,
    anchors: { head: hc.clone(), billTip: V(0, 2.6, BILL_L).applyMatrix4(Mup), tuft: tuft.top.clone().applyMatrix4(Mh) } };
  return root;
}

export default makeJuniper;
