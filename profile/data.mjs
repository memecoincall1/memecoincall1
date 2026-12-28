// Loads fetched data, or builds clearly-labelled sample data when there is none.
import { readFile } from 'node:fs/promises';

function sample() {
  let seed = 7;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const days = [];
  const start = Date.UTC(2025, 0, 5); // a Sunday; fixed so renders are repeatable
  for (let i = 0; i < 368; i++) {
    const r = rnd();
    const streak = i >= 210 && i < 227;
    const count = streak ? 1 + Math.floor(rnd() * 9) : i >= 364 ? 2 : r < 0.45 ? 0 : Math.floor(rnd() * rnd() * 14);
    days.push({ date: new Date(start + i * 864e5).toISOString().slice(0, 10), count, level: count === 0 ? 0 : Math.min(4, Math.ceil(count / 3)), weekday: i % 7 });
  }
  return {
    sample: true,
    days,
    total: days.reduce((n, d) => n + d.count, 0),
    commits: 640, pullRequests: 48, issues: 17, stars: 9, repos: 23, followers: 31,
    languages: [
      { name: 'TypeScript', color: '#3178c6', size: 46 }, { name: 'JavaScript', color: '#f1e05a', size: 27 },
      { name: 'CSS', color: '#663399', size: 14 }, { name: 'HTML', color: '#e34c26', size: 9 }, { name: 'Shell', color: '#89e051', size: 4 },
    ],
  };
}

export async function loadData(config) {
  try {
    const data = JSON.parse(await readFile(new URL('data/github.json', import.meta.url), 'utf8'));
    if (data.username === config.username) return { ...data, sample: false };
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return sample();
}

export function streaks(days) {
  let longest = [], run = [];
  for (const d of days) {
    run = d.count > 0 ? [...run, d] : [];
    if (run.length > longest.length) longest = run;
  }
  // Today is not over yet, so an empty today does not break the current streak.
  const list = days.at(-1)?.count === 0 ? days.slice(0, -1) : days;
  let i = list.length;
  while (i > 0 && list[i - 1].count > 0) i--;
  return { longest, current: list.slice(i) };
}
