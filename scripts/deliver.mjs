#!/usr/bin/env node
// Deliver an edition's picked pages to a sample-books art folder: each picked lossless master
// becomes <PAGE-ID>_vN.webp (cwebp -q 92 -m 6), other versions of a picked page are removed
// from the folder, and picks.json maps every page id to its file.
//
//   node scripts/deliver.mjs --picks editions/puddle/picks.json --masters DIR --to ART_DIR [--ocr] [--dry]
//
// --picks    { "PUDDLE-01": "PUDDLE-01_v3", ... }: the master each page uses (DIR/<stem>.png)
// --masters  the folder of kept masters (bin/render.mjs --keep writes <stem>_vN.png there)
// --to       the edition's art folder, e.g. <sample-books>/books/the-best-puddle/art/cartoon
// --ocr      run tesseract on each master; a word of 3 or more letters read at confidence 80 or more
//            stops the delivery, and low-confidence fragments (texture) are listed
// --sources  also write <PAGE-ID>_vN.js beside each WebP: the page's scene source at the commit its
//            master was rendered from (read from the master's JSON record, which must be clean),
//            with its imports pointed at the installed kit package and a header naming the kit
//            release, the renderer and how to render it; and toolchain.json (sample-books'
//            scene-scripts/1): the release tarball's URL and sha256, the kit's exact dependency
//            pins, the Node version and the render arguments, which every header repeats. All picks
//            must share one toolchain. No absolute paths are written. Needs the gh CLI and, for the
//            kit version, a GitHub release v<version> carrying the <name>-<version>.tgz asset (npm
//            pack of the tag) with its sha256; delivery stops if either is missing. The book's title
//            is the first line (# <title>) of ../../manuscript.md from --to, and the edition is the
//            name of the --to folder.
// --dry      check everything, write nothing
//
// The sample books' limits are checked before anything is written: 2:1, at least 3000 x 1500,
// at most 4,000,000 bytes per WebP.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const picks = JSON.parse(fs.readFileSync(path.resolve(opt('--picks')), 'utf8'));
const masters = path.resolve(opt('--masters'));
const to = path.resolve(opt('--to'));
const dry = argv.includes('--dry');
const MAX_BYTES = 4_000_000;

const run = (cmd, args, { stderr = true } = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')}: ${r.stderr || r.error}`);
  return stderr ? r.stdout + r.stderr : r.stdout;
};
// Words tesseract reads with confidence at least OCR_CONF, 3 or more letters. Painted texture
// (grass, petals, planks) gives low-confidence fragments; real lettering reads high.
const OCR_CONF = 80;
function ocrWords(png) {
  const rows = run('tesseract', [png, 'stdout', '--psm', '11', 'tsv'], { stderr: false }).trim().split('\n').slice(1).map((l) => l.split('\t'));
  const low = new Set(), high = new Set();
  for (const r of rows) {
    const conf = +r[10], text = (r[11] || '').trim();
    if (!/[A-Za-z]{3,}/.test(text)) continue;
    (conf >= OCR_CONF ? high : low).add(`${text}(${Math.round(conf)})`);
  }
  return { high: [...high], low: [...low] };
}
const KIT_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
// The kit's GitHub repository (owner/name), from package.json's repository field. Each release carries
// the npm pack tarball as an asset; npm 12 refuses git and URL dependencies by default, so a reader
// downloads it and installs the file.
const KIT_REPO = (() => {
  const url = JSON.parse(fs.readFileSync(path.join(KIT_ROOT, 'package.json'), 'utf8')).repository?.url ?? '';
  const m = url.match(/github\.com[/:]([^/]+\/[^/.]+)/);
  if (!m) throw new Error(`package.json's repository (${url || 'none'}) is not a GitHub repository`);
  return m[1];
})();
// The scene's source at the master's commit, imports rewritten from relative paths to the kit package.
// The header's install steps download <pkg>-<ver>.tgz from release v<ver> and check its sha256, so that
// release must carry it, and GitHub must report its digest.
const releaseAssets = new Map();
function releaseAsset(pkg, ver) {
  const tag = `v${ver}`;
  if (!releaseAssets.has(tag)) {
    const r = spawnSync('gh', ['release', 'view', tag, '--repo', KIT_REPO, '--json', 'assets'], { encoding: 'utf8' });
    if (r.error) throw new Error(`--sources needs the gh CLI to check release ${tag} of ${KIT_REPO} (${r.error.code ?? r.error.message})`);
    if (r.status !== 0) {
      const why = r.stderr.trim();
      if (/release not found/i.test(why)) throw new Error(`release ${tag} of ${KIT_REPO} was not found; publish it with ${pkg}-${ver}.tgz (npm pack of the tag) before delivering scene scripts`);
      throw new Error(`could not check release ${tag} of ${KIT_REPO} with gh (sign in with gh auth login if needed): ${why}`);
    }
    releaseAssets.set(tag, JSON.parse(r.stdout).assets);
  }
  const assets = releaseAssets.get(tag);
  const a = assets.find((x) => x.name === `${pkg}-${ver}.tgz`);
  if (!a) throw new Error(`release ${tag} of ${KIT_REPO} has no asset ${pkg}-${ver}.tgz (it has: ${assets.map((x) => x.name).join(', ') || 'none'})`);
  const sha = /^sha256:([0-9a-f]{64})$/.exec(a.digest ?? '')?.[1];
  if (!sha) throw new Error(`GitHub reports no sha256 for ${a.name} in release ${tag} of ${KIT_REPO}`);
  if (!/^https:\/\/\S+\/[^/\s]+\.tgz$/.test(a.url)) throw new Error(`${a.name} in release ${tag} has no https download URL (${a.url})`);
  return { url: a.url, file: a.name, sha256: sha };
}
// The toolchain a master was rendered with, as sample-books' toolchain.json (scene-scripts/1) records it.
// The pins are the kit's dependencies at that commit, which must be exact versions; the record must name
// the same resvg-js.
const toolchains = new Map();
function toolchainOf(pageId, rec) {
  const v = rec.versions;
  if (!v.commit || v.dirty) throw new Error(`${pageId}: master was rendered from a dirty or unknown tree; re-render it from a clean checkout`);
  const [pkg, ver] = v.kit.split('@');
  if (!toolchains.has(v.commit)) {
    const deps = JSON.parse(run('git', ['-C', KIT_ROOT, 'show', `${v.commit}:package.json`], { stderr: false })).dependencies ?? {};
    for (const [k, d] of Object.entries(deps)) if (!/^\d+\.\d+\.\d+$/.test(d)) throw new Error(`${pageId}: the kit's dependency ${k} at ${v.commit.slice(0, 12)} is ${d}, not an exact version`);
    toolchains.set(v.commit, deps);
  }
  const pins = toolchains.get(v.commit);
  if (pins['@resvg/resvg-js'] !== v.resvg_js) throw new Error(`${pageId}: the record names @resvg/resvg-js ${v.resvg_js}, the kit pins ${pins['@resvg/resvg-js']}`);
  const asset = releaseAsset(pkg, ver);
  return {
    format: 'scene-scripts/1', kit: pkg, version: ver, commit: v.commit.slice(0, 12),
    tarball: asset.url, tarball_sha256: asset.sha256, pins, node: v.node,
    render_args: [...Object.entries(rec.options).flatMap(([k, val]) => ['--set', `${k}=${val}`]), '--width', String(rec.render_width)],
  };
}
// toolchain.json as sample-books keeps it: one key per line, lists and maps on one line.
const toolchainJson = (t) => '{\n' + Object.entries(t).map(([k, v]) => `  ${JSON.stringify(k)}: ${typeof v === 'object'
  ? JSON.stringify(v, null, 1).replace(/\n\s*/g, ' ').replace(/^([[{]) /, '$1').replace(/ ([\]}])$/, '$1')
  : JSON.stringify(v)}`).join(',\n') + '\n}\n';
const bookOf = (artDir) => {
  const f = path.join(artDir, '..', '..', 'manuscript.md');
  const title = fs.existsSync(f) ? /^# (.+)$/.exec(fs.readFileSync(f, 'utf8').split('\n')[0])?.[1] : undefined;
  if (!title) throw new Error(`no title: ${path.join('..', '..', 'manuscript.md')} from the art folder must start with "# <title>"`);
  return { title, edition: path.basename(artDir) };
};
function sidecar(pageId, stem, rec, t, book) {
  const src = run('git', ['-C', KIT_ROOT, 'show', `${rec.versions.commit}:${rec.scene}`], { stderr: false });
  const dir = path.posix.dirname(rec.scene);
  const body = src.replace(/(from\s+|import\s*\(\s*)(['"])(\.{1,2}\/[^'"]+)\2/g, (m, pre, q, rel) => `${pre}${q}${t.kit}/${path.posix.normalize(path.posix.join(dir, rel))}${q}`);
  if (/['"]\.{1,2}\//.test(body.replace(/^\s*\/\/.*$/gm, ''))) throw new Error(`${pageId}: a relative import was left in ${rec.scene}`);
  const tgz = t.tarball.split('/').pop();
  const pins = Object.entries(t.pins);
  const head = [
    `// ${stem}: page ${pageId} of the ${book.edition} edition of "${book.title}".`,
    `// Rendered with the kit ${t.kit}@${t.version} at commit ${t.commit}, ${pins.map(([k, v]) => `${k} ${v}`).join(', ')}, Node ${t.node}.`,
    `// This is ${rec.scene} from that commit, its imports pointed at the installed kit package.`,
    `// To render, put this file in a new folder, install the kit's release there and run its renderer on the file:`,
    `//   curl -fLO ${t.tarball}`,
    `//   echo '${t.tarball_sha256}  ${tgz}' | shasum -a 256 -c`,
    `//   npm install ./${tgz}`,
    `//   npm pkg set type=module`,
    `//   node node_modules/${t.kit}/bin/render.mjs ${stem}.js ${t.render_args.join(' ')} --out . --name ${stem}`,
    `// (npm pkg set type=module lets Node load this file as the ES module it is, without a warning.)`,
    `// The release's package.json pins ${pins.map(([k, v]) => `${k} at exactly ${v}`).join(' and ')}, so the install gets ${pins.length > 1 ? 'those versions' : 'that version'}. The hash`,
    `// below was made on Node ${t.node}: check \`node --version\` first, since another Node is not known to give the same bytes.`,
    `// That writes the lossless master ./${stem}.png, ${rec.width} x ${rec.height}, sha256 ${rec.png_sha256},`,
    `// beside its SVG ./${stem}.svg and its record ./${stem}.json.`,
    `// The WebP beside this file is that master through cwebp -q 92 -m 6.`,
    '',
  ].join('\n');
  return head + body;
}
const pngSize = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deliver-'));
const out = {};
const problems = [];
let toolchain, book;
if (argv.includes('--sources')) { try { book = bookOf(to); } catch (e) { problems.push(e.message); } }
for (const [pageId, stem] of Object.entries(picks)) {
  if (!new RegExp(`^${pageId}_v\\d+$`).test(stem)) { problems.push(`${pageId}: master "${stem}" is not ${pageId}_vN`); continue; }
  const png = path.join(masters, `${stem}.png`);
  if (!fs.existsSync(png)) { problems.push(`${pageId}: no master ${stem}.png`); continue; }
  const [w, h] = pngSize(png);
  if (w !== 2 * h) problems.push(`${pageId}: ${w}x${h} is not 2:1`);
  if (w < 3000 || h < 1500) problems.push(`${pageId}: ${w}x${h} is under 3000x1500`);
  const webp = path.join(tmp, `${stem}.webp`);
  run('cwebp', ['-quiet', '-q', '92', '-m', '6', png, '-o', webp]);
  const bytes = fs.statSync(webp).size;
  if (bytes > MAX_BYTES) problems.push(`${pageId}: ${bytes} bytes is over ${MAX_BYTES}`);
  out[pageId] = { stem, webp, bytes, w, h };
  if (argv.includes('--sources') && book) {
    try {
      const rec = JSON.parse(fs.readFileSync(path.join(masters, `${stem}.json`), 'utf8'));
      const t = toolchainOf(pageId, rec);
      if (!toolchain) toolchain = { t, from: pageId };
      else if (toolchainJson(t) !== toolchainJson(toolchain.t)) throw new Error(`${pageId}: rendered with another toolchain than ${toolchain.from} (one toolchain.json serves the whole edition):\n${toolchainJson(t)}${toolchainJson(toolchain.t)}`);
      out[pageId].js = sidecar(pageId, stem, rec, t, book);
    } catch (e) { problems.push(e.message); }
  }
  let ocr = '';
  if (argv.includes('--ocr')) {
    const { high, low } = ocrWords(png);
    if (high.length) problems.push(`${pageId}: OCR reads words at confidence ${OCR_CONF}+: ${high.join(' ')}`);
    ocr = `  OCR: ${high.length} words at ${OCR_CONF}+ confidence, ${low.length} low-confidence fragments${low.length ? ` (${low.slice(0, 6).join(' ')})` : ''}`;
  }
  console.log(`${pageId}  ${stem}.webp  ${w}x${h}  ${bytes} bytes${ocr}`);
}
if (problems.length) { problems.forEach((p) => console.error(`problem: ${p}`)); process.exit(1); }
if (dry) { console.log('dry run: nothing written'); process.exit(0); }

fs.mkdirSync(to, { recursive: true });
for (const [pageId, o] of Object.entries(out)) {
  for (const f of fs.readdirSync(to)) {
    if (new RegExp(`^${pageId}_v\\d+\\.(webp|png|js)$`).test(f) && f !== `${o.stem}.webp` && f !== `${o.stem}.js`) fs.rmSync(path.join(to, f));
  }
  fs.copyFileSync(o.webp, path.join(to, `${o.stem}.webp`));
  if (o.js) fs.writeFileSync(path.join(to, `${o.stem}.js`), o.js);
}
const record = Object.fromEntries(Object.entries(out).map(([k, o]) => [k, `${o.stem}.webp`]));
fs.writeFileSync(path.join(to, 'picks.json'), JSON.stringify(record, null, 1) + '\n');
if (toolchain) fs.writeFileSync(path.join(to, 'toolchain.json'), toolchainJson(toolchain.t));
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${Object.keys(out).length} pages written to ${to} (${run('cwebp', ['-version']).trim()})`);
