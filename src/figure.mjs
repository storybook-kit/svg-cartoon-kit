// The style-agnostic picture model.
//
// A character or a piece of scenery is a figure: a list of parts in painting
// order, drawn in its own local units. A style turns parts into SVG. The same
// figure can therefore be drawn in every style, and a style change never
// touches a character's code.
//
// Part fields (all optional except a geometry):
//   name      unique within the figure; other parts refer to it by name
//   pts       control points [[x, y], ...] of a smooth curve (preferred: styles need them
//             for variable-width lines and form shading)
//   d         a raw SVG path instead of pts (styles can only fill and stroke it)
//   closed    true for a region, false for an open line (default true)
//   smooth    0 polygon ... 1 Catmull-Rom curve (default 1)
//   kind      'shape'  a filled form: outlined, shaded and textured by the style (default)
//             'line'   an inner drawn line (mouth, crease, feather stroke): width in local units
//             'mark'   a small flat detail (pupil, glint, spot): no outline, no shading
//   fill      colour, or a gradient { stops: [[t, colour], ...], from: [fx, fy], to: [fx, fy] }
//             with from/to as fractions of the part's bounding box
//   color     line colour for kind 'line' (default: the style's ink)
//   width     kind 'line': full width in local units. kind 'shape': outline weight multiplier,
//             0 for no outline (default 1)
//   taper     kind 'line': [start, end], 0..1 how much each end thins (default [1, 1])
//   group     silhouette group (default: the part's own name). A style draws the outlines of
//             a group under all its fills, so seams inside a group show no line
//   clip      name of an earlier part: this part is drawn only inside it (belly patch, spots)
//   shade     0..1 how much form shading the part takes (default 1 for shapes, 0 otherwise)
//   shadow    extra pts for an authored shadow region on this part (clipped to it)
//   light     0..1 how much highlight a style may add (default 0)
//   material  a hint for textured styles: 'fluff' | 'skin' | 'wet' | 'wood' | 'metal' | 'leaf' | 'ground' | 'sky'
//             | 'stone' | 'straw' | 'cloud' (scenery; a style that does not know a hint ignores it)
//             | 'mud' (a patch of dried or wet mud on a character)
//   opacity   0..1
//   far       0..1 the part is on the far side of its figure (far wing, far legs, far ear): a
//             style may set it back a little (a cooler or darker tone, a thinner line). Default 0
//
// Figure fields:
//   parts     the parts, back to front
//   ground    [x, y] the point between the feet (local units)
//   contact   { cx, cy, rx, ry } a contact shadow on the ground, or null
//   unit      size of one local unit in page px once placed (set by place)
//   name      for debugging
//   wade      depth in local units the figure stands in water, set by wadeCut() in
//             src/rig/pose.mjs: its parts are already cut at the waterline (y = ground)
//   anchors   { name: [x, y] } named points that travel with the figure through place() and
//             reflect(): where a bird perches on the eaves, the top of a hay bale, a swing seat
//
// A gradient fill follows a mirroring transform: place({ flip: true }) swaps its left and
// right, reflect() its top and bottom, so a reflected sky is bright where the sky is bright.
import { apply, applyPt, mChain, mTranslate, mScale, mRotate, mScaleOf, bbox } from './core/geom.mjs';

export function figure(name, parts, extra = {}) {
  return { name, parts: parts.filter(Boolean).map(normPart), ground: [0, 0], contact: null, unit: 1, ...extra };
}

export function normPart(p) {
  const kind = p.kind || 'shape';
  return {
    closed: kind === 'line' ? false : true,
    smooth: 1,
    width: kind === 'line' ? 2 : kind === 'mark' ? 0 : 1,
    taper: [1, 1],
    shade: kind === 'shape' ? 1 : 0,
    light: 0,
    opacity: 1,
    ...p,
    kind,
    group: p.group || p.name,
  };
}

// Transform a part's geometry by an affine matrix. Raw `d` paths are wrapped
// in a transform attribute by the style instead (see partTransform).
export function mapPart(p, m) {
  const q = { ...p };
  if (p.pts) q.pts = apply(m, p.pts);
  if (p.shadow) q.shadow = apply(m, p.shadow);
  if (p.d) q.m = p.m ? mChain(p.m, m) : m;
  if (p.fill && typeof p.fill === 'object' && (m[0] < 0 || m[3] < 0)) {
    const fl = ([fx, fy]) => [m[0] < 0 ? 1 - fx : fx, m[3] < 0 ? 1 - fy : fy];
    q.fill = { ...p.fill, from: fl(p.fill.from || [0.5, 0]), to: fl(p.fill.to || [0.5, 1]) };
  }
  const k = mScaleOf(m);
  if (p.kind === 'line') q.width = p.width * k;
  return q;
}

// Place a figure on the page: (x, y) is where its ground point lands, s the
// page px per local unit, flip mirrors it left-right, rot tilts it (degrees,
// about the ground point).
export function place(fig, { x = 0, y = 0, s = 1, flip = false, rot = 0 } = {}) {
  const [gx, gy] = fig.ground;
  const m = mChain(mTranslate(-gx, -gy), mScale(flip ? -s : s, s), mRotate(rot), mTranslate(x, y));
  const out = { ...fig, parts: fig.parts.map((p) => mapPart(p, m)), ground: [x, y], unit: fig.unit * s, m };
  if (fig.anchors) out.anchors = mapAnchors(fig.anchors, m);
  if (fig.contact) {
    const c = applyPt(m, [fig.contact.cx, fig.contact.cy]);
    out.contact = { cx: c[0], cy: c[1], rx: fig.contact.rx * s, ry: fig.contact.ry * s };
  }
  return out;
}

// Mirror a placed figure in a horizontal water line at page y, for puddle and
// pond reflections. Draw the result clipped to the water shape.
export function reflect(fig, waterY) {
  const m = [1, 0, 0, -1, 0, 2 * waterY];
  const out = { ...fig, name: fig.name + ':reflection', reflected: true, contact: null, parts: fig.parts.map((p) => mapPart(p, m)) };
  if (fig.anchors) out.anchors = mapAnchors(fig.anchors, m);
  return out;
}

const mapAnchors = (anchors, m) => Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, applyPt(m, v)]));

// Join figures (placed or local, all in one coordinate space) into one figure, back to
// front. Part names, groups and clip targets are prefixed with each figure's index so
// they stay unique; anchors are prefixed the same way ("2:perch").
export function combine(name, figs, extra = {}) {
  const parts = [];
  const anchors = {};
  figs.filter(Boolean).forEach((f, i) => {
    const pre = (n) => (n === undefined ? n : `${i}:${n}`);
    for (const p of f.parts) parts.push({ ...p, name: pre(p.name), group: pre(p.group), clip: p.clip ? pre(p.clip) : p.clip });
    for (const [k, v] of Object.entries(f.anchors || {})) anchors[pre(k)] = v;
  });
  return { name, parts, ground: [0, 0], contact: null, unit: figs[0]?.unit ?? 1, anchors, ...extra };
}

export function partBox(p) {
  return p.pts ? bbox(p.pts) : null;
}

export function figureBox(fig) {
  const pts = fig.parts.flatMap((p) => p.pts || []);
  return pts.length ? bbox(pts) : null;
}
