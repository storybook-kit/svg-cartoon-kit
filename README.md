# svg-cartoon-kit

Cartoon picture-book art made entirely in code. Characters are parameterised drawings with poses and expressions; a style turns them into SVG; a pinned renderer turns the SVG into a PNG. The same source and the same pinned versions always give a byte-identical image.

No image-generation model is involved at any step. Every character, place and story in this repository is invented.

## Determinism

- **Renderer:** [resvg](https://github.com/linebender/resvg) through `@resvg/resvg-js`, pinned to an exact version in `package.json` and `package-lock.json` (with its platform binary). No browser and no system fonts are used for art.
- **Randomness:** only the seeded generator in `src/core/rng.mjs`. Each element draws from its own named stream (`rng(seed, 'grass')`), so adding marks to one element never moves another. `bin/render.mjs` refuses a scene whose source calls `Math.random`.
- **Numbers:** every coordinate written to SVG is rounded to two decimals (`fmt` in `src/core/geom.mjs`), so the SVG text is stable.
- **Record:** each render writes a JSON file beside the PNG with the sha256 of the SVG and the PNG, the scene options and the tool versions (kit, Node, V8, resvg-js, platform, and the git commit when rendered from a clone of the kit).
- **Proof:** `bin/determinism.mjs` renders each scene twice, each time in a fresh Node process into its own empty folder, and compares both hashes.

## Use

In a clone: `npm ci`, then the commands below. In another project: download `svg-cartoon-kit-<version>.tgz` from a [release](https://github.com/storybook-kit/svg-cartoon-kit/releases) and `npm install ./svg-cartoon-kit-<version>.tgz` (npm 12 refuses git and URL dependencies by default); a scene there imports the kit as `svg-cartoon-kit/<path>` and renders with `node node_modules/svg-cartoon-kit/bin/render.mjs <scene> --out <folder>`. Without `--out`, the files go to `out/<scene name>` under the working directory.

```
npm ci
node bin/render.mjs scenes/test/smoke.mjs --set style=debug --preview 1500
node bin/determinism.mjs scenes/test/smoke.mjs scenes/test/smoke.mjs::style=debug
node bin/sheet.mjs sheet.json --out sheet.png
make verify
```

`bin/render.mjs` prints `sha256  path` for the PNG and the SVG. Options:

| Option | Effect |
|---|---|
| `--set key=value` | a scene option (repeatable) |
| `--out DIR` | output folder (default `out/<name>` under the working directory) |
| `--name BASE` | file base name (default the scene file's name without its extension) |
| `--keep` | write the next free `_vN` instead of overwriting; a kept version is never overwritten |
| `--preview PX` | also write a preview PNG PX wide |
| `--crop x,y,w,h` | also write a native-pixel crop (repeatable) |
| `--width PX` | render the PNG PX wide (the picture scales) |
| `--strict-layout` | refuse (write nothing, status 3) a page that breaks its layout rules or whose words area is busy |
| `--quiet-map` | also write a map of the words area's busy cells, the fold strip, the margins and the registered faces |

`bin/render.mjs` and `bin/determinism.mjs` write their default output under the working directory (since 0.1.2; before, under the kit's own folder), so a clone and an installed kit behave alike; run them from the kit's root to keep the old place. The scripts in `scripts/` build this repository's own sheets and editions, and write under the kit's `out/` from any directory.

## How a picture is built

1. **Figures** (`src/figure.mjs`). A character or a piece of scenery is a list of style-agnostic parts in local units: closed shapes, inner lines and small marks, with hints for the style (silhouette groups, clips, how much form shading a part takes, its material). `place()` puts a figure on the page and `reflect()` mirrors it in a water line.
2. **Styles** (`src/styles/`). A style draws parts: outlines, fills, form shading, texture, and a finish over the whole page. One figure draws in every style.
3. **Scenes** (`scenes/`). A scene composes figures with `compose()` and takes the style as an option, so every scene renders in every style.

## Styles

| Style | Look |
|---|---|
| `flat` | one ink line weight for the whole cast, flat fills, one secondary tone; scenery in a thinner coloured line |
| `bouncy` | variable-width brush ink, heavier away from the light, a lively wobble, bold flat colour with gloss highlights |
| `cel` | flat colour with one hard, hue-shifted shadow tone from one light, coloured lines |
| `textured` | no outlines; print grain and dithered shading, ink slightly out of register, paper over the page |
| `debug` | plain fills and part outlines, for checking rigs |

`scripts/comparison.mjs` lays one character card and one scene per style on a labelled sheet with each picture's determinism proof. `explore/toon3d/` is a separate exploration of the same duckling as a three.js model with a toon ramp, rendered in pinned headless Chromium by a 3D kit's harness; it is not part of the SVG kit and needs that harness to run.

## The sample cast and the farmyard

`cast/puddle/` holds the cast of the sample book "The Best Puddle in the Whole Farmyard": Juniper the duckling, Bertram the pig, Fennel the frog, Sprig the sparrow and Clementine the snail. Each is a rig with `POSES`, `EXPRESSIONS` and `VIEWS`, a `facing`, a `wade` depth for standing in water, and named anchors (`head`, and more per character). `scale.mjs` sets one unit for the whole cast (Juniper standing is 100), and `palette.mjs` the book's colours and sky moods. `src/rig/` has the shared parts (bead eyes, brows, limbs, pose layering, model sheets).

`src/scenery/` builds the farmyard as one place seen by a camera (`farmyard()`, `YARD_PLAN`): sky moods, ground and cobbles, the barn and hollyhocks, fence, bales, trough, apple tree, the pond's reeds, and the best puddle through its stages (`PUDDLE_STAGES`, from full to cracked mud) with reflections, rain rings, splashes and a floating leaf.

`scripts/stylesheet.mjs` renders the cast's style sheet in any style.

## Picture-book pages

`src/edition/page.mjs` holds the rules of a two-page spread (2:1): the words area (by default the top 30 % of both pages), the fold strip (4 % of the width either side of the centre) and the margins (4 % of the height). A scene registers its faces and key objects (`pg.face`, `pg.key`) and stamps a layout record into its SVG; `bin/render.mjs` copies the record into the render's JSON and reports every breach.

`src/edition/quiet.mjs` measures the words area the way a lettering kit's quiet mask does: on the 3000 x 1500 frame, in 10 px cells, a cell is busy when its luminance standard deviation is over 9 or the range of the 3 x 3 cell means around it is over 14; busy cells grow 40 px; text keeps 90 px inside the frame and out of x 1390 to 1610. A page passes when its words area has no busy cell.

`scenes/puddle/` is the cartoon edition of the sample book, one scene per page, staged through `common.mjs`. `scripts/edition.mjs draft|master [PAGE ...]` renders drafts with quiet maps, or kept 3200 x 1600 masters that must pass every rule. `scripts/deliver.mjs` turns the picked masters into the sample books' format (WebP at quality 92, `picks.json`). With `--sources`, it also writes each page's scene source beside its WebP and the edition's `toolchain.json`. The book's title is read from `../../manuscript.md` relative to `--to`, and the edition name is the `--to` folder's name. The release tarball must be the masters' commit, file for file.

## Layout

```
bin/            render, determinism check, contact sheets
src/core/       seeded randomness, geometry, colour, SVG writer
src/figure.mjs  the picture model
src/compose.mjs scene composition and style loading
src/styles/     styles
src/rig/        shared rig parts: eyes, limbs, poses, model sheets
src/scenery/    the farmyard and the puddle
src/edition/    page rules and the words area's quiet mask
src/render.mjs  SVG to PNG with the pinned renderer, tool versions
cast/puddle/    the sample book's cast, scale and palette
scenes/test/    test scenes, model sheets and the style comparison's card and scene
scenes/puddle/  the cartoon edition's pages
scenes/stylesheet/  the cast style sheet's rows
scripts/        comparison sheet, style sheet, edition renders and delivery
explore/toon3d/ a three.js toon exploration (separate harness)
assets/fonts/   Andika (SIL Open Font License), used only for labels on contact sheets
test/           node --test checks
```

## Rules for art made with the kit

- No lettering in any picture: the renderer refuses `<text>`, and marks must not read as letters or numbers.
- Seeded randomness only; no network access and no image models.
- Pictures are made and proved with Node 26 on darwin-arm64; a render's JSON record names the platform, because the renderer's binary is per platform. CI runs the tests with Node 22 and 24 on Linux x64; a picture's bytes are only promised on the platform its record names.
- Original characters only.

## License

Copyright (C) 2026 Caleb Piekstra. Licensed under the GNU Affero General Public License, version 3 only (AGPL-3.0-only); see LICENSE. Andika is under the SIL Open Font License (`assets/fonts/andika/OFL.txt`).
