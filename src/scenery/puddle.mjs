// Puddles: the best puddle and every stage of its drying, the many puddles of a rainy
// evening, rain rings, a floating leaf, and the helper that draws a puddle with its
// reflections.
//
//   puddle({ rx, ry, level, dry })     one puddle bed, local units, centre at 0,0
//   PUDDLE_STAGES                      the book's stages as { level, dry } presets
//   drawPuddle({ doc, draw }, pud, { figures, sky, horizon, over })   markup: puddle + reflections
//   puddleField({ w, h, top, plane })  many placed puddles of every size
//   rainRings({ rx, ry, count })       rings spreading on water, to draw over a puddle
//   wadeRings({ rx, squash })          ripples round someone standing in the water
//   splash({ r, count })               a crown of water and flying droplets
//   floatingLeaf({ len })              a leaf afloat, with a `seat` anchor
import { ellipsePts } from '../core/geom.mjs';
import { mix } from '../core/color.mjs';
import { figure, place, reflect } from '../figure.mjs';
import { clipPathFor } from '../styles/base.mjs';
import { g as group } from '../core/svg.mjs';
import { PAL, stream, blob, blade, lens, crescent, arc, softPoly, clamp, mixn, scalePts, shiftPts } from './shapes.mjs';
import { plane as makePlane } from './ground.mjs';

// The stages of the best puddle through the book. `level` is how much of the bed's
// radius still holds water; `dry` (once the water is gone) runs from a dark damp patch
// (0) through cracking at the edges to dry cracked mud like a jigsaw (1).
export const PUDDLE_STAGES = {
  full: { level: 1 },            // big enough for Bertram with room to spare
  rim: { level: 0.93 },          // drawn back a little: a thin dark rim of wet mud all round
  bertram: { level: 0.74 },      // Bertram could only just fit
  pair: { level: 0.47 },         // fits Juniper and Fennel together
  juniper: { level: 0.2 },       // a thin pool no bigger than Juniper
  damp: { level: 0, dry: 0.3 },  // a damp patch, paling and cracking at its edges
  cracked: { level: 0, dry: 1 }, // dry cracked mud
};

// --- dry mud: plates between cracks, from a Voronoi diagram of scattered sites ---
function clipHalf(poly, a, b) {
  // keep the part of poly nearer to a than to b
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1];
  const side = (p) => (p[0] - mx) * nx + (p[1] - my) * ny;
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const sp = side(p), sq = side(q);
    if (sp <= 0) out.push(p);
    if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}

function plates(outline, count, rnd) {
  // sites inside the unit outline, kept apart so the plates are of a size
  const sites = [];
  const minD = 1.55 / Math.sqrt(count);
  let guard = 0;
  while (sites.length < count && guard++ < count * 60) {
    const a = rnd.range(0, 6.283), d = Math.sqrt(rnd.next()) * 0.97;
    const p = [Math.cos(a) * d, Math.sin(a) * d];
    if (sites.some((s) => Math.hypot(s[0] - p[0], s[1] - p[1]) < minD)) continue;
    sites.push(p);
  }
  return sites.map((s) => {
    let poly = outline;
    for (const o of sites) if (o !== s && poly.length) poly = clipHalf(poly, s, o);
    const cx = poly.reduce((v, p) => v + p[0], 0) / (poly.length || 1), cy = poly.reduce((v, p) => v + p[1], 0) / (poly.length || 1);
    return { poly, cx, cy, r: Math.hypot(cx, cy) };
  }).filter((c) => c.poly.length >= 3);
}

function inset(poly, cx, cy, gap) {
  // drop corners that sit almost on top of each other, then pull the rest toward the middle
  const kept = poly.filter((p, i) => { const q = poly[(i + 1) % poly.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > gap * 1.2; });
  return kept.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy) || 1; const k = Math.max(0.2, 1 - gap / d); return [cx + (x - cx) * k, cy + (y - cy) * k]; });
}

// One puddle bed. Local units, centre at 0,0; rx, ry are the full bed (ry already
// flattened for the view: use plane.ry).
//   level     1 full ... 0 no water (see PUDDLE_STAGES)
//   dry       with level 0: 0 damp patch ... 1 dry cracked mud
//   sky       [far, near] colours of the water when drawn without reflections
//   tint      0..1 strength of the water's own tint over what it reflects
//   streaks   number of streaks of light on the water
//   sparkles  number of small glints near the far rim
//   wobble    how irregular the outline is (0 a true ellipse)
//   plateCount number of plates in the cracked mud
//   sink      [x, y] the bed's deepest point, from its centre: the water draws back toward it as the
//             level falls, and the damp patch it leaves lies round it
// Parts in order: the bed, 'water', then everything that lies on the water (drawPuddle
// puts the reflections between 'water' and what follows it).
export function puddle({ rx = 500, ry = 120, level = 1, dry = 0, seed = 1, sky = null, streaks = 4, sparkles = 2, tint = 0.16, wobble = 0.035, plateCount = 22, sink = [0, 0], pal = PAL } = {}) {
  const mud = pal.mud, wat = pal.water;
  const rnd = stream(seed, 'puddle');
  const n = 14;
  // one unit outline shared by every ring, so the stages nest like tide marks
  const unit = blob(0, 0, 1, 1, { n, wobble, rnd, turn: 0.1 });
  const ring = (k, dx = 0, dy = 0) => unit.map(([x, y]) => [x * rx * k + dx, y * ry * k + dy]);
  const parts = [];
  const hasWater = level > 0.02;
  const full = level > 0.985;

  // the wet margin round a full puddle, or the pale drying bed of a shrunken one
  if (full) {
    parts.push({ name: 'halo', pts: ring(1.12, 0, ry * 0.02), fill: mud.wet, width: 0, shade: 0, opacity: 0.5, material: 'ground' });
  } else {
    const paleness = hasWater ? clamp((1 - level) * 1.6, 0.25, 1) : 1;
    parts.push({ name: 'halo', pts: ring(1.1, 0, ry * 0.02), fill: mix(mud.mid, mud.dry, 0.55), width: 0, shade: 0, opacity: 0.55, material: 'ground' });
    parts.push({ name: 'bed', pts: ring(1.0), fill: mix(mud.mid, mud.pale, 0.35 + 0.5 * paleness), width: 0, shade: 0, material: 'ground' });
    // tide marks: where the edge stood before
    const tr = stream(seed, 'puddle/tide');
    const marks = hasWater ? Math.round((1 - level) * 4) : 2;
    for (let i = 0; i < marks; i++) {
      const k = mixn(1, Math.max(level, 0.3), (i + 0.6) / (marks + 0.6));
      parts.push({ name: `tide${i}`, kind: 'line', closed: true, pts: ring(k, sink[0] * (1 - k), sink[1] * (1 - k)), color: mix(mud.mid, mud.dry, 0.2), width: Math.max(1.5, ry * 0.022), opacity: 0.4 * tr.range(0.7, 1), clip: 'bed', material: 'ground' });
    }
  }

  if (hasWater) {
    const sx = sink[0] * (1 - level), sy = sink[1] * (1 - level);
    if (!full) {
      // dark wet mud close to the water, where it has only just drawn back
      const wetK = Math.min(0.985, level + Math.max(0.05, (1 - level) * 0.42));
      parts.push({ name: 'wet', pts: ring(wetK, sx, sy), fill: mud.wet, width: 0, shade: 0, opacity: 0.82, clip: 'bed', material: 'wet' });
    }
    // the far bank, seen as a dark edge above the water
    parts.push({ name: 'bank', pts: ring(level * 1.012, sx, sy - ry * level * 0.055), fill: mud.dark, width: 0, shade: 0, material: 'ground' });
    const [farC, nearC] = sky || [mix(wat.silver, '#ffffff', 0.45), mix(wat.silver, wat.deep, 0.5)];
    parts.push({ name: 'water', pts: ring(level, sx, sy), fill: { stops: [[0, farC], [0.55, mix(farC, nearC, 0.5)], [1, nearC]], from: [0.5, 0], to: [0.5, 1] }, width: Math.min(0.8, Math.max(0.3, rx * level / 160)), shade: 0, light: 1, material: 'wet' });
    // everything from here lies on the water, over the reflections
    const wr = rx * level, wy = ry * level;
    parts.push({ name: 'tint', pts: ring(level * 1.02, sx, sy), fill: wat.deep, clip: 'water', width: 0, shade: 0, opacity: tint, material: 'wet' });
    parts.push({ name: 'deep', pts: ring(level * 1.04, sx, sy + wy * 1.35), fill: wat.deep, clip: 'water', width: 0, shade: 0, opacity: tint * 1.4, material: 'wet' });
    // the bright edge where the far bank meets the water
    parts.push({ name: 'shine', kind: 'mark', pts: crescent(sx, sy + wy * 0.015, wr * 0.985, wy * 0.985, 205, 335, 0.09, 12), fill: wat.shine, clip: 'water', opacity: 0.85, material: 'wet' });
    const sr = stream(seed, 'puddle/streaks');
    for (let i = 0; i < streaks; i++) {
      const fy = mixn(-0.35, 0.72, (i + sr.range(0.2, 0.8)) / streaks);
      const half = Math.sqrt(Math.max(0, 1 - fy * fy));
      const fx = sr.range(-0.7, 0.7) * half;
      const l = wr * sr.range(0.07, 0.17) * (0.6 + 0.4 * half);
      parts.push({ name: `streak${i}`, kind: 'mark', pts: lens(sx + fx * wr - l, sy + fy * wy, sx + fx * wr + l, sy + fy * wy, Math.max(1.5, wy * 0.022)), fill: wat.shine, clip: 'water', opacity: sr.range(0.55, 0.85), material: 'wet' });
    }
    const gr = stream(seed, 'puddle/sparkles');
    for (let i = 0; i < sparkles; i++) {
      const a = gr.range(200, 340) * Math.PI / 180, s = Math.max(5, wy * gr.range(0.07, 0.11));
      const x = sx + Math.cos(a) * wr * 0.8, y = sy + Math.sin(a) * wy * 0.7;
      parts.push({ name: `sparkle${i}`, kind: 'mark', pts: [[x, y - s * 1.5], [x + s * 0.22, y - s * 0.22], [x + s * 1.5, y], [x + s * 0.22, y + s * 0.22], [x, y + s * 1.5], [x - s * 0.22, y + s * 0.22], [x - s * 1.5, y], [x - s * 0.22, y - s * 0.22]], smooth: 0.25, fill: wat.shine, opacity: 0.95, material: 'wet' });
    }
    // the near lip of mud, catching the light
    parts.push({ name: 'lip', kind: 'line', pts: arc(sx, sy + wy * 0.03, wr * 1.004, wy * 1.02, 22, 158, 10), color: mix(mud.dry, '#ffffff', 0.25), width: Math.max(2, wy * 0.028), taper: [1, 1], opacity: 0.75, material: 'ground' });
  } else {
    // no water: a damp patch that pales and cracks from the outside in
    const dampK = mixn(0.86, 0.0, clamp(dry));
    if (dampK > 0.05) {
      parts.push({ name: 'damp', pts: ring(dampK, sink[0] * (1 - dampK), sink[1] * (1 - dampK)), fill: mix(mud.wet, mud.mid, 0.25 + 0.4 * dry), clip: 'bed', width: 0, shade: 0, opacity: 0.9, material: 'ground' });
      parts.push({ name: 'dampcore', pts: ring(dampK * 0.62, rx * 0.03 + sink[0] * (1 - dampK * 0.62), ry * 0.05 + sink[1] * (1 - dampK * 0.62)), fill: mud.wet, clip: 'bed', width: 0, shade: 0, opacity: 0.55, material: 'ground' });
    }
    const pr = stream(seed, 'puddle/plates');
    const cells = plates(unit, plateCount, pr);
    const gap = mixn(0.035, 0.05, dry);
    const edgeOnly = 1 - mixn(0.28, 1.05, clamp(dry));
    const shown = cells.filter((c) => c.r >= edgeOnly);
    if (shown.length) {
      // the cracks: dark mud showing between the plates
      shown.forEach((c, i) => {
        parts.push({ name: `crack${i}`, pts: softPoly(c.poly.map(([x, y]) => [x * rx, y * ry]), 2), fill: mud.crack, clip: 'bed', width: 0, shade: 0, material: 'ground' });
      });
      shown.forEach((c, i) => {
        const tone = mix(mud.dry, mud.pale, pr.range(0.15, 0.95));
        const poly = inset(c.poly, c.cx, c.cy, gap).map(([x, y]) => [x * rx, y * ry]);
        if (poly.length < 3) return;
        parts.push({ name: `plate${i}`, pts: softPoly(poly, Math.max(2, ry * 0.035), { rnd: pr, wobble: Math.min(rx, ry * 3) * 0.006 }), fill: tone, clip: 'bed', width: 0, shade: 0.3, material: 'ground',
          shadow: null });
        // each plate curls up a little: a paler edge on the side toward the light
        parts.push({ name: `curl${i}`, kind: 'mark', pts: shiftPts(scalePts(poly, 0.82, c.cx * rx, c.cy * ry), -rx * 0.004, -ry * 0.02), smooth: 0.8, fill: mix(tone, '#ffffff', 0.22), clip: `plate${i}`, opacity: 0.7, material: 'ground' });
      });
    }
  }
  const wl = Math.max(level, 0.001);
  return figure('puddle', parts, {
    bed: { rx, ry }, level,
    anchors: { centre: [sink[0] * (1 - level), sink[1] * (1 - level)], far: [0, -ry * wl], near: [0, ry * wl], left: [-rx * wl, 0], right: [rx * wl, 0] },
  });
}

// Draw a placed puddle with its reflections. Returns markup.
//
//   drawPuddle({ doc, draw }, pud, {
//     sky,        the page's sky figure: mirrored in the horizon line and shown in the water
//     horizon,    page y of that mirror line (default: the far edge of the sky figure)
//     clouds,     placed cloud figures, mirrored the same way
//     skyShift,   px to slide the mirrored sky down (+) or up (-), to choose which clouds the water holds
//     figures,    placed figures standing at or in the puddle: each is mirrored in its own
//                 ground line (fig.ground[1]) and clipped to the water. An entry may also be
//                 { fig, waterY, opacity } to set the mirror line or strength by hand
//     over,       figures drawn on the water, clipped to it (rain rings)
//     strength,   0..1 opacity of the reflected figures (default 0.82)
//   })
//
// Order: bed and water, mirrored sky and clouds, mirrored figures, then the water's
// tint, shine and streaks from the puddle figure itself.
export function drawPuddle({ doc, draw }, pud, { sky = null, horizon = null, clouds = [], skyShift = 0, figures = [], over = [], strength = 0.82 } = {}) {
  const iw = pud.parts.findIndex((p) => p.name === 'water');
  if (iw < 0) return draw(pud);
  const water = pud.parts[iw];
  const under = { ...pud, parts: pud.parts.slice(0, iw + 1) };
  const top = { ...pud, name: pud.name + ':surface', contact: null, parts: pud.parts.slice(iw + 1).map((p) => (p.clip === 'water' ? { ...p, clip: undefined } : p)) };
  const onWater = top.parts.filter((p) => !['lip', 'sparkle0', 'sparkle1', 'sparkle2', 'sparkle3'].includes(p.name));
  const above = top.parts.filter((p) => !onWater.includes(p));
  const clip = clipPathFor(doc, water);
  const inside = [];
  if (sky) {
    const hz = (horizon ?? Math.max(...sky.parts[0].pts.map((p) => p[1]))) + skyShift / 2;
    // the near water mirrors sky from above the top of the page: carry the zenith colour down
    const zenith = sky.parts[0].fill?.stops?.[0]?.[1];
    if (zenith) inside.push(draw({ ...under, name: 'puddle:zenith', contact: null, parts: [{ ...water, name: 'zenith', fill: zenith, width: 0 }] }, { reflected: true }));
    inside.push(draw(reflect(sky, hz), { reflected: true }));
    for (const c of clouds) inside.push(draw(reflect(c, hz), { reflected: true }));
  }
  for (const entry of figures) {
    if (!entry) continue;
    const f = entry.fig || entry;
    const y = entry.waterY ?? f.ground[1];
    const o = entry.opacity ?? strength;
    inside.push(group({ opacity: o }, draw(reflect(f, y), { reflected: true })));
  }
  inside.push(draw({ ...top, parts: onWater }));
  for (const f of over) inside.push(draw(f));
  return group({}, draw(under), group({ 'clip-path': clip }, inside), above.length ? draw({ ...top, parts: above }) : '');
}

// Rings spreading where raindrops land. Local units, centre 0,0, to lay over a puddle
// of radii rx, ry (draw it through drawPuddle's `over`, or place it on any water).
export function rainRings({ rx = 500, ry = 120, count = 6, seed = 1, size = [0.08, 0.2], color = null, pal = PAL } = {}) {
  const rnd = stream(seed, 'rainRings');
  const c = color || pal.water.shine;
  const parts = [];
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard++ < count * 40) {
    const a = rnd.range(0, 6.283), d = Math.sqrt(rnd.next()) * 0.82;
    const s = rnd.range(size[0], size[1]);
    const p = { x: Math.cos(a) * d, y: Math.sin(a) * d, s };
    if (spots.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < (q.s + s) * 1.25)) continue;
    spots.push(p);
  }
  spots.forEach((p, i) => {
    const x = p.x * rx, y = p.y * ry;
    const rings = p.s > mixn(size[0], size[1], 0.5) ? 3 : 2;
    for (let j = 0; j < rings; j++) {
      const k = (j + 1) / rings;
      parts.push({ name: `ring${i}_${j}`, kind: 'line', closed: true, pts: ellipsePts(x, y, rx * p.s * k, Math.max(2, ry * p.s * k), 10), color: c, width: Math.max(1.5, ry * 0.02 * (1.3 - k * 0.5)), taper: [0, 0], opacity: 0.9 - 0.45 * k, material: 'wet' });
    }
    // the drop's little crown at the middle
    parts.push({ name: `plip${i}`, kind: 'mark', pts: ellipsePts(x, y - ry * p.s * 0.1, Math.max(2, rx * p.s * 0.09), Math.max(2.5, ry * p.s * 0.5), 8), fill: c, opacity: 0.9, material: 'wet' });
  });
  return figure('rainRings', parts);
}

// Rings round someone standing in the water. Local units, centre 0,0 (their waterline).
//   rx   radius of the widest ring     squash   height / width of the ground there
export function wadeRings({ rx = 60, squash = 0.25, count = 2, seed = 1, color = null, pal = PAL } = {}) {
  const rnd = stream(seed, 'wadeRings');
  const c = color || pal.water.shine;
  const parts = [];
  for (let i = 0; i < count; i++) {
    const k = (i + 1) / count;
    // each ring is broken into two arcs, front and back, so it reads as a ripple and not a hoop
    const r = rx * (0.5 + 0.5 * k), ry = r * squash;
    const a0 = rnd.range(-20, 20);
    parts.push({ name: `ring${i}a`, kind: 'line', pts: arc(0, 0, r, ry, a0 + 15, a0 + 165, 8), color: c, width: Math.max(1.5, rx * 0.035 * (1.2 - 0.5 * k)), taper: [1, 1], opacity: 0.95 - 0.35 * k, material: 'wet' });
    parts.push({ name: `ring${i}b`, kind: 'line', pts: arc(0, 0, r, ry, a0 + 200, a0 + 330, 8), color: c, width: Math.max(1.2, rx * 0.028 * (1.2 - 0.5 * k)), taper: [1, 1], opacity: 0.7 - 0.3 * k, material: 'wet' });
  }
  return figure('wadeRings', parts);
}

// A splash: a crown of water thrown up where someone lands, and droplets flying from
// it. Local units, centre 0,0 at the waterline; draw it behind (and a second, smaller
// one in front of) whoever is splashing.
//   r        how far the farthest droplets fly      count   number of droplets
//   squash   height / width of the ground there     fan     degrees of arc the spray covers (180 = all round and up)
export function splash({ r = 150, count = 14, squash = 0.3, fan = 170, seed = 1, color = null, pal = PAL } = {}) {
  const rnd = stream(seed, 'splash');
  const c = color || mix(pal.water.silver, '#ffffff', 0.35);
  const parts = [];
  const a0 = -90 - fan / 2, a1 = -90 + fan / 2;
  const dir = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  // the crown: tongues of water leaning outward from a ring at the waterline
  const tongues = Math.max(5, Math.round(fan / 26));
  for (let i = 0; i < tongues; i++) {
    const deg = mixn(a0 + 8, a1 - 8, (i + rnd.range(0.25, 0.75)) / tongues);
    const [ux, uy] = dir(deg);
    const bx = ux * r * 0.3, by = Math.max(-r * 0.04, uy * r * 0.3 * squash);
    const len = r * rnd.range(0.34, 0.56) * (0.7 + 0.3 * -uy);
    const tx = bx + ux * len * 0.75, ty = by + uy * len - len * 0.25;
    parts.push({ name: `tongue${i}`, group: 'crown', pts: blade(bx, by, tx, ty, { width: r * rnd.range(0.1, 0.15), bend: ux * 0.35, belly: 0.35, n: 5, base: 0.9 }), fill: c, width: 0.6, shade: 0.3, light: 1, material: 'wet' });
  }
  parts.push({ name: 'ring', kind: 'line', closed: true, pts: ellipsePts(0, 0, r * 0.42, r * 0.42 * squash, 12), color: pal.water.shine, width: Math.max(1.5, r * 0.02), taper: [0, 0], opacity: 0.8, material: 'wet' });
  // droplets, each pointing back the way it came
  for (let i = 0; i < count; i++) {
    const deg = mixn(a0, a1, (i + rnd.range(0.1, 0.9)) / count);
    const [ux, uy] = dir(deg);
    const d = r * rnd.range(0.62, 1), s = r * rnd.range(0.028, 0.055);
    const x = ux * d, y = uy * d * (0.75 + 0.25 * -uy) - r * 0.12;
    const drop = [[-ux * s * 1.9, -uy * s * 1.9], [-uy * s * 0.5 - ux * s * 0.5, ux * s * 0.5 - uy * s * 0.5], [-uy * s * 0.62 + ux * s * 0.2, ux * s * 0.62 + uy * s * 0.2], [ux * s * 0.8, uy * s * 0.8], [uy * s * 0.62 + ux * s * 0.2, -ux * s * 0.62 + uy * s * 0.2], [uy * s * 0.5 - ux * s * 0.5, -ux * s * 0.5 - uy * s * 0.5]];
    parts.push({ name: `drop${i}`, pts: drop.map(([px, py]) => [x + px, y + py]), fill: c, width: 0.5, shade: 0.2, light: 1, material: 'wet' });
  }
  return figure('splash', parts);
}

// Many puddles of every size across the yard, already placed, far ones first.
//   count     how many                 size   [min, max] bed rx at scale 1
//   clear     [{ cx, cy, rx, ry }] ellipses to keep free (the best puddle, the cast)
//   include   extra puddles to add by hand: [{ x, y, rx }] (one just right for a snail)
//   rings     true to add rain rings to the larger ones
// Each entry is a placed puddle figure; draw it with draw(fig) or through drawPuddle
// for reflections. entry.rings (when asked for) is a placed rainRings figure.
export function puddleField({ w = 3000, h = 1500, top = 850, plane: pl = makePlane(), count = 14, size = [40, 190], seed = 1, clear = [], include = [], rings = false, sky = null, pal = PAL } = {}) {
  const rnd = stream(seed, 'puddleField');
  const spots = include.map((p) => ({ ...p, fixed: true }));
  let guard = 0;
  while (spots.length < count + include.length && guard++ < count * 60) {
    const y = top + (h - top) * rnd.range(0.06, 0.97);
    const x = rnd.range(0.02, 0.98) * w;
    const rx = mixn(size[0], size[1], rnd.next() ** 1.8) * pl.scale(y);
    const ry = pl.ry(rx, y);
    if (clear.some((c) => ((x - c.cx) / (c.rx + rx * 1.3)) ** 2 + ((y - c.cy) / (c.ry + ry * 1.6)) ** 2 < 1)) continue;
    if (spots.some((s) => Math.abs(s.x - x) < (s.rx + rx) * 1.25 && Math.abs(s.y - y) < (pl.ry(s.rx, s.y) + ry) * 1.8)) continue;
    spots.push({ x, y, rx });
  }
  return spots.sort((a, b) => a.y - b.y).map((s, i) => {
    const ry = Math.max(3, pl.ry(s.rx, s.y));
    const fig = place(puddle({ rx: s.rx, ry, seed: seed * 613 + i, streaks: s.rx > 60 ? 2 : 1, sparkles: 0, wobble: 0.05, sky, pal }), { x: s.x, y: s.y });
    if (rings && s.rx > 45) fig.rings = place(rainRings({ rx: s.rx, ry, count: s.rx > 110 ? 3 : 1, size: [0.16, 0.3], seed: seed * 71 + i, pal }), { x: s.x, y: s.y });
    return fig;
  });
}

// A leaf afloat on the water, lying flat. Local units, centre at 0,0; anchors.seat is
// where a snail rides.
export function floatingLeaf({ len = 160, squash = 0.4, turn = -12, seed = 1, fill = null, pal = PAL } = {}) {
  const rnd = stream(seed, 'leaf');
  const c = fill || pal.tree.leafLight;
  const cs = Math.cos((turn * Math.PI) / 180), sn = Math.sin((turn * Math.PI) / 180);
  const T = ([x, y]) => [x * cs - y * sn, (x * sn + y * cs) * squash];
  const half = len / 2, wide = len * 0.3;
  const outline = [[-half, 0], [-half * 0.55, -wide * 0.82], [0, -wide], [half * 0.55, -wide * 0.7], [half, 0], [half * 0.55, wide * 0.7], [0, wide], [-half * 0.55, wide * 0.82]].map(T);
  const parts = [
    { name: 'ripple', kind: 'line', closed: true, pts: ellipsePts(0, len * 0.02, half * 1.28, half * 1.28 * squash * 0.9, 12), color: pal.water.shine, width: Math.max(1.5, len * 0.014), taper: [0, 0], opacity: 0.6, material: 'wet' },
    { name: 'shade', kind: 'mark', pts: outline.map(([x, y]) => [x + len * 0.015, y + len * 0.04]), fill: pal.water.deep, opacity: 0.55, material: 'wet' },
    { name: 'leaf', pts: outline, fill: c, width: 0.8, light: 0.3, material: 'leaf', shadow: [[half, 0], [half * 0.55, wide * 0.7], [0, wide], [-half * 0.55, wide * 0.82], [-half, 0], [0, wide * 0.3]].map(T) },
    { name: 'rib', kind: 'line', pts: [[-half * 0.95, 0], [0, -wide * 0.06], [half * 0.92, 0]].map(T), color: mix(c, pal.tree.leafDark, 0.6), width: len * 0.022, taper: [0.2, 0.8], material: 'leaf' },
    { name: 'stalk', kind: 'line', pts: [[-half * 0.95, 0], [-half * 1.18, -wide * 0.12], [-half * 1.3, -wide * 0.32]].map(T), color: mix(c, pal.tree.barkDark, 0.5), width: len * 0.03, taper: [0, 0.4], material: 'leaf' },
  ];
  for (let i = 0; i < 3; i++) {
    const t = mixn(-0.45, 0.5, i / 2) + rnd.jitter(0, 0.04);
    for (const s of [-1, 1]) parts.push({ name: `vein${i}${s}`, kind: 'line', pts: [[half * t, 0], [half * (t + 0.22), s * wide * 0.5]].map(T), color: mix(c, pal.tree.leafDark, 0.45), width: len * 0.012, taper: [0, 1], clip: 'leaf', material: 'leaf' });
  }
  return figure('floatingLeaf', parts, { anchors: { seat: T([0, 0]) } });
}
