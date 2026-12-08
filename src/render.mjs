// SVG to PNG with a pinned resvg. No system fonts are loaded: art has no text,
// and contact sheets use the fonts shipped in assets/fonts.
import { Resvg } from '@resvg/resvg-js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const FONT_DIR = path.join(ROOT, 'assets', 'fonts');
const fontFiles = () => fs.readdirSync(FONT_DIR, { recursive: true })
  .filter((f) => /\.(ttf|otf)$/i.test(f)).sort().map((f) => path.join(FONT_DIR, f));

export function renderSvg(svg, { width, fonts = false } = {}) {
  const t0 = process.hrtime.bigint();
  const opts = {
    font: fonts ? { loadSystemFonts: false, fontFiles: fontFiles(), defaultFontFamily: 'Andika' } : { loadSystemFonts: false },
    shapeRendering: 2,
    textRendering: 1,
    imageRendering: 0,
  };
  if (width) opts.fitTo = { mode: 'width', value: width };
  const r = new Resvg(svg, opts);
  const img = r.render();
  const png = img.asPng();
  return { png, w: img.width, h: img.height, ms: Number(process.hrtime.bigint() - t0) / 1e6 };
}

function readJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }

// The folder of an installed package, wherever npm put it: inside the kit's own node_modules in a
// clone, or hoisted into the project that installed the kit.
function packageDir(name, from) {
  let dir = path.dirname(createRequire(from).resolve(name));
  for (;;) {
    const f = path.join(dir, 'package.json');
    if (fs.existsSync(f) && readJson(f).name === name) return dir;
    const up = path.dirname(dir);
    if (up === dir) throw new Error(`no package.json found for ${name}`);
    dir = up;
  }
}

// The kit's commit, only when the kit's folder is the root of its own git checkout. Installed in
// another project, it sits inside that project's checkout, whose commit says nothing about the kit.
function kitGit() {
  const git = (args) => execFileSync('git', args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  try {
    if (fs.realpathSync(git(['rev-parse', '--show-toplevel'])) !== fs.realpathSync(ROOT)) return { commit: null, dirty: null };
    return {
      commit: git(['rev-parse', 'HEAD']),
      dirty: git(['status', '--porcelain', '--', 'src', 'bin', 'scenes', 'cast', 'package.json', 'package-lock.json']) !== '',
    };
  } catch { return { commit: null, dirty: null }; }
}

// Versions that decide the bytes of a render.
export function toolVersions() {
  const pkg = readJson(path.join(ROOT, 'package.json'));
  const resvgDir = packageDir('@resvg/resvg-js', import.meta.url);
  const resvgPkg = readJson(path.join(resvgDir, 'package.json'));
  // The platform package holding the native binary: resvg-js lists one per platform, some with a
  // libc or toolchain suffix (linux-x64-gnu, win32-x64-msvc); npm installs only the one that fits.
  let native = `@resvg/resvg-js-${process.platform}-${process.arch}`;
  let nativeVersion = null;
  for (const name of Object.keys(resvgPkg.optionalDependencies ?? {}).filter((n) => n === native || n.startsWith(`${native}-`))) {
    try { nativeVersion = readJson(path.join(packageDir(name, path.join(resvgDir, 'package.json')), 'package.json')).version; native = name; break; } catch {}
  }
  const { commit, dirty } = kitGit();
  return {
    kit: `${pkg.name}@${pkg.version}`,
    commit, dirty,
    node: process.versions.node,
    v8: process.versions.v8,
    resvg_js: resvgPkg.version,
    [native]: nativeVersion,
    platform: `${process.platform}-${process.arch}`,
  };
}
