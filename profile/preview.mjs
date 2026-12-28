// Local preview of README.md in light and dark at GitHub's README width.
//   node profile/preview.mjs              serve on http://localhost:4173
//   node profile/preview.mjs out.html     write one self-contained file
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);

async function page() {
  const readme = await readFile(new URL('README.md', root), 'utf8');
  const column = async (mode) => {
    let html = readme.replace(/<!--.*?-->/gs, '').replace(/<picture><source [^>]*srcset="([^"]+)"><img src="([^"]+)"([^>]*)><\/picture>/g,
      (_, dark, light, rest) => `<img src="${mode === 'dark' ? dark : light}"${rest}>`);
    for (const [path] of html.matchAll(/profile\/cards\/[\w-]+\.svg/g)) {
      const svg = await readFile(new URL(path, root));
      html = html.replace(path, `data:image/svg+xml;base64,${svg.toString('base64')}`);
    }
    return `<section id="${mode}" class="${mode}"><div class="readme">${html}</div></section>`;
  };
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Profile README preview</title>
<style>
body{margin:0;font:14px system-ui,sans-serif;background:#888}
nav{position:sticky;top:0;display:flex;gap:8px;justify-content:center;padding:10px;background:#222;z-index:1}
button{font:inherit;padding:6px 16px;border-radius:6px;border:1px solid #555;background:#333;color:#fff;cursor:pointer}
button[aria-pressed=true]{background:#fff;color:#000}
section{padding:24px 12px}.light{background:#fff}.dark{background:#0d1117}
.readme{max-width:846px;margin:auto;line-height:1.5}p{margin:0 0 16px}img{max-width:100%;height:auto;vertical-align:middle}
body[data-show=light] #dark,body[data-show=dark] #light{display:none}
</style>
<body data-show="light"><nav><button data-m="light" aria-pressed="true">Light</button><button data-m="dark" aria-pressed="false">Dark</button></nav>
${await column('light')}${await column('dark')}
<script>for(const b of document.querySelectorAll('button'))b.onclick=()=>{document.body.dataset.show=b.dataset.m;for(const o of document.querySelectorAll('button'))o.setAttribute('aria-pressed',o===b)}</script>
`;
}

if (process.argv[2]) {
  await writeFile(process.argv[2], await page());
  console.log(`Wrote ${process.argv[2]}`);
} else {
  createServer(async (_, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(await page());
  }).listen(4173, '127.0.0.1', () => console.log('Preview: http://localhost:4173'));
}
