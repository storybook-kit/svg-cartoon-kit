// SPDX-License-Identifier: AGPL-3.0-only
// The toon look: which ramp, shadow tint and line colour each kind of surface gets. All of it goes through the 3D
// kit's toon module (comparison/threejs/toon.js): toonify() per group of surfaces, then its edge-line pass.

export const TOON = {
  key: 2.75, fill: 0.4,                       // key through the ramp, plus a little unbanded sky fill: local colours land on the palette
  // three tones: shadow below the terminator, the local colour at 1, and an over-bright cap where she faces the
  // light (a level above 1 needs toon.js's float ramp). Yellow falls to warm gold, not olive.
  feathers: { steps: [0.66, 0.66, 1, 1.09], shadowTint: '#ff8048', outlineColor: '#7d4a12' },
  pale: { steps: [0.8, 1], shadowTint: '#ff9468', outline: false },            // the cream chest shades to peach
  skin: { steps: [0.68, 1], shadowTint: '#ff5a3c', outlineColor: '#8a3d12' },
  shadow: 0.3, yardShadow: 0.42,              // depth of cast shadows on her and on the yard
  line: 0.0074,                               // outline width as a share of Juniper's height on the picture
  edgeColor: '#7d4a12',
};

// juniper: [{ fluff, pale, skin, px, lights }]: her groups, her height on the picture in pixels, and the lights that
// cast her shadows. scenery: [{ root, options }]: further toonify calls (options may carry lights and shadowIntensity).
// The depth of cast shadows is set by toonify, through its `lights` option, on the one call per subject that names
// the lights; every other call leaves lights alone.
// toon.js is imported here, when a toon picture is asked for, so a plain-material render never depends on it.
export async function applyToon({ stage, scene, camera, juniper = [], scenery = [], params = {}, edgeLayers = [0] }) {
  const { toonify, renderEdges } = await import('/comparison/threejs/toon.js');
  const resolution = [stage.width, stage.height], k = params.outline ?? 1, handles = [];
  let width = 2.5;
  for (const { fluff, pale, skin, px, lights = [] } of juniper) {
    width = Math.max(1.2, px * TOON.line) * k;
    handles.push(toonify(fluff, { ...TOON.feathers, outlineWidth: width, resolution, lights, shadowIntensity: params.shadow ?? TOON.shadow }));
    handles.push(toonify(pale, { ...TOON.pale, resolution, shadowIntensity: false }));
    handles.push(toonify(skin, { ...TOON.skin, outlineWidth: width, resolution, shadowIntensity: false }));
  }
  for (const { root, options } of scenery) handles.push(toonify(root, { resolution, shadowIntensity: false, ...options, outlineWidth: (options.outlineWidth ?? 2) * k }));
  const stats = { toon_materials: 0, outlines: 0, shadow_lights: 0 };
  for (const h of handles) { stats.toon_materials += h.stats.toon_materials; stats.outlines += h.stats.outlines; stats.shadow_lights += h.stats.shadow_lights ?? 0; }
  return {
    handles, stats, width,
    edges: () => ((params.edges ?? 1) > 0
      ? renderEdges(stage, scene, camera, { layers: edgeLayers, color: TOON.edgeColor, width: Math.max(1, width * 0.42), strength: 0.8 * (params.edges ?? 1), normalThreshold: params.crease ?? 0.72, depthThreshold: params.step ?? 0.035 })
      : null),
    restore: () => handles.forEach(h => h.restore()),
  };
}
