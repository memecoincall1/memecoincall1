// One function per card. Each takes a theme and shared context and returns a Card.
import { createHash } from 'node:crypto';
import { Card, CHAR, clip, wrap, sevenShades } from './lib.mjs';
import { pixels } from './font5x7.mjs';
import { streaks } from './data.mjs';
import { icon } from './icons.mjs';

const fmt = (n) => n.toLocaleString('en-US');
const short = (n) => (n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : fmt(n));
const day = (s) => new Date(`${s}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const range = (run) => (!run.length ? 'no active days' : run.length === 1 ? day(run[0].date) : `${day(run[0].date)} – ${day(run.at(-1).date)}`);
const plural = (n, word) => `${word}${n === 1 ? '' : 's'}`;

function sampleTag(c, data) {
  if (!data.sample) return;
  const w = 162;
  c.rect(c.width - w - 20, 18, w, 34, c.t.card, { r: 8, extra: ` stroke="${c.t.sq[3]}" stroke-width="2"` });
  c.text(c.width - 20 - w / 2, 41, 'Sample data', { size: 20, weight: 700, anchor: 'middle' });
}

export function header(t, { config, face }) {
  const c = new Card(1280, 420, t, 12, `${config.name}. ${config.role}. ${config.location}.`);
  const shades = sevenShades(t);
  const dark = Boolean(t.pale);
  for (let i = 0; i < 1600; i++) {
    const x = i % 40, y = Math.floor(i / 40), v = face?.[i];
    const X = 36 + x * 9, Y = 30 + y * 9;
    if (v === null || v === undefined) { c.rect(X, Y, 7.5, 7.5, t.sq[0], { r: 2 }); continue; }
    // Light mode: dark pixels get strong squares. Dark mode: bright pixels do.
    const shade = shades[Math.round((dark ? v : 1 - v) * 6)];
    c.rect(X, Y, 7.5, 7.5, shade, { r: 2, cls: c.show(0.1 + Math.round((x + y) / 4) * 0.08) });
  }

  const cols = 49, rows = 9, p = 16, ox = 438, oy = 80;
  const { cells, width } = pixels(config.name);
  const left = Math.floor((cols - width) / 2);
  const lit = new Set(cells.map(([x, y]) => `${x + left},${y + 1}`));
  let seed = 11;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    const X = ox + x * p, Y = oy + y * p;
    c.rect(X, Y, 13, 13, t.sq[0]);
    // The random contribution graph: decoration only, gone once the name lights up.
    const level = [0, 0, 1, 1, 2, 3, 4][Math.floor(rnd() * 7)];
    if (level) {
      const gone = 1.2 + Math.round(x / 3) * 0.14;
      const name = c.keyframes(`g${Math.round(gone * 100)}`, `0%{opacity:0}${c.pct(0.3)}%,${c.pct(gone)}%{opacity:1}${c.pct(gone + 0.35)}%,100%{opacity:0}`);
      c.rect(X, Y, 13, 13, t.sq[level], { cls: name, extra: ' opacity="0"' });
    }
    if (lit.has(`${x},${y}`)) c.rect(X, Y, 13, 13, dark ? t.sq[4] : t.sq[3], { cls: c.show(1.3 + Math.round(x / 2) * 0.09) });
  }
  // Soft light sweeping across the name.
  const sweep = c.keyframes('sweep', `0%,${c.pct(4.2)}%{opacity:1;transform:translateX(0)}${c.pct(5.8)}%{opacity:1;transform:translateX(960px)}${c.pct(5.9)}%,100%{opacity:0;transform:translateX(960px)}`, 'linear');
  c.add(`<defs><linearGradient id="s"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="n">${cells.map(([x, y]) => `<rect x="${ox + (x + left) * p}" y="${oy + (y + 1) * p}" width="13" height="13" rx="3"/>`).join('')}</clipPath></defs>`);
  c.add(`<g clip-path="url(#n)"><rect x="${ox - 180}" y="${oy}" width="150" height="${rows * p}" fill="url(#s)" class="${sweep}" style="transform-box:view-box" opacity="0"/></g>`);

  const mid = ox + (cols * p - 3) / 2;
  const role = wrap(config.role, 52, 2);
  role.forEach((line, i) => c.text(mid, 278 + i * 36, line, { size: 26, weight: 700, anchor: 'middle', cls: c.show(2.4 + i * 0.15, 'rise') }));
  c.text(mid, 290 + role.length * 36, clip(config.location, 56), { size: 22, fill: t.muted, anchor: 'middle', cls: c.show(2.8, 'rise') });
  return c;
}

export function about(t, { config }) {
  const commits = config.about;
  const height = 100 + commits.length * 70 + 10;
  const c = new Card(1280, height, t, 11, `About: ${commits.map((a) => `${a.message} (${a.date})`).join('; ')}`);
  c.text(40, 58, '$ git log --graph', { size: 26, weight: 700 });
  const y0 = 118, step = 70;
  const len = (commits.length - 1) * step;
  if (len > 0) {
    const draw = c.keyframes('draw', `0%,${c.pct(0.4)}%{stroke-dashoffset:${len};opacity:1}${c.pct(0.4 + commits.length * 0.45)}%,${c.pct(c.T - 0.6)}%{stroke-dashoffset:0;opacity:1}${c.pct(c.T - 0.15)}%,100%{stroke-dashoffset:0;opacity:0}`, 'linear');
    c.add(`<path d="M52 ${y0}V${y0 + len}" stroke="${t.sq[2]}" stroke-width="4" stroke-dasharray="${len}" class="${draw}"/>`);
  }
  commits.forEach((a, i) => {
    const y = y0 + i * step, at = 0.4 + i * 0.45;
    c.rect(42, y - 10, 20, 20, t.sq[i === 0 ? 3 : 2], { r: 4, cls: c.show(at) });
    c.group(c.show(at + 0.1, 'rise'), () => {
      const hash = createHash('sha1').update(a.message).digest('hex').slice(0, 7);
      c.text(86, y + 8, hash, { size: 24, weight: 700, fill: t.pale ? t.sq[4] : t.sq[4] });
      let x = 86 + 8 * 24 * CHAR + 6;
      if (i === 0) {
        const head = '(HEAD -> main)';
        c.text(x, y + 8, head, { size: 24, weight: 700, fill: t.pale ? t.sq[4] : t.sq[3] });
        x += (head.length + 1) * 24 * CHAR;
      }
      const date = clip(a.date, 16);
      const room = Math.floor((1240 - [...date].length * 22 * CHAR - 24 - x) / (24 * CHAR));
      c.text(x, y + 8, clip(a.message, room), { size: 24 });
      c.text(1240, y + 8, date, { size: 22, fill: t.muted, anchor: 'end' });
    });
  });
  return c;
}

export function stack(t, { config }) {
  const tools = config.stack.slice(0, 16);
  const rows = Math.max(1, Math.ceil(tools.length / 8));
  const c = new Card(1280, 90 + rows * 154 + 12, t, 11, `Stack: ${tools.join(', ')}`);
  c.text(40, 58, '$ ls stack/', { size: 26, weight: 700 });
  tools.forEach((name, i) => {
    const x = 40 + (i % 8) * 152, y = 88 + Math.floor(i / 8) * 154;
    c.group(c.show(0.3 + i * 0.14, 'flip'), () => {
      c.rect(x, y, 136, 138, t.sq[0], { r: 14 });
      c.add(icon(name, x + 40, y + 24, 56, t.text, t.sq[0]));
      const size = Math.max(14, Math.min(19, Math.floor(124 / ([...name].length * CHAR))));
      c.text(x + 68, y + 117, clip(name, 14), { size, weight: 700, anchor: 'middle' });
    });
  });
  return c;
}

export function stats(t, { data }) {
  const items = [['Commits', data.commits], ['PRs', data.pullRequests], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]];
  const c = new Card(630, 420, t, 12, `${data.sample ? 'Sample data. ' : ''}Stats: ${items.map(([k, v]) => `${v} ${k}`).join(', ')}, ${data.followers} followers`);
  c.text(32, 46, 'Stats', { size: 28, weight: 700 });
  c.text(32, 76, clip(`commits, PRs, issues: past year · ${fmt(data.followers)} ${plural(data.followers, 'follower')}`, 52), { size: 18, fill: t.muted });
  const max = Math.max(1, ...items.map(([, v]) => v));
  items.forEach(([label, value], i) => {
    const x = 42 + i * 114, base = 366;
    const blocks = value ? Math.max(1, Math.round((Math.log10(value + 1) / Math.log10(max + 1)) * 10)) : 0;
    c.rect(x, base - 18, 90, 18, t.sq[0], { r: 4 });
    for (let b = 0; b < blocks; b++) {
      c.rect(x, base - 18 - b * 22, 90, 18, t.sq[b < 3 ? 2 : b < 7 ? 3 : 4], { r: 4, cls: c.show(0.3 + i * 0.25 + b * 0.12, 'drop') });
    }
    c.text(x + 45, base - Math.max(1, blocks) * 22 - 10, short(value), { size: 26, weight: 700, anchor: 'middle', cls: c.show(0.5 + i * 0.25 + blocks * 0.12, 'rise') });
    c.text(x + 45, 398, label, { size: 19, fill: t.muted, anchor: 'middle' });
  });
  sampleTag(c, data);
  return c;
}

/** Whole percentages that add up to exactly 100 (largest remainder). */
export function shares(languages) {
  const top = languages.slice(0, 5).map((l) => ({ ...l }));
  const rest = languages.slice(5).reduce((n, l) => n + l.size, 0);
  if (rest) top.push({ name: 'Other', color: null, size: rest });
  const total = top.reduce((n, l) => n + l.size, 0);
  if (!total) return [];
  for (const l of top) { l.exact = (l.size / total) * 100; l.squares = Math.floor(l.exact); }
  const spare = 100 - top.reduce((n, l) => n + l.squares, 0);
  [...top].sort((a, b) => (b.exact % 1) - (a.exact % 1)).slice(0, spare).forEach((l) => l.squares++);
  return top;
}

export function languages(t, { data }) {
  const list = shares(data.languages);
  const c = new Card(630, 420, t, 12, `${data.sample ? 'Sample data. ' : ''}Languages: ${list.map((l) => `${l.name} ${l.exact.toFixed(1)}%`).join(', ') || 'none yet'}`);
  c.text(32, 46, 'Languages', { size: 28, weight: 700 });
  c.text(32, 76, 'by code size · 1 square = 1%', { size: 18, fill: t.muted });
  const colors = list.map((l) => l.color || t.muted);
  const fills = list.flatMap((l, i) => Array(l.squares).fill(colors[i]));
  for (let i = 0; i < 100; i++) {
    const x = 32 + (i % 10) * 30, y = 96 + Math.floor(i / 10) * 30;
    c.rect(x, y, 26, 26, t.sq[0], { r: 5 });
    if (fills[i]) c.rect(x, y, 26, 26, fills[i], { r: 5, cls: c.show(0.3 + i * 0.04), extra: ` stroke="${t.border}"` });
  }
  if (!list.length) c.text(352, 240, 'No code yet', { size: 22, fill: t.muted });
  list.forEach((l, i) => {
    const y = 122 + i * 48;
    c.group(c.show(0.5 + i * 0.3, 'rise'), () => {
      c.rect(352, y - 17, 18, 18, colors[i], { r: 4, extra: ` stroke="${t.muted}"` });
      c.text(382, y, clip(l.name, 12), { size: 21, weight: 700 });
      c.text(598, y, l.exact < 1 ? '<1%' : `${Math.round(l.exact)}%`, { size: 20, fill: t.muted, anchor: 'end' });
    });
  });
  sampleTag(c, data);
  return c;
}

export function streak(t, { data }) {
  const { longest, current } = streaks(data.days);
  const c = new Card(1280, 340, t, 14, `${data.sample ? 'Sample data. ' : ''}${data.total} contributions in the past year. Current streak ${current.length} days. Longest streak ${longest.length} days, ${range(longest)}.`);
  c.text(32, 48, 'Streak', { size: 28, weight: 700 });
  c.text(32, 78, 'the past year · outlined squares are the longest streak', { size: 18, fill: t.muted });
  const inRun = new Map(longest.map((d, i) => [d.date, i]));
  const step = Math.min(0.2, 3 / Math.max(1, longest.length));
  const offset = data.days[0]?.weekday ?? 0;
  const p = 15.5;
  let month = '', lastLabel = -5;
  data.days.forEach((d, i) => {
    const week = Math.floor((i + offset) / 7);
    const x = 32 + week * p, y = 130 + d.weekday * p;
    const m = d.date.slice(0, 7);
    if (m !== month) {
      if (month && week - lastLabel >= 3 && week < 51) {
        c.text(x, 118, new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), { size: 16, fill: t.muted });
        lastLabel = week;
      }
      month = m;
    }
    c.rect(x, y, 12.5, 12.5, t.sq[d.level], { cls: c.show(0.1 + week * 0.04) });
    if (inRun.has(d.date)) {
      c.rect(x, y, 12.5, 12.5, 'none', { cls: c.show(2.4 + inRun.get(d.date) * step), extra: ` stroke="${t.text}" stroke-width="2.5"` });
    }
  });
  c.text(32, 270, 'Less', { size: 16, fill: t.muted });
  t.sq.forEach((fill, i) => c.rect(84 + i * 18, 257, 13, 13, fill));
  c.text(84 + 5 * 18 + 6, 270, 'More', { size: 16, fill: t.muted });

  const x = 900;
  const block = (y, value, label, sub, at) => c.group(c.show(at, 'rise'), () => {
    c.text(x, y, value, { size: 42, weight: 700, fill: t.pale ? t.sq[4] : t.sq[3] });
    const tx = x + Math.max(3, value.length) * 42 * CHAR + 16;
    c.text(tx, y - 17, label, { size: 21, weight: 700 });
    c.text(tx, y + 6, sub, { size: 17, fill: t.muted });
  });
  block(120, short(data.total), 'contributions', `${day(data.days[0].date)} – ${day(data.days.at(-1).date)}`.replace(/ 20(\d\d)/g, " '$1"), 0.8);
  block(202, String(current.length), 'current streak', range(current).replace(/ 20(\d\d)/g, " '$1"), 1.4);
  block(284, String(longest.length), 'longest streak', range(longest).replace(/ 20(\d\d)/g, " '$1"), 2.4 + longest.length * step);
  sampleTag(c, data);
  return c;
}

export function projectsHeading(t) {
  const c = new Card(1280, 100, t, 10, 'Projects');
  c.text(40, 60, '$ cd projects/', { size: 28, weight: 700 });
  for (let i = 0; i < 24; i++) c.rect(700 + i * 22.5, 42, 17, 17, t.sq[1 + Math.floor(i / 6)], { r: 4, cls: c.show(0.2 + i * 0.06) });
  return c;
}

export const project = (index) => (t, { config, data }) => {
  const p = config.projects[index];
  const c = new Card(630, 250, t, 11, `${p.name}: ${p.description} ${p.language}. ${p.tags.join(', ')}`);
  for (let i = 0; i < 5; i++) c.rect(32 + i * 16, 28, 12, 12, t.sq[i], { cls: c.show(0.2 + i * 0.09) });
  c.text(32, 84, clip(p.name, 30), { size: 30, weight: 700, cls: c.show(0.5, 'rise') });
  wrap(p.description, 47, 3).forEach((line, i) => c.text(32, 122 + i * 28, line, { size: 20, fill: t.muted, cls: c.show(0.8 + i * 0.15, 'rise') }));
  const known = { JavaScript: '#f1e05a', TypeScript: '#3178c6', CSS: '#663399', HTML: '#e34c26', Python: '#3572A5', Go: '#00ADD8', Rust: '#dea584', Java: '#b07219', Shell: '#89e051', Vue: '#41b883', Swift: '#F05138', Kotlin: '#A97BFF', PHP: '#4F5D95', 'C++': '#f34b7d', C: '#555555', 'C#': '#178600', Ruby: '#701516', Dart: '#00B4AB' };
  const color = data.languages.find((l) => l.name === p.language)?.color ?? known[p.language] ?? t.muted;
  c.group(c.show(1.3, 'rise'), () => {
    c.rect(32, 207, 16, 16, color, { r: 4, extra: ` stroke="${t.muted}"` });
    const lang = clip(p.language, 14);
    c.text(58, 222, lang, { size: 19 });
    let x = 58 + [...lang].length * 19 * CHAR + 22;
    for (const raw of p.tags.slice(0, 3)) {
      const tag = clip(raw, 11), w = [...tag].length * 17 * CHAR + 20;
      if (x + w > 606) break;
      c.rect(x, 201, w, 30, t.sq[0], { r: 8 });
      c.text(x + w / 2, 222, tag, { size: 17, anchor: 'middle' });
      x += w + 10;
    }
  });
  return c;
};

export const link = (index) => (t, { config }) => {
  const { label } = config.links[index];
  const c = new Card(300, 90, t, 10, label);
  const text = clip(label, 12);
  const total = 36 + 14 + [...text].length * 24 * CHAR;
  const x = (300 - total) / 2;
  c.group(c.show(0.3 + index * 0.2), () => {
    c.add(icon(label, x, 25, 36, t.text, t.card));
    c.text(x + 50, 52, text, { size: 24, weight: 700 });
  });
  for (let i = 0; i < 10; i++) c.rect(92 + i * 12, 70, 8, 8, t.sq[1 + (i % 4)], { r: 2, cls: c.show(0.8 + index * 0.2 + i * 0.05) });
  return c;
};

export function footer(t) {
  const c = new Card(1280, 170, t, 11, 'git push origin main: Everything up-to-date');
  c.text(40, 54, '$ git push origin main', { size: 26, weight: 700, cls: c.show(0.2, 'fade') });
  for (let i = 0; i < 48; i++) {
    c.rect(40 + i * 25, 78, 20, 20, t.sq[0], { r: 4 });
    c.rect(40 + i * 25, 78, 20, 20, t.sq[1 + Math.floor(i / 12)], { r: 4, cls: c.show(0.8 + i * 0.05) });
  }
  c.text(40, 140, 'Everything up-to-date', { size: 24, fill: t.muted, cls: c.show(3.5, 'rise') });
  return c;
}
