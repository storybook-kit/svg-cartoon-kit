// The lettering kit's quiet mask, measured on a rendered page: where the words can be set.
//
// On the 3000 x 1500 frame, in 10 px cells, a cell is busy when the standard deviation of its
// luminance is over 9, or when the range of the means of the 3 x 3 cells around it is over 14
// (luminance 0..255). Busy cells grow 40 px. Text keeps 90 px inside the frame and out of
// x 1390..1610. A page's words area should hold no busy cell inside those lines.
//
//   const img = decodePng(pngBuffer);           // 8-bit RGB or RGBA, not interlaced (what resvg writes)
//   const mask = quietMask(img);
//   const q = wordsQuiet(mask, [x0, y0, x1, y1]);  // { cells, busy, spots: [[x, y, w, h], ...] }
import zlib from 'node:zlib';

export const QUIET = { cell: 10, std: 9, range: 14, grow: 40, safe: 90, fold: [1390, 1610] };

export function decodePng(buf) {
  let pos = 8, w = 0, h = 0, depth = 0, type = 0, interlace = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), kind = buf.toString('latin1', pos + 4, pos + 8);
    const body = buf.subarray(pos + 8, pos + 8 + len);
    if (kind === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); depth = body[8]; type = body[9]; interlace = body[12]; }
    else if (kind === 'IDAT') idat.push(body);
    else if (kind === 'IEND') break;
    pos += 12 + len;
  }
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[type];
  if (depth !== 8 || !ch || interlace) throw new Error(`decodePng: only 8-bit, non-interlaced grey/RGB/RGBA (got depth ${depth}, type ${type}, interlace ${interlace})`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch, data = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? data[dst + i - ch] : 0, b = y ? data[dst - stride + i] : 0, c = y && i >= ch ? data[dst - stride + i - ch] : 0;
      let v = raw[src + i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      data[dst + i] = v & 255;
    }
  }
  return { w, h, ch, data };
}

export function quietMask(img, o = {}) {
  const { cell, std, range, grow } = { ...QUIET, ...o };
  const { w, h, ch, data } = img;
  const cols = Math.floor(w / cell), rows = Math.floor(h / cell);
  const mean = new Float64Array(cols * rows), sd = new Float64Array(cols * rows);
  const lum = (i) => (ch >= 3 ? 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2] : data[i]);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let s = 0, s2 = 0;
    for (let y = r * cell; y < (r + 1) * cell; y++) for (let x = c * cell; x < (c + 1) * cell; x++) { const L = lum((y * w + x) * ch); s += L; s2 += L * L; }
    const n = cell * cell, m = s / n;
    mean[r * cols + c] = m; sd[r * cols + c] = Math.sqrt(Math.max(0, s2 / n - m * m));
  }
  const busy = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let lo = Infinity, hi = -Infinity;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
      const v = mean[rr * cols + cc]; if (v < lo) lo = v; if (v > hi) hi = v;
    }
    if (sd[r * cols + c] > std || hi - lo > range) busy[r * cols + c] = 1;
  }
  const g = Math.ceil(grow / cell), grown = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!busy[r * cols + c]) continue;
    for (let rr = Math.max(0, r - g); rr <= Math.min(rows - 1, r + g); rr++) for (let cc = Math.max(0, c - g); cc <= Math.min(cols - 1, c + g); cc++) grown[rr * cols + cc] = 1;
  }
  return { cell, cols, rows, busy, grown };
}

// Busy cells inside the area words may use: the box, inside the safe line, outside the fold gap.
export function wordsQuiet(mask, box, o = {}) {
  const { safe, fold } = { ...QUIET, ...o };
  const { cell, cols, rows, busy, grown } = mask;
  const W = cols * cell, H = rows * cell;
  const x0 = Math.max(box[0], safe), y0 = Math.max(box[1], safe), x1 = Math.min(box[2], W - safe), y1 = Math.min(box[3], H - safe);
  let cells = 0, n = 0, seeds = 0;
  const spots = [];
  for (let r = Math.floor(y0 / cell); r < Math.ceil(y1 / cell); r++) for (let c = Math.floor(x0 / cell); c < Math.ceil(x1 / cell); c++) {
    const cx = c * cell;
    if (cx + cell > fold[0] && cx < fold[1]) continue;
    cells++;
    if (grown[r * cols + c]) { n++; spots.push([cx, r * cell, cell, cell]); }
    if (busy[r * cols + c]) seeds++;
  }
  return { cells, busy: n, sources: seeds, spots, area: [x0, y0, x1, y1].map(Math.round) };
}

// An overlay for drafts: the page with its words area and busy cells (red), and, from the
// layout record, the margin and fold strip (pink lines) and each face (blue) and key object (green).
export function quietOverlaySvg(png, w, h, q, layout = null) {
  const rects = q.spots.map(([x, y, cw, chh]) => `<rect x="${x}" y="${y}" width="${cw}" height="${chh}"/>`).join('');
  const box = ([x0, y0, x1, y1], stroke, width = 4) => `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
  let marks = box(q.area, '#0060ff', 5);
  if (layout) {
    const m = layout.margin;
    marks += box([m, m, w - m, h - m], '#e0206a') + box(layout.fold, '#e0206a');
    for (const k of layout.keys) marks += box(k.box, k.kind === 'face' ? '#1d8fe0' : '#20a050', 3);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" href="data:image/png;base64,${png.toString('base64')}"/>`
    + `<g fill="#ff0040" fill-opacity="0.55">${rects}</g>${marks}</svg>`;
}
