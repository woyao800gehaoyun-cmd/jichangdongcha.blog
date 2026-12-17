import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const cfgPath = path.resolve('scripts/indexing/indexnow.config.json');
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const force = args.includes('--force');
const fromSitemap = args.includes('--from-sitemap');
let rawUrls = args.filter((a) => !a.startsWith('--'));

if (fromSitemap) {
  const smPath = path.resolve('dist/sitemap.xml');
  if (!fs.existsSync(smPath)) {
    console.error('dist/sitemap.xml not found. Run npm run build first.');
    process.exit(1);
  }
  const xml = fs.readFileSync(smPath, 'utf8');
  rawUrls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

if (rawUrls.length === 0) {
  console.log('Usage: node scripts/indexing/indexnow-submit.mjs [--dry-run] [--force] [--from-sitemap | <url1> ...]');
  process.exit(0);
}

const key = process.env.INDEXNOW_KEY || cfg.key;
const statePath = path.resolve(cfg.stateFile);
const logPath = path.resolve(cfg.logFile);
fs.mkdirSync(path.dirname(logPath), { recursive: true });

const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
const toSubmit = [];
const skipped = [];

for (const u of rawUrls) {
  if (!u.startsWith(`https://${cfg.host}/`)) {
    console.warn(`Skipping URL outside host ${cfg.host}: ${u}`);
    continue;
  }
  const rel = u.replace(`https://${cfg.host}`, '') || '/';
  const distFile = path.resolve('dist', rel === '/' ? 'index.html' : path.join(rel.replace(/^\/|\/$/g, ''), 'index.html'));
  const hash = fs.existsSync(distFile)
    ? crypto.createHash('sha256').update(fs.readFileSync(distFile)).digest('hex').slice(0, 16)
    : 'deleted-or-missing';

  if (!force && state[u] === hash) {
    skipped.push(u);
  } else {
    toSubmit.push({ url: u, hash });
  }
}

if (skipped.length > 0) {
  console.log(`Skipped ${skipped.length} unchanged URL(s) to avoid redundant IndexNow pings.`);
}

if (toSubmit.length === 0) {
  console.log('No changed URLs to submit.');
  process.exit(0);
}

const payload = {
  host: cfg.host,
  key,
  keyLocation: cfg.keyLocation,
  urlList: toSubmit.map((x) => x.url),
};

if (dryRun) {
  console.log('[DRY RUN] Would POST to', cfg.endpoint, JSON.stringify({ ...payload, key: '***redacted***' }, null, 2));
  process.exit(0);
}

const res = await fetch(cfg.endpoint, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});

const text = await res.text();
const record = {
  timestamp: new Date().toISOString(),
  endpoint: cfg.endpoint,
  status: res.status,
  ok: res.ok,
  count: toSubmit.length,
  urls: toSubmit.map((x) => x.url),
  response: text.slice(0, 300),
  note: 'IndexNow HTTP 200/202 仅表示通知接收成功，不代表页面已被 Bing/搜索引擎收录。',
};

fs.appendFileSync(logPath, JSON.stringify(record) + '\n', 'utf8');
if (res.ok) {
  for (const item of toSubmit) state[item.url] = item.hash;
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n', 'utf8');
}
console.log('IndexNow response:', record.status, record.ok ? 'OK' : 'FAILED', text);
