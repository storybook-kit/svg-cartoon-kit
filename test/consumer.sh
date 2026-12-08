#!/bin/sh
# Install the kit as a reader does (npm pack, then npm install of the file into an empty project that
# is its own git checkout) and render a scene from there. The picture must match the same scene
# rendered in this checkout, and the record must name the renderer and no commit of the other project.
set -eu
kit=$(pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
npm pack --silent --pack-destination "$tmp" >/dev/null
node bin/render.mjs scenes/test/smoke.mjs --set style=bouncy --out "$tmp/here" --name smoke >/dev/null
mkdir "$tmp/project"
cd "$tmp/project"
git init -q
git -c user.name=test -c user.email=test@example.invalid commit -q --allow-empty -m "another project"
printf '{\n  "name": "kit-consumer",\n  "private": true\n}\n' > package.json
npm install --silent --no-audit --no-fund "$tmp"/svg-cartoon-kit-*.tgz
# With "type": "module" Node loads the .js scene below without a warning on stderr.
npm pkg set type=module
printf "export { default } from 'svg-cartoon-kit/scenes/test/smoke.mjs';\n" > scene.js
node node_modules/svg-cartoon-kit/bin/render.mjs scene.js --set style=bouncy --out out --name smoke >/dev/null
# Without --out and --name the files go to out/scene/scene.* under this project, never into the installed kit.
node node_modules/svg-cartoon-kit/bin/render.mjs scene.js --set style=bouncy >/dev/null 2>stderr.txt
node --input-type=module -e "
import fs from 'node:fs';
const here = JSON.parse(fs.readFileSync('$tmp/here/smoke.json', 'utf8'));
const there = JSON.parse(fs.readFileSync('out/smoke.json', 'utf8'));
const fail = (m) => { console.error('consumer check: ' + m); process.exit(1); };
if (there.png_sha256 !== here.png_sha256) fail('the installed kit rendered different bytes');
if (there.versions.resvg_js !== here.versions.resvg_js) fail('resvg-js version ' + there.versions.resvg_js + ', expected ' + here.versions.resvg_js);
const nativeKey = (v) => Object.keys(v).find((k) => k.startsWith('@resvg/resvg-js-'));
const native = nativeKey(here.versions);
if (!native || !here.versions[native]) fail('the record from the checkout names no platform package version');
if (nativeKey(there.versions) !== native || there.versions[native] !== here.versions[native]) fail('platform package ' + nativeKey(there.versions) + ' ' + there.versions[nativeKey(there.versions)] + ', expected ' + native + ' ' + here.versions[native]);
if (there.versions.commit !== null) fail('the record names commit ' + there.versions.commit + ', which belongs to the installing project');
if (!fs.existsSync('out/scene/scene.json')) fail('a render without --out or --name did not write out/scene/scene.json in the project');
if (JSON.parse(fs.readFileSync('out/scene/scene.json', 'utf8')).png_sha256 !== here.png_sha256) fail('the default-location render has different bytes');
if (fs.existsSync('node_modules/svg-cartoon-kit/out')) fail('the installed kit wrote into its own folder');
const stderr = fs.readFileSync('stderr.txt', 'utf8');
if (stderr !== '') fail('the render printed to stderr: ' + stderr.trim());
console.log('consumer check: installed kit renders the same bytes into the project, resvg-js ' + there.versions.resvg_js + ', ' + native + ' ' + there.versions[native] + ', no foreign commit');
"
