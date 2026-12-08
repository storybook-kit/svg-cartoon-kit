// What every page of the PUDDLE cartoon edition shares: the page size and rules, the yard
// staged by farmyard(), and the cast's scale on the ground.
//
//   const { W, H, pg, stage, cam, at, spot } = setting({ mood: 'greyMorning', words: 'top' });
//   at(y)        page px per cast unit for a figure standing at page y (Juniper standing = 100)
//   spot(X, Z)   page { x, y, s } of a point of the yard plan, s already in cast units
//   yard: false  no farmyard (the dedication's open paper); stage, cam, at and spot are then unset
//   pg           the page rules (src/edition/page.mjs): pg.face(...), pg.key(...), pg.stamp(svg)
//
// Every page is drawn at 3000 x 1500 and rendered at 3200 x 1600 (scripts/edition.mjs).
import { page, SPREAD } from '../../src/edition/page.mjs';
import { farmyard, YARD_PLAN } from '../../src/scenery/index.mjs';

export const W = SPREAD.w, H = SPREAD.h;
// The best puddle's bed for every usual-view page: the yard plan's default bed crosses the fold
// strip; this one keeps the full water right of it (page x about 1641..2931, cx 2286, cy 1222)
// at the same depth, so the cast's scale at the puddle is unchanged.
export const BED = { x: 780, z: 992, rx: 640 };
// The yard as every page stages it: the shared bed, and a barn and apple tree low enough that
// their tops stay more than 40 px under the words band (roof ridge at page y 504, crown at 507),
// with the hollyhocks capped under the lower eave. Pages override single entries with `plan`.
export const PLAN = {
  puddle: BED,
  barn: { ...YARD_PLAN.barn, height: 950 },
  hollyhocks: YARD_PLAN.hollyhocks.map((r) => ({ ...r, heights: [r.heights[0] * 0.9, 880] })),
  tree: { ...YARD_PLAN.tree, height: 1100 },
};
export const CAST = 2.1; // page px per cast unit where the camera's scale is 1 (the best puddle's middle)
export { YARD_PLAN };

export function setting({ words = 'top', yard = true, plan = {}, ...yardOpts } = {}) {
  const pg = page({ w: W, h: H, words });
  const stage = yard ? farmyard({ w: W, h: H, plan: { ...PLAN, ...plan }, ...yardOpts }) : null;
  const cam = stage?.cam;
  const at = (y) => CAST * cam.scale(y);
  const spot = (X, Z) => { const p = cam.project(X, Z); return p && { x: p.x, y: p.y, s: CAST * p.s }; };
  return { W, H, pg, stage, cam, at, spot };
}
