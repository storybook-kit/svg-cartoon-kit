// Build a page in a style. A scene is written once and drawn in any style:
//
//   export default async ({ style = 'flat' } = {}) => compose({
//     style: await loadStyle(style), w: 3000, h: 1500, seed: 7,
//     build: ({ draw, ctx, doc }) => [ draw(sky), draw(place(tortoise(...), {...})) ],
//   });
//
// A style module default-exports:
//   name, label                  identifiers
//   defaults                     ctx values the style wants (ink colour, line weight ...)
//   figure(doc, fig, ctx)        markup for one placed figure (see src/figure.mjs)
//   finish(doc, body, ctx)       optional: wraps the whole page (paper, grain)
// ctx.light is a unit vector pointing from the light into the scene, in page space.
import { Doc } from './core/svg.mjs';
import { norm } from './core/geom.mjs';
import { rng } from './core/rng.mjs';

export async function loadStyle(name) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error('bad style name ' + name);
  return (await import(`./styles/${name}.mjs`)).default;
}

export function compose({ style, w = 3000, h = 1500, seed = 1, light = [0.5, 0.86], background, build, ...rest }) {
  const doc = new Doc(w, h);
  const ctx = { ...(style.defaults || {}), ...rest, w, h, seed, light: norm(light), style: style.name, rng: (label) => rng(seed, label) };
  const draw = (fig, extra = {}) => style.figure(doc, fig, { ...ctx, ...extra });
  const body = build({ doc, ctx, draw, style });
  const page = style.finish ? style.finish(doc, body, ctx) : body;
  return doc.toString(page, { background });
}
