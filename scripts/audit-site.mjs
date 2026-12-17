import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const SITE_URL = 'https://jichangdongcha.blog';
const INDEXNOW_KEY = 'c4e7b2a91d6f48039b5e2c7a1f8d3e60';

function walkHtml(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'pagefind' || e.name === '_astro') continue;
      walkHtml(full, out);
    } else if (e.name.endsWith('.html')) {
      out.push(full);
    }
  }
  return out;
}

const errors = [];
const warnings = [];

// 1. Core static files
for (const req of ['sitemap.xml', 'robots.txt', `${INDEXNOW_KEY}.txt`, 'pagefind/pagefind.js', '_headers']) {
  const p = path.join(DIST, req);
  if (!fs.existsSync(p)) errors.push(`Missing required file: dist/${req}`);
}

const sitemapPath = path.join(DIST, 'sitemap.xml');
let sitemapUrls = [];
if (fs.existsSync(sitemapPath)) {
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  sitemapUrls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const lastmods = [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
  for (const lm of lastmods) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lm)) errors.push(`Invalid sitemap lastmod: ${lm}`);
  }
}

const htmlFiles = walkHtml(DIST);
const titles = new Map();
const descs = new Map();
let totalInternalLinks = 0;
let brokenInternalLinks = 0;
let totalImgs = 0;
let missingAltImgs = 0;
let totalSchemas = 0;
let breadcrumbPages = 0;

for (const file of htmlFiles) {
  const rel = path.relative(DIST, file).replace(/\\/g, '/');
  const route = rel === 'index.html' ? '/' : rel.endsWith('/index.html') ? '/' + rel.slice(0, -'index.html'.length) : '/' + rel;
  const html = fs.readFileSync(file, 'utf8');
  const isNoindex = /<meta\s+[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html);

  // Title
  const tm = html.match(/<title>([^<]*)<\/title>/i);
  const title = tm ? tm[1].trim() : '';
  if (!title) errors.push(`${route}: Missing <title>`);
  else if (!isNoindex) {
    if (titles.has(title)) errors.push(`Duplicate title on ${route} and ${titles.get(title)}: ${title}`);
    else titles.set(title, route);
  }

  // Description
  const dm = html.match(/<meta\s+[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i);
  const desc = dm ? dm[1].trim() : '';
  if (!desc) errors.push(`${route}: Missing meta description`);
  else if (!isNoindex) {
    if (descs.has(desc)) errors.push(`Duplicate description on ${route} and ${descs.get(desc)}`);
    else descs.set(desc, route);
  }

  // H1 count
  const h1s = [...html.matchAll(/<h1[\s>]/gi)];
  if (h1s.length !== 1) errors.push(`${route}: Expected exactly 1 <h1>, found ${h1s.length}`);

  // Canonical
  const cm = html.match(/<link\s+[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i);
  if (!cm) errors.push(`${route}: Missing canonical link`);
  else if (!isNoindex && !cm[1].startsWith(SITE_URL)) errors.push(`${route}: Canonical does not start with ${SITE_URL}: ${cm[1]}`);

  // Open Graph
  for (const og of ['og:title', 'og:description', 'og:url', 'og:image']) {
    if (!new RegExp(`property=["']${og}["']`, 'i').test(html)) {
      errors.push(`${route}: Missing ${og}`);
    }
  }

  // JSON-LD
  const scripts = [...html.matchAll(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const s of scripts) {
    try {
      const obj = JSON.parse(s[1]);
      totalSchemas++;
      if (obj['@type'] === 'BreadcrumbList') breadcrumbPages++;
    } catch (err) {
      errors.push(`${route}: Invalid JSON-LD (${err.message})`);
    }
  }
  if (route !== '/' && !isNoindex && !scripts.some((s) => s[1].includes('BreadcrumbList'))) {
    warnings.push(`${route}: Missing BreadcrumbList schema`);
  }

  // Images alt
  for (const im of html.matchAll(/<img\s+([^>]+)>/gi)) {
    totalImgs++;
    if (!/\balt=["'][^"']+["']/i.test(im[1])) {
      missingAltImgs++;
      errors.push(`${route}: <img> missing non-empty alt attribute`);
    }
  }

  // Internal links
  for (const lm of html.matchAll(/href=["'](\/[^"'#?]*)(?:[?#][^"']*)?["']/gi)) {
    const target = lm[1];
    if (target === '/sitemap.xml' || target.startsWith('/_astro/') || target.startsWith('/images/') || target === '/favicon.svg' || target === '/og-default.svg') {
      continue;
    }
    totalInternalLinks++;
    const candidateDir = path.join(DIST, target.replace(/^\/|\/$/g, ''), 'index.html');
    const candidateFile = path.join(DIST, target.replace(/^\//, ''));
    if (!fs.existsSync(candidateDir) && !fs.existsSync(candidateFile)) {
      brokenInternalLinks++;
      errors.push(`${route}: Broken internal link -> ${target}`);
    }
  }
}

const report = {
  totalHtmlPages: htmlFiles.length,
  sitemapUrls: sitemapUrls.length,
  uniqueTitles: titles.size,
  uniqueDescriptions: descs.size,
  totalJsonLdBlocks: totalSchemas,
  breadcrumbPages,
  totalInternalLinks,
  brokenInternalLinks,
  totalImgs,
  missingAltImgs,
  errorCount: errors.length,
  warningCount: warnings.length,
};

console.log('=== AUDIT SUMMARY ===');
console.log(JSON.stringify(report, null, 2));
if (warnings.length) {
  console.log('\nWARNINGS:');
  warnings.slice(0, 30).forEach((w) => console.log('  -', w));
}
if (errors.length) {
  console.log('\nERRORS:');
  errors.slice(0, 60).forEach((e) => console.log('  -', e));
  process.exit(1);
}
console.log('\nALL AUTOMATED CHECKS PASSED.');
