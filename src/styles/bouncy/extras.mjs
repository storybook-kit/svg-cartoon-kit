// Expressive extras: pictograms inked round a figure. They are off unless a page asks
// for them, per figure or for the whole page:
//
//   draw(fig, { extras: { accents: true } })
//   draw(fig, { extras: { motion: { dir: -90 }, splash: { n: 9 } } })
//   draw(fig, { extras: 'auto' })      picks from the figure's own pose and expression
//
//   accents   short brush flicks fanned round the head, for joy or surprise
//             true | { n, sides: 'both' | 'back' | 'front', size, color }
//   motion    arcs trailing behind a moving figure
//             true | { dir, n, size, color }      dir: where it is going, degrees on the
//             page (0 right, -90 up); default from the pose and facing
//   splash    outlined droplets flying up from the feet
//             true | { n, size, reach, at: [x, y], fill }
//
// None of them is a letter, a number or a row of bars: flicks fan out from a centre,
// arcs nest inside one another, droplets scatter.
import { el } from '../../core/svg.mjs';
import { bbox, pathD } from '../../core/geom.mjs';
import { trace, frame, weights, pushOut, stroke, wave, polyPath, clamp } from './ink.mjs';

const rad = (d) => (d * Math.PI) / 180;
const JOY = new Set(['joyful', 'surprised', 'shouting', 'eager', 'blissful']);

function auto(fig) {
  const want = {};
  if (JOY.has(fig.expr)) want.accents = true;
  if (fig.pose === 'jump' || fig.pose === 'hop') want.motion = true;
  if (fig.pose === 'splash' || (fig.wade && fig.expr === 'joyful')) want.splash = true;
  return Object.keys(want).length ? want : null;
}

const opts = (v) => (v && typeof v === 'object' ? v : {});

export function extrasFor(fig, F, ctx) {
  let want = ctx.extras;
  if (!want) return null;
  if (want === 'auto' || want === true) want = auto(fig);
  if (!want || !(want.accents || want.motion || want.splash)) return null;
  const solid = fig.parts.filter((p) => p.kind === 'shape' && !p.clip && p.pts && p.opacity >= 1);
  const all = solid.flatMap((p) => p.pts);
  if (!all.length) return null;
  const box = bbox(all);
  const behind = [], front = [];
  if (want.motion) behind.push(motion(fig, F, box, opts(want.motion)));
  if (want.splash) { const d = splash(fig, F, box, opts(want.splash)); behind.push(d.behind); front.push(d.front); }
  if (want.accents) front.push(accents(fig, F, solid, box, opts(want.accents)));
  return { behind: behind.join(''), front: front.join('') };
}

// The head: its own part if the figure names one, else the anchor, else the top of the figure.
function headOf(fig, solid, box) {
  const part = solid.find((p) => p.name === 'head' || /(^|:)head$/.test(p.name));
  if (part) { const b = bbox(part.pts); return { c: [b.cx, b.cy], r: Math.max(b.w, b.h) / 2 }; }
  const r = Math.min(box.w, box.h) * 0.3;
  return { c: fig.anchors?.head || [box.cx, box.y0 + r], r };
}

// Dabs of the brush fanned out from the head, like rays. Each starts clear of whatever
// the figure has in that direction (a tuft, an ear, a raised wing), is fattest near its
// root and runs out to a point; the middle one of a fan is the longest.
function accents(fig, F, solid, box, o) {
  const { c, r } = headOf(fig, solid, box);
  const n = o.n ?? 3;
  const faceRight = fig.facing !== 'left';
  const sides = o.sides || 'both';
  const size = (o.size ?? 1) * r;
  const polar = solid.flatMap((p) => p.pts).map(([x, y]) => [Math.atan2(y - c[1], x - c[0]), Math.hypot(x - c[0], y - c[1])]);
  const clearAt = (deg) => {
    let far = r;
    for (const [a, d] of polar) {
      let da = Math.abs(a - rad(deg)); if (da > Math.PI) da = 2 * Math.PI - da;
      if (da < rad(12) && d > far && d < r * 2.6) far = d;
    }
    return far;
  };
  const out = [];
  const fan = (mid, sign, tag) => {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2;                // -1 .. 1 across the fan
      const rnd = F.rnd(`accent${tag}${i}`);
      const deg = mid + sign * t * (n - 1) * 12.5 + rnd.jitter(0, 2);
      const r0 = clearAt(deg) + F.W * 2 + size * 0.12;
      const long = size * (0.5 - 0.17 * Math.abs(t)) * rnd.range(0.92, 1.08);
      const ux = Math.cos(rad(deg)), uy = Math.sin(rad(deg));
      const s = trace([[c[0] + ux * r0, c[1] + uy * r0], [c[0] + ux * (r0 + long), c[1] + uy * (r0 + long)]], { closed: false, smooth: 0, step: 3 });
      const w = clamp(F.W * 1.05, 4, 15) * (1 - 0.2 * Math.abs(t));
      out.push(el('path', { d: polyPath(stroke(s, (u) => w * Math.min(1, 0.35 + u * 5) * (1 - u) ** 0.8)), fill: o.color || F.ink }));
    }
  };
  // up and outward on each side, leaving the crown to the tuft or the ears
  if (sides !== 'back') fan(faceRight ? -38 : -142, faceRight ? 1 : -1, 'f');
  if (sides !== 'front') fan(faceRight ? -142 : -38, faceRight ? -1 : 1, 'b');
  return out.join('');
}

// Arcs nested behind a moving figure, on the side it has come from: the nearest is the
// widest and heaviest, each one after it shorter and lighter.
function motion(fig, F, box, o) {
  const face = fig.facing === 'left' ? 180 : 0;
  const dir = o.dir ?? (fig.pose === 'jump' || fig.pose === 'hop' ? (face ? -100 : -80) : face);
  const bx = Math.cos(rad(dir + 180)), by = Math.sin(rad(dir + 180));
  const n = o.n ?? 3;
  const size = (o.size ?? 1) * Math.min(box.w, box.h);
  // where the figure's box ends on the side it has come from
  const reach = Math.min(Math.abs(bx) > 1e-6 ? box.w / 2 / Math.abs(bx) : Infinity, Math.abs(by) > 1e-6 ? box.h / 2 / Math.abs(by) : Infinity);
  const rc = size * 0.42;                                         // how round the arcs are
  const cx = box.cx + bx * (reach - rc), cy = box.cy + by * (reach - rc);
  const back = Math.atan2(by, bx);
  const out = [];
  for (let k = 0; k < n; k++) {
    const rr = rc + F.W * 2.2 + size * (0.07 + 0.11 * k);
    const half = rad(36 - 9 * k);
    const pts = [];
    for (let i = 0; i <= 8; i++) { const a = back - half + (2 * half * i) / 8; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    const s = trace(pts, { closed: false, step: 4 });
    const w = clamp(F.W * (0.85 - 0.17 * k), 2.5, 12);
    const wob = wave(F.rnd(`motion${k}`), { whole: false });
    out.push(el('path', { d: polyPath(stroke(s, (u) => w * Math.sin(Math.PI * clamp(u, 0.01, 0.99)) ** 0.8 * (1 + 0.1 * wob(u)))), fill: o.color || F.ink }));
  }
  return out.join('');
}

// Droplets thrown up from the feet: each a fat drop with its tail toward where it came
// from, outlined with the same pen and carrying one small highlight.
function splash(fig, F, box, o) {
  const at = o.at || [box.cx, fig.ground ? fig.ground[1] : box.y1];
  const n = o.n ?? 7;
  const reach = o.reach ?? box.h * 0.62 + box.w * 0.34;
  const size = (o.size ?? 1) * clamp(box.h * 0.05, 5, 28);
  const fill = o.fill || '#d9f1ff';
  const rnd = F.rnd('splash');
  const behind = [], front = [];
  for (let i = 0; i < n; i++) {
    // a fan to both sides, steeper toward the middle, never straight up through the body
    const side = i % 2 ? 1 : -1;
    const t = (Math.floor(i / 2) + rnd.range(0.25, 0.75)) / Math.ceil(n / 2);
    const deg = -90 + side * (46 + 36 * t);
    const d = reach * rnd.range(0.72, 1.08) * (0.82 + 0.26 * t);
    const s0 = size * rnd.range(0.6, 1.25);
    const ux = Math.cos(rad(deg)), uy = Math.sin(rad(deg));
    const cx = at[0] + ux * d, cy = at[1] + uy * d - size;
    // the drop leans a little toward falling
    const lean = rad(deg) + side * 0.25;
    const ax = Math.cos(lean), ay = Math.sin(lean), px = -ay, py = ax;
    const P = (a, b) => [cx + ax * a * s0 + px * b * s0, cy + ay * a * s0 + py * b * s0];
    const drop = [P(-2.1, 0), P(-0.7, 0.62), P(0.25, 0.86), P(1, 0), P(0.25, -0.86), P(-0.7, -0.62)];
    const s = trace(drop, { closed: true, step: 2.5 });
    const fr = frame(s, true);
    const W = clamp(F.W * 0.55, 2.2, 8) * clamp(0.6 + s0 / 22, 0.6, 1);
    const w = weights(s, fr, { W, light: F.light, wob: wave(rnd.fork('d' + i)), rough: 0.1 });
    // the highlight sits on the side of the drop's round head that faces the light
    const hx = cx + ax * 0.2 * s0 - F.light[0] * s0 * 0.36, hy = cy + ay * 0.2 * s0 - F.light[1] * s0 * 0.36;
    const glint = [[hx - s0 * 0.26, hy + s0 * 0.1], [hx - s0 * 0.05, hy - s0 * 0.2], [hx + s0 * 0.26, hy - s0 * 0.14], [hx + s0 * 0.02, hy + s0 * 0.12]];
    const m = el('path', { d: polyPath(pushOut(s, fr, w)), fill: F.ink }) + el('path', { d: pathD(drop), fill }) + el('path', { d: pathD(glint), fill: '#ffffff' });
    (i % 3 === 0 ? behind : front).push(m);
  }
  return { behind: behind.join(''), front: front.join('') };
}
