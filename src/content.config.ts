import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string(),
    description: z.string(),
    category: z.enum([
      'pillar',
      'routes',
      'ip-types',
      'protocols',
      'windows',
      'mac',
      'android',
      'ios',
      'linux',
      'troubleshooting',
      'reviews',
    ]),
    categoryLabel: z.string(),
    cluster: z.string(),
    primaryKeyword: z.string(),
    secondaryKeywords: z.array(z.string()).default([]),
    directAnswer: z.string(),
    readingMinutes: z.number().int().positive(),
    publishedAt: z.string(),
    updatedAt: z.string(),
    author: z.string().default('机场洞察编辑部'),
    brandSlug: z.string().optional(),
    articleCode: z.string(),
    featured: z.boolean().default(false),
    schemaType: z.enum(['Article', 'BlogPosting', 'HowTo']).default('Article'),
    faqs: z
      .array(
        z.object({
          question: z.string(),
          answer: z.string(),
        })
      )
      .default([]),
    relatedSlugs: z.array(z.string()).default([]),
    references: z
      .array(
        z.object({
          label: z.string(),
          url: z.string().optional(),
        })
      )
      .default([]),
  }),
});

export const collections = { articles };
