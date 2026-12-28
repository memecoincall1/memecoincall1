// Reads public GitHub data for config.username and saves profile/data/github.json.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const config = JSON.parse(await readFile(new URL('profile/config.json', root), 'utf8'));
const token = process.env.GITHUB_TOKEN;
const login = config.username;

if (!token) {
  console.log('No GITHUB_TOKEN set: skipping fetch. Cards will use sample data.');
  process.exit(0);
}
if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(login) || login === 'YOUR-USERNAME') {
  console.log('Set "username" in profile/config.json: skipping fetch. Cards will use sample data.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(`GitHub API: ${json.errors.map((e) => e.message).join('; ')}`);
  return json.data;
}

const { user } = await gql(`query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel weekday } }
      }
    }
  }
}`, { login });

const repos = [];
let after = null;
let repoCount = 0;
do {
  const data = await gql(`query($login: String!, $after: String) {
    user(login: $login) {
      repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes {
          stargazerCount
          languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
        }
      }
    }
  }`, { login, after });
  const page = data.user.repositories;
  repoCount = page.totalCount;
  repos.push(...page.nodes);
  after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (after);

const languages = {};
for (const repo of repos) {
  for (const { size, node } of repo.languages.edges) {
    languages[node.name] ??= { name: node.name, color: node.color, size: 0 };
    languages[node.name].size += size;
  }
}

const c = user.contributionsCollection;
const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const out = {
  username: login,
  total: c.contributionCalendar.totalContributions,
  days: c.contributionCalendar.weeks.flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount, level: LEVELS[d.contributionLevel], weekday: d.weekday })),
  commits: c.totalCommitContributions,
  pullRequests: c.totalPullRequestContributions,
  issues: c.totalIssueContributions,
  stars: repos.reduce((n, r) => n + r.stargazerCount, 0),
  repos: repoCount,
  followers: user.followers.totalCount,
  languages: Object.values(languages).sort((a, b) => b.size - a.size),
};

await mkdir(new URL('profile/data/', root), { recursive: true });
await writeFile(new URL('profile/data/github.json', root), JSON.stringify(out, null, 2) + '\n');
console.log(`Saved data for ${login}: ${out.total} contributions, ${out.repos} repos.`);
