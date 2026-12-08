// Shared by painter A's pages (cover, dedication, 01, 02, closing).
import { place, partBox } from '../../src/figure.mjs';
import { cloud, YARD_PLAN } from '../../src/scenery/index.mjs';

// The page box of a placed puddle's water.
export function waterBox(pud) {
  const { x0, y0, x1, y1 } = partBox(pud.parts.find((p) => p.name === 'water'));
  return [x0, y0, x1, y1];
}

// The words band: two broad, pale, edgeless banks of cloud, calm enough to letter on.
export function bandClouds({ draw, mood, opacity = 0.3 }) {
  return [
    draw(place(cloud({ w: 1500, h: 150, seed: 31, soft: true, flat: true, opacity, mood }), { x: 700, y: 340 })),
    draw(place(cloud({ w: 1300, h: 130, seed: 32, soft: true, flat: true, opacity, mood }), { x: 2300, y: 250 })),
  ];
}

// Clementine's first stop, at the very foot of the hollyhocks. Pages draw her half as big
// again as the camera's scale there, so her daisy and eye-stalks still read at 50 px.
export function hollyhockSpot(stage) {
  const [X, Z] = YARD_PLAN.route.hollyhocks;
  const p = stage.cam.project(X, Z);
  return { x: p.x, y: p.y, s: 2.1 * p.s };
}
