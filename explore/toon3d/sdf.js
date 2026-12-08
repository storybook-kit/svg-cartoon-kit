// SPDX-License-Identifier: AGPL-3.0-only
// Small signed-distance and mesh helpers for the toon 3D models. Pure functions, no randomness.
import * as THREE from 'three';

export const rad = d => d * Math.PI / 180;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// Smooth minimum / maximum (polynomial): the two fields blend over a width of k.
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);

// Distance to an ellipsoid (first-order estimate, exact on the surface).
export function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.hypot(px, py, pz);
  if (k0 < 1e-5) return -Math.min(rx, ry, rz);
  return k0 * (k0 - 1) / Math.hypot(px / rx, py / ry, pz / rz);
}

// Distance to a tube along a polyline whose radius changes from point to point.
// pts: flat [x, y, z, r, ...]. Returns { sdf(x, y, z), min, max } with the tube's bounding box.
export function tubeField(pts) {
  const n = pts.length / 4, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) {
    min[a] = Math.min(min[a], pts[i * 4 + a] - pts[i * 4 + 3]); max[a] = Math.max(max[a], pts[i * 4 + a] + pts[i * 4 + 3]);
  }
  const sdf = (x, y, z) => {
    let best = Infinity;
    for (let i = 0; i < n - 1; i++) {
      const o = i * 4, ax = pts[o], ay = pts[o + 1], az = pts[o + 2], ra = pts[o + 3];
      const bx = pts[o + 4] - ax, by = pts[o + 5] - ay, bz = pts[o + 6] - az, rb = pts[o + 7];
      const px = x - ax, py = y - ay, pz = z - az;
      const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1));
      const d = Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
      if (d < best) best = d;
    }
    return best;
  };
  return { sdf, min, max };
}

// A smooth curve through 3D key points (centripetal Catmull-Rom), as `count` Vector3.
export function smoothCurve(points, count) {
  const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  return c.getSpacedPoints(count - 1);
}

// The part of a mesh's surface where mask(x, y, z) > 0, as its own geometry lifted a little along the normals:
// a crisp-edged colour patch (chest, cheek) that follows the surface exactly. Triangles crossing the edge are cut
// where the mask changes sign (found by bisection, so the edge does not follow the mesh's own grid).
export function surfacePatch(geometry, mask, lift = 0.1) {
  const pos = geometry.attributes.position, nor = geometry.attributes.normal, index = geometry.index;
  const m = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) m[i] = mask(pos.getX(i), pos.getY(i), pos.getZ(i));
  const P = [], N = [];
  const vert = i => [pos.getX(i), pos.getY(i), pos.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i), m[i]];
  const cross = (a, b) => {
    let lo = 0, hi = 1;                              // a is inside (mask > 0), b outside
    for (let k = 0; k < 10; k++) { const t = (lo + hi) / 2; if (mask(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t) > 0) lo = t; else hi = t; }
    const t = (lo + hi) / 2, v = [];
    for (let k = 0; k < 6; k++) v.push(a[k] + (b[k] - a[k]) * t);
    v.push(0);
    return v;
  };
  const emit = v => { const l = Math.hypot(v[3], v[4], v[5]) || 1, nx = v[3] / l, ny = v[4] / l, nz = v[5] / l; P.push(v[0] + nx * lift, v[1] + ny * lift, v[2] + nz * lift); N.push(nx, ny, nz); };
  const tris = index ? index.count / 3 : pos.count / 3;
  for (let t = 0; t < tris; t++) {
    const ids = [0, 1, 2].map(k => index ? index.getX(t * 3 + k) : t * 3 + k);
    const inside = ids.map(i => m[i] > 0), count = inside.filter(Boolean).length;
    if (!count) continue;
    const tri = ids.map(vert);
    let poly = tri;
    if (count < 3) {
      poly = [];
      for (let k = 0; k < 3; k++) {
        const a = tri[k], b = tri[(k + 1) % 3], ia = inside[k], ib = inside[(k + 1) % 3];
        if (ia) poly.push(a);
        if (ia !== ib) poly.push(ia ? cross(a, b) : cross(b, a));
      }
    }
    for (let k = 1; k < poly.length - 1; k++) { emit(poly[0]); emit(poly[k]); emit(poly[k + 1]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return g;
}

// Where a ray from `origin` along the unit `dir` leaves a closed field (negative inside), by bisection.
export function surfaceAlong(sdf, origin, dir, far = 80) {
  let lo = 0, hi = far;
  for (let k = 0; k < 28; k++) { const t = (lo + hi) / 2; if (sdf(origin[0] + dir[0] * t, origin[1] + dir[1] * t, origin[2] + dir[2] * t) < 0) lo = t; else hi = t; }
  const t = (lo + hi) / 2;
  return [origin[0] + dir[0] * t, origin[1] + dir[1] * t, origin[2] + dir[2] * t];
}

// Unit gradient of a field at a point.
export function gradient(sdf, p, h = 0.05) {
  const gx = sdf(p[0] + h, p[1], p[2]) - sdf(p[0] - h, p[1], p[2]), gy = sdf(p[0], p[1] + h, p[2]) - sdf(p[0], p[1] - h, p[2]), gz = sdf(p[0], p[1], p[2] + h) - sdf(p[0], p[1], p[2] - h);
  const l = Math.hypot(gx, gy, gz) || 1;
  return [gx / l, gy / l, gz / l];
}
