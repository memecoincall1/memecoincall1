// Shared drawing helpers: themes, text with per-card font subsets, loop animation.
import { readFile } from 'node:fs/promises';
import subsetFont from 'subset-font';

const BASE = {
  light: { card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', muted: '#7A5E5A', sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'], deep: '#4A0508' },
  dark: { card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', muted: '#A98F8B', sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'], deep: '#3A080B', pale: '#FFC2C0' },
};

export const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbToHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function fromHsl([h, s, l]) {
  const a = s * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return rgbToHex([f(0), f(8), f(4)]);
}

/** The two themes. With an accent colour, every red shade is rotated to its hue. */
export function themes(accent) {
  if (!accent) return BASE;
  if (!/^#[0-9a-f]{6}$/i.test(accent)) throw new Error('config.accent must look like "#2F6BFF" or be null');
  const [hue] = toHsl(hexToRgb(accent));
  const redHue = toHsl(hexToRgb('#E1141A'))[0];
  const turn = (hex) => { const [h, s, l] = toHsl(hexToRgb(hex)); return fromHsl([(h - redHue + hue + 360) % 360, s, l]); };
  return Object.fromEntries(Object.entries(BASE).map(([mode, t]) => [mode,
    Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Array.isArray(v) ? v.map(turn) : turn(v)]))]));
}

/** Seven portrait shades, from faintest to strongest against the card. */
export function sevenShades(t) {
  const stops = t.pale ? [t.deep, t.sq[1], t.sq[2], t.sq[3], t.sq[4], t.pale] : [t.sq[1], t.sq[2], t.sq[3], t.sq[4], t.deep];
  return Array.from({ length: 7 }, (_, i) => {
    const p = (i / 6) * (stops.length - 1), a = Math.floor(p), b = Math.min(a + 1, stops.length - 1);
    const x = hexToRgb(stops[a]), y = hexToRgb(stops[b]);
    return rgbToHex(x.map((v, k) => v + (y[k] - v) * (p - a)));
  });
}

export const esc = (s) => String(s)
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const fontFile = (w) => readFile(new URL(`fonts/JetBrainsMono-${w}.ttf`, import.meta.url));
const FONTS = { 400: await fontFile('Regular'), 700: await fontFile('Bold') };

export const CHAR = 0.6; // JetBrains Mono advance width, in em

export const clip = (s, max) => { const a = [...String(s)]; return a.length <= max ? String(s) : a.slice(0, Math.max(0, max - 1)).join('').trimEnd() + '…'; };

export function wrap(s, max, lines) {
  const out = [''];
  for (const word of String(s).split(/\s+/).filter(Boolean)) {
    const last = out[out.length - 1];
    if (!last) out[out.length - 1] = word;
    else if ([...last, ' ', ...word].length <= max) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  if (out.length > lines) out.splice(lines - 1, out.length, out.slice(lines - 1).join(' '));
  return out.map((l) => clip(l, max));
}

/**
 * One SVG card. Every element's base style is the finished picture; the keyframes
 * only hide it at the start and end of a shared loop, so nothing drifts out of step.
 */
export class Card {
  constructor(width, height, theme, seconds, label) {
    Object.assign(this, { width, height, t: theme, T: seconds, label });
    this.parts = [];
    this.chars = { 400: new Set(), 700: new Set() };
    this.css = new Map();
  }

  add(markup) { this.parts.push(markup); return this; }

  rect(x, y, w, h, fill, { r = 3, cls = '', extra = '' } = {}) {
    return this.add(`<rect x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${cls ? ` class="${cls}"` : ''}${extra}/>`);
  }

  text(x, y, str, { size = 24, weight = 400, fill = this.t.text, anchor = 'start', cls = '' } = {}) {
    for (const ch of String(str)) this.chars[weight].add(ch);
    return this.add(`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" xml:space="preserve"${cls ? ` class="${cls}"` : ''}>${esc(str)}</text>`);
  }

  group(cls, draw) { this.add(`<g class="${cls}">`); draw(); return this.add('</g>'); }

  pct(s) { return +Math.max(0, Math.min(100, (s / this.T) * 100)).toFixed(2); }

  keyframes(name, body, timing = 'ease-out') {
    if (!this.css.has(name)) this.css.set(name, `.${name}{animation:${name} ${this.T}s ${timing} infinite;transform-box:fill-box;transform-origin:center}@keyframes ${name}{${body}}`);
    return name;
  }

  /** Appear at `start` seconds, hold, clear just before the loop restarts. */
  show(start, kind = 'pop') {
    const s = Math.round(Math.max(0, start) * 25) / 25;
    const name = `${kind[0]}${Math.round(s * 100)}`;
    const a = this.pct(s), b = this.pct(s + 0.25), c = this.pct(s + 0.4);
    const out = this.pct(this.T - 0.6), end = this.pct(this.T - 0.15);
    const from = { pop: 'transform:scale(.2)', drop: 'transform:translateY(-140px)', flip: 'transform:scaleX(0)', rise: 'transform:translateY(10px)', fade: 'transform:none' }[kind];
    const over = { pop: 'transform:scale(1.12)', drop: 'transform:translateY(5px)', flip: 'transform:scaleX(1.08)', rise: 'transform:none', fade: 'transform:none' }[kind];
    return this.keyframes(name, `0%,${a}%{opacity:0;${from}}${b}%{opacity:1;${over}}${c}%,${out}%{opacity:1;transform:none}${end}%,100%{opacity:0;transform:none}`);
  }

  async svg() {
    const faces = [];
    for (const weight of [400, 700]) {
      if (!this.chars[weight].size) continue;
      const font = await subsetFont(FONTS[weight], [...this.chars[weight]].join(''), { targetFormat: 'woff2' });
      faces.push(`@font-face{font-family:'JBM';font-weight:${weight};src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2')}`);
    }
    const { width: w, height: h, t } = this;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(this.label)}">
<title>${esc(this.label)}</title>
<style>${faces.join('')}text{font-family:'JBM',ui-monospace,monospace}${[...this.css.values()].join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
${this.parts.join('\n')}
</svg>
`;
  }
}
