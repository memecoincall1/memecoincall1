// simple-icons lookup, with plain line icons for anything it does not have.
import * as si from 'simple-icons';

const key = (s) => String(s).toLowerCase().replace(/\+/g, 'plus').replace(/#/g, 'sharp').replace(/\./g, 'dot').replace(/[^a-z0-9]/g, '');
const index = new Map();
for (const icon of Object.values(si)) {
  if (!icon?.path) continue;
  index.set(icon.slug, icon);
  if (!index.has(key(icon.title))) index.set(key(icon.title), icon);
}
const ALIAS = { nodejs: 'nodedotjs', node: 'nodedotjs', vue: 'vuedotjs', nextjs: 'nextdotjs', js: 'javascript', ts: 'typescript', postgres: 'postgresql', tailwind: 'tailwindcss', html: 'html5', three: 'threedotjs', email: 'none', linkedin: 'none' };

const LINE = {
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 11v6M8 7.5v.1M12 17v-6M12 14c0-4 5-4 5 0v3"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>',
  css: '<path d="M9 4H7a2 2 0 0 0-2 2v4l-2 2 2 2v4a2 2 0 0 0 2 2h2M15 4h2a2 2 0 0 1 2 2v4l2 2-2 2v4a2 2 0 0 1-2 2h-2"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14"/>',
};

/** SVG markup for `name`, drawn in a size×size box at x,y. */
export function icon(name, x, y, size, color, card) {
  const k = key(name);
  const found = index.get(ALIAS[k] ?? k);
  const place = `transform="translate(${x} ${y}) scale(${size / 24})"`;
  if (!found) return `<g ${place} fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${LINE[k] ?? LINE.code}</g>`;
  // Keep the brand colour only if it stands out from the card.
  const lum = (h) => { const [r, g, b] = [0, 2, 4].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const [a, b] = [lum(found.hex), lum(card.slice(1))].sort((p, q) => q - p);
  return `<path ${place} d="${found.path}" fill="${(a + 0.05) / (b + 0.05) >= 2.5 ? '#' + found.hex : color}"/>`;
}
