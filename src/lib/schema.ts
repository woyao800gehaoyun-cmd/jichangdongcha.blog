import { SITE } from '@data/site';

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export function absUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${SITE.url}${clean}`;
}

export function buildOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE.name,
    alternateName: SITE.englishName,
    url: `${SITE.url}/`,
    logo: {
      '@type': 'ImageObject',
      url: absUrl('/favicon.svg'),
    },
    description: SITE.tagline,
  };
}

export function buildWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    alternateName: SITE.domain,
    url: `${SITE.url}/`,
    inLanguage: 'zh-CN',
    description: SITE.homeDescription,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE.url}/search/?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: absUrl(item.url),
    })),
  };
}

export function buildItemListSchema(
  name: string,
  description: string,
  items: { name: string; url: string; description?: string }[]
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    description,
    numberOfItems: items.length,
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      url: absUrl(item.url),
      ...(item.description ? { description: item.description } : {}),
    })),
  };
}

export function buildArticleSchema(opts: {
  type: 'Article' | 'BlogPosting' | 'HowTo';
  headline: string;
  description: string;
  url: string;
  datePublished: string;
  dateModified: string;
  author: string;
  section: string;
  keywords: string[];
  steps?: { name: string; text: string }[];
}) {
  const base: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': opts.type === 'HowTo' ? 'HowTo' : opts.type,
    name: opts.headline,
    headline: opts.headline,
    description: opts.description,
    url: absUrl(opts.url),
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': absUrl(opts.url),
    },
    inLanguage: 'zh-CN',
    image: absUrl(SITE.defaultOgImage),
    datePublished: opts.datePublished,
    dateModified: opts.dateModified,
    author: {
      '@type': 'Organization',
      name: opts.author,
      url: `${SITE.url}/`,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE.name,
      logo: {
        '@type': 'ImageObject',
        url: absUrl('/favicon.svg'),
      },
    },
    articleSection: opts.section,
    keywords: opts.keywords.join(', '),
  };

  if (opts.type === 'HowTo' && opts.steps && opts.steps.length > 0) {
    base.step = opts.steps.map((s, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      name: s.name,
      text: s.text,
    }));
  }
  return base;
}

export function buildFaqSchema(faqs: { question: string; answer: string }[]) {
  if (!faqs || faqs.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer,
      },
    })),
  };
}
