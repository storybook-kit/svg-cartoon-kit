// A small camera for heads: features are placed on a ball in the head's own
// 3D space and projected, so one head turns from front to three-quarter view,
// nods and follows a look direction without redrawing its features.
//
// Head space: x toward the character's left, y down, z out of the face.
// yaw   degrees, positive turns the face toward screen right
// pitch degrees, positive lifts the nose
// elev  degrees the viewer looks down from (near things sit lower)
import { rad } from '../core/geom.mjs';
import { clamp } from './shapes.mjs';

export function cam({ cx = 0, cy = 0, yaw = 0, pitch = 0, elev = 0 } = {}) {
  const cyw = Math.cos(rad(yaw)), syw = Math.sin(rad(yaw));
  const cp = Math.cos(rad(pitch)), sp = Math.sin(rad(pitch));
  const ce = Math.cos(rad(elev)), se = Math.sin(rad(elev));
  // Returns [screen x, screen y, depth toward the viewer].
  const p = (x, y, z) => {
    const y1 = y * cp - z * sp, z1 = y * sp + z * cp;
    const X = x * cyw + z1 * syw, Z = -x * syw + z1 * cyw;
    return [cx + X, cy + y1 * ce + Z * se, Z * ce - y1 * se];
  };
  // A point on a ball of radius r at azimuth az (positive: the character's
  // left) and elevation el (positive: up). `k` is how squarely it faces the
  // viewer (1 facing, 0 on the edge, negative behind).
  const at = (az, el, r) => {
    const x = r * Math.cos(rad(el)) * Math.sin(rad(az)), y = -r * Math.sin(rad(el)), z = r * Math.cos(rad(el)) * Math.cos(rad(az));
    const q = p(x, y, z);
    return { x: q[0], y: q[1], k: q[2] / r, pt: [q[0], q[1]] };
  };
  return { p, at, yaw, pitch, elev, cx, cy, with: (o) => cam({ cx, cy, yaw, pitch, elev, ...o }) };
}

// Turn a look direction ([x, y], each -1..1; x positive toward screen right,
// y positive down) into a head turn and an eye shift. The head takes part of
// the look, the eyes the rest.
export function lookTurn(look = [0, 0], { yaw = 9, pitch = 7, eye = 0.13 } = {}) {
  const lx = clamp(look[0], -1, 1), ly = clamp(look[1], -1, 1);
  return { yaw: lx * yaw, pitch: -ly * pitch, eye: [lx * eye, ly * eye], x: lx, y: ly };
}
