// SPDX-License-Identifier: AGPL-3.0-only
// Juniper the duckling, cel-shaded 3D to 2D: the fifth entry of the cartoon style comparison.
// Rendered by the 3D kit's harness (tools/webgl_render.mjs: pinned headless Chromium, WebGL on SwiftShader), with its
// toon module (comparison/threejs/toon.js) doing the banded shading, the inverted-hull outlines and the edge lines.
//
//   node tools/webgl_render.mjs <this file> --out juniper.png --width 1500 --height 1500 [--set key=value ...]
//
//   --set shot=portrait   one Juniper on a plain ground (default)      --set expr=proud|stubborn|dismayed|joyful|neutral
//   --set shot=sheet      the model sheet: four expressions over a turnaround (use 3000 x 1500)
//   --set shot=puddle     the farmyard scene (use 3000 x 1500)
//   --set look=plain      plain three.js materials, no toon pass (for checking the model)
//   --set az=-58 --set el=7   camera around her and above her, degrees (portrait); az 0 is the front
//   --set turn=-24        her head turned on the neck, degrees (portrait; by default toward the camera in side views)
//   --set span=158 --set aim=60   portrait framing: the height the picture covers and the height it centres on, in her units
//   --set frames=16       jittered frames averaged for antialiasing        --set detail=1   mesh fineness
//   --set outline=1       scale of the outline width                       --set edges=0    no edge-line pass
//   --set shadow=0.3      depth of cast shadows, 0..1
//
// Deterministic: no network, no image input, no clock, no randomness (the model has none; the scene's scatter is seeded).
import * as THREE from 'three';
import { createStage, accumulate, finish, makeRig, lin } from '/comparison/threejs/kit.js';
import { makeJuniper } from './juniper.js';
import { buildPuddle } from './puddle.js';
import { TOON, applyToon } from './look.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// One Juniper, three-quarter view by default, lit from the upper left of the picture.
async function portrait(stage, params, bg = '#f5f0e6') {
  const { width, height } = stage, look = params.look === 'plain' ? 'plain' : 'toon';
  const scene = new THREE.Scene();
  // the body near profile, the head turned to the viewer: both eyes, the bill and the tail all read
  const azDeg = params.az ?? -58, turn = params.turn ?? (Math.abs(azDeg) > 30 && Math.abs(azDeg) < 80 ? Math.sign(azDeg) * 24 : 0);
  const juniper = makeJuniper({ expr: params.expr || 'neutral', detail: params.detail ?? 1, ...(params.pose || {}) , turn });
  scene.add(juniper);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShadowMaterial({ color: '#7d5f9a', opacity: 0.85 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(ground);

  const fov = 21, span = params.span ?? 158, at = V(0, params.aim ?? 60, 0);
  const camera = new THREE.PerspectiveCamera(fov, width / height, 60, 3000);
  const dist = span / 2 / Math.tan(fov * Math.PI / 360), az = azDeg * Math.PI / 180, el = (params.el ?? 7) * Math.PI / 180;
  camera.position.set(at.x + dist * Math.sin(az) * Math.cos(el), at.y + dist * Math.sin(el), at.z + dist * Math.cos(az) * Math.cos(el));
  camera.lookAt(at); camera.updateMatrixWorld(true);
  const right = V(1, 0, 0).transformDirection(camera.matrixWorld), up = V(0, 1, 0).transformDirection(camera.matrixWorld), back = V(0, 0, 1).transformDirection(camera.matrixWorld);
  const keyDir = right.clone().multiplyScalar(-0.44).addScaledVector(up, 0.58).addScaledVector(back, 0.68).normalize();
  const rig = makeRig(scene, {
    target: V(0, 55, 0), radius: 105, layer: 0, mapSize: 4096,
    key: { dir: keyDir, color: '#fff6e6', intensity: look === 'toon' ? TOON.key : 2.3, soft: look === 'toon' ? 0 : 0.03 },
    bounce: { color: '#ffffff', ground: '#f3dcb4', intensity: look === 'toon' ? TOON.fill : 1.0 },
  });
  juniper.rig.placeCatchlights(camera);

  const meta = { look, expr: params.expr || 'neutral' };
  const frames = params.frames ?? 16;
  let source = null;
  if (look === 'toon') {
    const toon = await applyToon({ stage, scene, camera, juniper: [{ ...juniper.rig, px: height * 100 / span, lights: [rig.key] }], params });
    await accumulate(stage, scene, camera, { frames, onFrame: rig.frame, clearColor: lin(bg), log: params.log !== 0 });
    source = toon.edges();
    meta.toon = toon.stats;
  } else {
    await accumulate(stage, scene, camera, { frames, onFrame: rig.frame, clearColor: lin(bg), log: params.log !== 0 });
  }
  const img = finish(stage, { tone: false, saturation: look === 'toon' ? 1.03 : 1, source });
  scene.traverse(o => { if (o.isMesh && !o.geometry.userData.keep) o.geometry.dispose(); });
  return { ...img, meta };
}

// Four expressions over a turnaround, each cell its own render, laid side by side. No lettering.
const SHEET = [
  { expr: 'proud' }, { expr: 'stubborn', az: -30, turn: -8 }, { expr: 'dismayed', az: -50, turn: -22 }, { expr: 'joyful', az: -32, turn: -10, aim: 67 },
  { expr: 'neutral' }, { expr: 'neutral', az: 0, el: 4 }, { expr: 'neutral', az: -90, el: 4 }, { expr: 'neutral', az: -148, el: 10 },
];
async function sheet({ width, height, params }) {
  const cols = 4, rows = 2, cw = Math.floor(width / cols), ch = Math.floor(height / rows);
  const stage = createStage({ width: cw, height: ch });
  const data = new Uint8Array(width * height * 4).fill(255), cells = [];
  for (let i = 0; i < SHEET.length; i++) {
    const cx = i % cols, cy = Math.floor(i / cols);
    const img = await portrait(stage, { ...params, ...SHEET[i], log: 0 }, (cx + cy) % 2 ? '#efe7da' : '#f6f1e7');
    for (let y = 0; y < ch; y++) data.set(img.data.subarray(y * cw * 4, (y + 1) * cw * 4), ((cy * ch + y) * width + cx * cw) * 4);
    cells.push(SHEET[i].expr + (SHEET[i].az != null ? `@${SHEET[i].az}` : ''));
    console.log(`cell ${i + 1}/${SHEET.length} ${cells[i]}`);
  }
  return { width, height, data, meta: { shot: 'sheet', look: params.look === 'plain' ? 'plain' : 'toon', cells, three_revision: THREE.REVISION } };
}

export async function render({ width, height, params = {} }) {
  const shot = params.shot || 'portrait';
  if (shot === 'sheet') return sheet({ width, height, params });
  const stage = createStage({ width, height });
  const img = shot === 'puddle' ? await buildPuddle(stage, params) : await portrait(stage, params);
  return { ...img, meta: { shot, three_revision: THREE.REVISION, msaa: stage.msaa, frames: params.frames ?? 16, ...img.meta } };
}
