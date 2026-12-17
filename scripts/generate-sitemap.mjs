import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://jichangdongcha.blog';
const DIST_DIR = path.resolve('dist');
const LOG_DIR = path.resolve('seo/indexing-log');
const REGISTRY_PATH = path.join(LOG_DIR, 'indexing-registry.csv');
const DEFAULT_LASTMOD = '2026-12-17';

const EXCLUDE_PATHS = new Set(['/404/', '/404.html', '/search/']);

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'pagefind' || entry.name === '_astro') continue;
      walkHtml(full, out);
    } else if (entry.name.endsWith('.html')) {
      out.push(full);
    }
  }
  return out;
}

function fileToUrlPath(file) {
  const rel = path.relative(DIST_DIR, file).replace(/\\/g, '/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'index.html'.length);
  return '/' + rel;
}

function extractMeta(html, prop) {
  const re = new RegExp(`<meta\\s+[^>]*property=["']${prop}["'][^>]*content=["']([^"']+)["']`, 'i');
  const m = html.match(re);
  return m ? m[1] : null;
}

function extractCanonical(html) {
  const m = html.match(/<link\s+[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i);
  return m ? m[1] : '';
}

function isNoindex(html) {
  return /<meta\s+[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html);
}

function classifyPage(urlPath) {
  if (urlPath === '/') return 'home';
  if (urlPath.startsWith('/articles/') && urlPath !== '/articles/') return 'article';
  if (urlPath.startsWith('/airports/') && urlPath !== '/airports/') return 'brand_detail';
  if (['/about/', '/editorial-policy/', '/disclosure/', '/privacy/', '/disclaimer/'].includes(urlPath)) return 'policy';
  return 'hub';
}

function priorityFor(urlPath) {
  if (urlPath === '/') return '1.0';
  if (['/recommendations/', '/rankings/', '/airports/', '/packages/'].includes(urlPath)) return '0.9';
  if (urlPath.startsWith('/airports/')) return '0.85';
  if (urlPath.startsWith('/articles/2026-2027') || urlPath.startsWith('/articles/2027-') || urlPath.startsWith('/articles/airport-')) return '0.85';
  if (urlPath.startsWith('/articles/')) return '0.8';
  return '0.6';
}

if (!fs.existsSync(DIST_DIR)) {
  console.error('dist/ does not exist. Run astro build first.');
  process.exit(1);
}

const files = walkHtml(DIST_DIR);
const entries = [];

for (const file of files) {
  const urlPath = fileToUrlPath(file);
  if (EXCLUDE_PATHS.has(urlPath)) continue;
  const html = fs.readFileSync(file, 'utf8');
  if (isNoindex(html)) continue;
  const published = extractMeta(html, 'article:published_time') || DEFAULT_LASTMOD;
  const modified = extractMeta(html, 'article:modified_time') || DEFAULT_LASTMOD;
  const canonical = extractCanonical(html) || `${SITE_URL}${urlPath}`;
  entries.push({
    url: `${SITE_URL}${urlPath}`,
    urlPath,
    pageType: classifyPage(urlPath),
    published,
    lastmod: modified.slice(0, 10),
    canonical,
    priority: priorityFor(urlPath),
  });
}

entries.sort((a, b) => a.url.localeCompare(b.url));

const xmlLines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map(
    (e) =>
      `  <url>\n    <loc>${e.url}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.pageType === 'home' ? 'weekly' : 'monthly'}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
  ),
  '</urlset>',
  '',
];

fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), xmlLines.join('\n'), 'utf8');
console.log(`Generated dist/sitemap.xml with ${entries.length} indexable URLs.`);

// Update indexing registry while preserving existing manual Bing/Google statuses
fs.mkdirSync(LOG_DIR, { recursive: true });
const existing = new Map();
if (fs.existsSync(REGISTRY_PATH)) {
  const lines = fs.readFileSync(REGISTRY_PATH, 'utf8').trim().split(/\r?\n/).slice(1);
  for (const line of lines) {
    const cols = line.split(',');
    if (cols[0]) existing.set(cols[0], cols);
  }
}

const header = 'url,page_type,published_at,updated_at,canonical,sitemap_status,indexnow_status,bing_status,google_status,notes';
const rows = entries.map((e) => {
  const prev = existing.get(e.url);
  const indexnow = prev?.[6] || '未提交';
  const bing = prev?.[7] || '未知';
  const google = prev?.[8] || '未知';
  const notes = prev?.[9] || '上线前待部署提交';
  return [e.url, e.pageType, e.published.slice(0, 10), e.lastmod, e.canonical, '已收录至Sitemap', indexnow, bing, google, notes].join(',');
});

fs.writeFileSync(REGISTRY_PATH, [header, ...rows, ''].join('\n'), 'utf8');
console.log(`Updated ${REGISTRY_PATH} (${rows.length} rows).`);
