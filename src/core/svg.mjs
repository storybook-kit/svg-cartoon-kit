// Minimal SVG writer. Attribute order is the order given, numbers go through
// fmt(), and ids come from a per-document counter: the same scene code always
// writes the same bytes.
import { fmt } from './geom.mjs';

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function attrs(a = {}) {
  let s = '';
  for (const [k, v] of Object.entries(a)) {
    if (v === undefined || v === null || v === false) continue;
    s += ` ${k}="${typeof v === 'number' ? fmt(v) : esc(v)}"`;
  }
  return s;
}

export function el(tag, a = {}, ...children) {
  const inner = children.flat(Infinity).filter((c) => c !== undefined && c !== null && c !== false && c !== '').join('');
  return inner ? `<${tag}${attrs(a)}>${inner}</${tag}>` : `<${tag}${attrs(a)}/>`;
}

export const g = (a, ...c) => el('g', a, ...c);
export const path = (d, a = {}) => el('path', { d, ...a });

// A document: collects <defs> and hands out stable ids.
export class Doc {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.defs = [];
    this.n = 0;
    this.cache = new Map();
  }
  id(prefix = 'i') { this.n += 1; return `${prefix}${this.n}`; }
  def(markup) { this.defs.push(markup); }
  // Define once per key (filters, gradients that many parts share).
  once(key, make) {
    if (!this.cache.has(key)) { const id = this.id('k'); this.def(make(id)); this.cache.set(key, id); }
    return this.cache.get(key);
  }
  toString(body, { background } = {}) {
    const bg = background ? el('rect', { width: this.w, height: this.h, fill: background }) : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}">`
      + (this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '')
      + bg + [body].flat(Infinity).join('') + '</svg>';
  }
}
