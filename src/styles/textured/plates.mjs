// Plates: one piece of markup that carries four versions of itself, one for each page the
// style prints (colour, ink, shadow, light). A scene may wrap a figure's markup in clips and
// opacity groups; because the four versions travel inside one string, the wrapping applies
// to all of them and finish() can still take the pages apart.
//
// A plate is written between control characters that never occur in SVG:
//   \u0001 colour \u0002 ink \u0002 shadow \u0002 light \u0003
const OPEN = '\u0001', BAR = '\u0002', CLOSE = '\u0003';
const TOKEN = /\u0001([^\u0003]*)\u0003/;

export const PLATE = { colour: 0, ink: 1, shadow: 2, light: 3 };

// Four alternatives: attribute values (a fill) or whole elements.
export const plate = (colour, ink, shadow, light) => OPEN + colour + BAR + ink + BAR + shadow + BAR + light + CLOSE;

// Markup that exists on one page only.
export const only = (which, markup) => plate(...[0, 1, 2, 3].map((i) => (i === which ? markup : '')));

// Markup the style did not write (a scene's own rectangle) prints its colour, takes the
// plain shadow ink of bare paper where a shadow falls on it, and nothing else.
const PAINT = /\b(fill|stroke)="(?!none|url\()[^"]*"/g;
export const BARE_INK = '#d6c8b4';
const blank = (text, i) => (i === PLATE.colour ? text : text.replace(PAINT, i === PLATE.ink ? `$1="${BARE_INK}"` : '$1="#000"'));

// Take a page's markup apart into its four pages.
export function separate(body) {
  const bits = body.split(TOKEN);
  const pages = ['', '', '', ''];
  bits.forEach((bit, n) => {
    if (n % 2) { const alt = bit.split(BAR); for (let i = 0; i < 4; i++) pages[i] += alt[i] ?? ''; }
    else for (let i = 0; i < 4; i++) pages[i] += blank(bit, i);
  });
  return { colour: pages[0], ink: pages[1], shadow: pages[2], light: pages[3] };
}
