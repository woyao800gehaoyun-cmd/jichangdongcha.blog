import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('src/content/articles');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();

let totalCjk = 0;
let totalAlnum = 0;

for (const f of files) {
  const raw = fs.readFileSync(path.join(dir, f), 'utf8');
  const code = (raw.match(/articleCode:\s*["']?([^"'\r\n]+)["']?/) || [])[1] || '?';
  const cat = (raw.match(/category:\s*["']?([^"'\r\n]+)["']?/) || [])[1] || '?';
  const body = raw
    .replace(/^---[\s\S]*?---/, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]*`/g, '')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '');
  const cjk = (body.match(/[\u4e00-\u9fff]/g) || []).length;
  const alnum = (body.match(/[\u4e00-\u9fff0-9a-zA-Z]/g) || []).length;
  totalCjk += cjk;
  totalAlnum += alnum;
  console.log(`${code.padEnd(7)} | ${cat.padEnd(15)} | CJK: ${String(cjk).padStart(5)} | Alnum: ${String(alnum).padStart(5)} | ${f}`);
}
console.log('---');
console.log(`Total articles: ${files.length} | Total CJK: ${totalCjk} | Total Alnum: ${totalAlnum}`);
