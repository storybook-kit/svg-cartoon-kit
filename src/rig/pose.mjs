// Pose plumbing shared by the cast: layered parameters, facing, squash and
// stretch on finished parts.
import { mapPart } from '../figure.mjs';
import { mSquash, mChain, mRotate, mTranslate, sample } from '../core/geom.mjs';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Deep-merge parameter layers, later layers winning. Arrays are values.
export function layer(...layers) {
  const out = {};
  for (const l of layers) {
    if (!isObj(l)) continue;
    for (const [k, v] of Object.entries(l)) {
      if (v === undefined) continue;
      out[k] = isObj(v) && isObj(out[k]) ? layer(out[k], v) : isObj(v) ? layer(v) : v;
    }
  }
  return out;
}

// Add the numbers of `delta` onto `base`, key by key, in depth.
export function addInto(base, delta) {
  const out = { ...base };
  for (const [k, v] of Object.entries(delta || {})) {
    if (isObj(v)) out[k] = addInto(isObj(out[k]) ? out[k] : {}, v);
    else if (typeof v === 'number') out[k] = (typeof out[k] === 'number' ? out[k] : 0) + v;
  }
  return out;
}

export const xf = (parts, m) => parts.map((p) => mapPart(p, m));

// Mirror parts left-right about x.
export const mirrorX = (parts, x = 0) => xf(parts, [-1, 0, 0, 1, 2 * x, 0]);

// Squash and stretch finished parts about a pivot: k > 1 stretches along
// `deg` (90 is upright) and thins across it, keeping the area.
export const squashParts = (parts, k, pivot = [0, 0], deg = 90) => (Math.abs(k - 1) < 1e-6 ? parts : xf(parts, mSquash(k, deg, pivot[0], pivot[1])));

// A body's own frame: stretch along its upright axis, lean about a pivot
// (positive leans toward +x), then lift.
export function frame({ pivot = [0, 0], stretch = 1, lean = 0, lift = 0, shift = 0 } = {}) {
  return mChain(mSquash(stretch, 90, pivot[0], pivot[1]), mRotate(lean, pivot[0], pivot[1]), mTranslate(shift, -lift));
}

// Stand a figure in water `depth` units deep: everything sinks by depth, is
// cut at the waterline, and the waterline becomes the ground point (y = 0),
// so reflect(placed, groundY) joins on exactly. The contact shadow goes; the
// figure carries `wade` so a scene can draw ripples where it stands.
export function wadeCut(fig, depth) {
  const down = mTranslate(0, depth);
  const gone = new Set();
  const parts = [];
  for (const p0 of fig.parts) {
    const p = mapPart(p0, down);
    if (p.clip && gone.has(p.clip)) { gone.add(p.name); continue; }
    if (!p.pts || p.clip) { parts.push(p); continue; }
    const ys = p.pts.map((q) => q[1]);
    if (Math.max(...ys) <= 0) { parts.push(p); continue; }
    if (Math.min(...ys) >= 0) { gone.add(p.name); continue; }
    if (p.closed) {
      const dense = sample(p.pts, { closed: true, smooth: p.smooth, per: 6 });
      const cut = [];
      for (let i = 0; i < dense.length; i++) {
        const a = dense[i], b = dense[(i + 1) % dense.length];
        if (a[1] <= 0) cut.push([a[0], a[1]]);
        if ((a[1] <= 0) !== (b[1] <= 0)) { const t = a[1] / (a[1] - b[1]); cut.push([a[0] + (b[0] - a[0]) * t, 0]); }
      }
      if (cut.length < 3) { gone.add(p.name); continue; }
      parts.push({ ...p, pts: cut, smooth: 0 });
    } else {
      const run = [];
      for (const q of sample(p.pts, { closed: false, smooth: p.smooth, per: 6 })) { if (q[1] <= 0) run.push([q[0], q[1]]); else if (run.length) break; }
      if (run.length < 2) { gone.add(p.name); continue; }
      parts.push({ ...p, pts: run });
    }
  }
  const anchors = fig.anchors ? Object.fromEntries(Object.entries(fig.anchors).map(([k, v]) => [k, [v[0], v[1] + depth]])) : undefined;
  return { ...fig, parts, anchors, contact: null, wade: depth, ground: [0, 0] };
}
