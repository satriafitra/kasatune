/**
 * The deck takes its colour from the album cover. The colour stays vivid, and is
 * moved only as far as needed for the text on it to be readable (7:1, so the
 * softer text at 78% still passes 4.5:1).
 */
type Rgb = [number, number, number];

export interface DeckTheme {
  bg: string;
  ink: string;
}

const DARK_INK: Rgb = [0, 0, 0];
const LIGHT_INK: Rgb = [255, 255, 255];
/** The brand colour, when there is no cover to take one from. */
export const DEFAULT_DECK: DeckTheme = { bg: '#ff5e2b', ink: '#000000' };

const hex = (c: Rgb) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

function luminance(c: Rgb): number {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function toHsl([r, g, b]: Rgb): Rgb {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0, l];
  const h = max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
function toRgb([h, s, l]: Rgb): Rgb {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
  };
  return [f(0), f(8), f(4)];
}

const chroma = (c: Rgb) => (Math.max(...c) - Math.min(...c)) / 255;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function deckTheme(dominant: Rgb, palette: Rgb[]): DeckTheme {
  // The most colourful of the main cover colours; earlier ones cover more area
  const candidates = [dominant, ...palette];
  const score = (c: Rgb, i: number) => chroma(c) - i * 0.07;
  let best = dominant;
  let bestScore = -1;
  candidates.forEach((c, i) => {
    if (score(c, i) > bestScore) {
      bestScore = score(c, i);
      best = c;
    }
  });

  let [h, s, l] = toHsl(best);
  if (chroma(best) < 0.1) {
    // Black-and-white cover: a plain grey, light or dark like the cover itself
    [h, s, l] = [0, 0, l > 0.5 ? 0.82 : 0.16];
  } else {
    s = clamp(s, 0.38, 0.92);
    l = clamp(l, 0.24, 0.74);
  }

  let bg = toRgb([h, s, l]);
  const ink = contrast(bg, DARK_INK) >= contrast(bg, LIGHT_INK) ? DARK_INK : LIGHT_INK;
  const step = ink === DARK_INK ? 0.015 : -0.015;
  for (let i = 0; i < 40 && contrast(bg, ink) < 7; i++) {
    l = clamp(l + step, 0.05, 0.95);
    bg = toRgb([h, s, l]);
  }
  return { bg: hex(bg), ink: hex(ink) };
}
