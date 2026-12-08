// SVG to PNG with a pinned resvg. No system fonts are loaded: art has no text,
// and contact sheets use the fonts shipped in assets/fonts.
import { Resvg } from '@resvg/resvg-js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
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

// Versions that decide the bytes of a render.
export function toolVersions() {
  const pkg = readJson(path.join(ROOT, 'package.json'));
  const resvgPkg = readJson(path.join(ROOT, 'node_modules', '@resvg', 'resvg-js', 'package.json'));
  const native = `@resvg/resvg-js-${process.platform}-${process.arch}`;
  let nativeVersion = null;
  try { nativeVersion = readJson(path.join(ROOT, 'node_modules', '@resvg', `resvg-js-${process.platform}-${process.arch}`, 'package.json')).version; } catch {}
  let commit = null, dirty = null;
  try {
    commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    dirty = execFileSync('git', ['status', '--porcelain', '--', 'src', 'bin', 'scenes', 'cast', 'package.json', 'package-lock.json'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() !== '';
  } catch {}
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
