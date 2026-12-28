// Validates every card: well-formed XML, no scripts or outside files, README paths exist.
import { readFile, readdir, access } from 'node:fs/promises';
import { XMLValidator } from 'fast-xml-parser';
import sharp from 'sharp';

const root = new URL('..', import.meta.url);
const dir = new URL('profile/cards/', root);
const files = (await readdir(dir)).filter((f) => f.endsWith('.svg'));
let failed = 0, bytes = 0;
for (const f of files) {
  const svg = await readFile(new URL(f, dir), 'utf8');
  bytes += Buffer.byteLength(svg);
  const problems = [];
  const xml = XMLValidator.validate(svg);
  if (xml !== true) problems.push(xml.err.msg);
  if (/<script|<foreignObject|\son\w+=|:hover|@import|href=|url\((?!#|data:)/i.test(svg)) problems.push('script, hover or outside reference');
  if (/NaN|undefined/.test(svg.replace(/base64,[^)]+/g, ''))) problems.push('NaN/undefined in output');
  await sharp(Buffer.from(svg)).png().toBuffer().catch((e) => problems.push(e.message));
  if (problems.length) { failed++; console.error(`${f}: ${problems.join('; ')}`); }
}
const readme = await readFile(new URL('README.md', root), 'utf8');
for (const [, path] of readme.matchAll(/(?:src|srcset)="([^"]+)"/g)) await access(new URL(path, root));
if ((readme.match(/<img /g) ?? []).length !== (readme.match(/ alt="[^"]+"/g) ?? []).length) { failed++; console.error('README: image without alt text'); }
console.log(`${files.length - failed}/${files.length} SVGs OK, ${(bytes / 1024).toFixed(0)} KB in total.`);
process.exit(failed ? 1 : 0);
