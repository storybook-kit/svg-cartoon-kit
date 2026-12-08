# Toon 3D renders: determinism

Each picture was rendered twice, each time by a fresh `node tools/webgl_render.mjs` process (a fresh browser), and the two PNG files compared by SHA-256.

Result: every pair is byte-identical.

| Picture | Size | Bytes | SHA-256, first render | SHA-256, second render | Same |
|---|---|---|---|---|---|
| juniper_toon_sheet.png | 3000 x 1500 | 1985233 | `8931095acc3d4acade59d3f20700094456652edb5d2396670bc25491a27d337a` | `8931095acc3d4acade59d3f20700094456652edb5d2396670bc25491a27d337a` | yes |
| puddle_toon.png | 3000 x 1500 | 2898832 | `a12e54eb379338189466af1f9ec17ac59df2b0fa08deb158b3a44f7fc98d01c5` | `a12e54eb379338189466af1f9ec17ac59df2b0fa08deb158b3a44f7fc98d01c5` | yes |

## Tools (from the harness's meta.json)

| Tool | Version |
|---|---|
| Browser | chromium-headless-shell 159.0.8154.6 |
| WebGL | WebGL 2.0 (OpenGL ES 3.0 Chromium) |
| GL renderer | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) |
| three.js | 0.187.0 (revision 187) |
| playwright-core | 1.65.2 |
| Node.js | v26.13.0 |

## Parameters

- juniper_toon_sheet.png: `{"shot":"sheet"}`, 16 frames per cell, look toon, eight 750 x 750 cells rendered one after another and laid side by side
- puddle_toon.png: `{"shot":"puddle"}`, 16 frames, look toon, 112 toon materials, 571 outline hulls

## Source

- Model and scene: `explore/toon3d/` at commit `1c15f8b` of the cartoon kit repository, rendered from a copy of the committed files (working tree clean). Entry module: `juniper_toon.js`.
- Harness, toon module and kit: the 3D kit repository at commit `5398333513aa88a146feea0785273f57db91e5d6`. The renders ran from an export of that commit (`git archive`), not from the repository's working tree, whose HEAD had moved on. Every file of `comparison/threejs/`, `tools/webgl_render.mjs`, `tools/webgl_helpers.js`, `package.json` and `package-lock.json` in the export was checked against the commit's blob ids before and after the batch. `node_modules` (three 0.187.0, playwright-core 1.65.2, as the lock file pins) was the repository's own.
- What the look takes from that commit of toon.js: the float ramp (the feathers' top band is at 1.09), the `lights` option for the depth of cast shadows, and the hull's default `facingFade` and `depthBias`. kit.js at that commit makes a stage without MSAA; antialiasing is the 16 jittered frames.

## Runs (from the shared queue's log)

All four renders ran one after another in one heavy-lane job: 78 s in all, peak memory 1018 MB.

| Picture | Render time, first and second |
|---|---|
| juniper_toon_sheet.png | 17 s, 16 s |
| puddle_toon.png | 25 s, 20 s |

## Earlier record

The first renders of this row (cartoon kit `ab5889c`, 3D kit `06e33a1` with uncommitted edits to toon.js and kit.js) were also byte-identical pairs: sheet `7dbeed435374417bc3feaf62a1dd45d352f9cb73b9a5cb22ef6389b6738a8269`, scene `e8948e45d6c633920985ec00fe47d2877dfea5540bc9fad9318a24ce5fae5f3e`. The pictures here replace them.

## To repeat

From a checkout of the 3D kit repository at the commit above, through the shared queue:

```
node tools/webgl_render.mjs <cartoon kit>/explore/toon3d/juniper_toon.js --out juniper_toon_sheet.png --width 3000 --height 1500 --set shot=sheet
node tools/webgl_render.mjs <cartoon kit>/explore/toon3d/juniper_toon.js --out puddle_toon.png --width 3000 --height 1500 --set shot=puddle
node <cartoon kit>/explore/toon3d/prove.mjs determinism.md <label>=<first.png>,<second.png> ...
```
