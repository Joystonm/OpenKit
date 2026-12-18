import { defineTools } from '../define'
import type { ToolMeta } from '@/types/tool'

/**
 * SEO tools.
 *
 * Every tool runs entirely in the browser — nothing is uploaded and no
 * network request is made.
 */
export const seoTools: ToolMeta[] = defineTools([
  {
    id: 'meta-tag-generator',
    name: 'Meta Tag Generator',
    slug: 'meta-tag-generator',
    description:
      'Build copy-pasteable title, description, canonical and social meta tags from your page details, with live previews.',
    categoryId: 'seo',
    icon: 'Tags',
    keywords: ['meta tags', 'head tags', 'title tag', 'meta description', 'canonical'],
    tags: ['seo', 'html', 'metadata'],
    aliases: [
      'make meta tags for my page',
      'generate meta description and title tag',
      'write the head section for seo',
    ],
    featured: true,
    popular: true,
    load: () => import('./meta-tags'),
  },
  {
    id: 'open-graph-generator',
    name: 'Open Graph Generator',
    slug: 'open-graph-generator',
    description:
      'Create Open Graph tags for social sharing with a live preview of the card Facebook, LinkedIn and X will show.',
    categoryId: 'seo',
    icon: 'Share2',
    keywords: ['open graph', 'og tags', 'facebook preview', 'social sharing'],
    tags: ['seo', 'social', 'metadata'],
    aliases: ['generate open graph tags', 'make my link look good on facebook'],
    featured: true,
    load: () => import('./meta-tags'),
  },
  {
    id: 'twitter-card-generator',
    name: 'Twitter Card Generator',
    slug: 'twitter-card-generator',
    description:
      'Generate Twitter card meta tags for every card type, with a preview of how the card renders in a timeline.',
    categoryId: 'seo',
    icon: 'MessageSquare',
    keywords: ['twitter card', 'twitter meta', 'x card', 'timeline preview'],
    tags: ['seo', 'social', 'metadata'],
    aliases: ['make a twitter card', 'generate twitter meta tags'],
    load: () => import('./meta-tags'),
  },
  {
    id: 'robots-txt-generator',
    name: 'Robots.txt Generator',
    slug: 'robots-txt-generator',
    description:
      'Write a valid robots.txt from allow and disallow rules, with live checks for conflicting paths and bad syntax.',
    categoryId: 'seo',
    icon: 'FileCode',
    keywords: ['robots.txt', 'crawler directives', 'disallow', 'crawl delay', 'sitemap'],
    tags: ['seo', 'crawling', 'server'],
    aliases: [
      'create a robots.txt file',
      'block crawlers from my site',
      'write robots txt for wordpress',
    ],
    featured: true,
    popular: true,
    load: () => import('./robots-txt'),
  },
  {
    id: 'xml-sitemap-generator',
    name: 'XML Sitemap Generator',
    slug: 'xml-sitemap-generator',
    description:
      'Turn a list of URLs into a valid sitemap.xml, validating each entry and reporting the rows that are malformed.',
    categoryId: 'seo',
    icon: 'FileCode',
    keywords: ['sitemap', 'xml sitemap', 'sitemap.xml', 'lastmod', 'changefreq', 'priority'],
    tags: ['seo', 'xml', 'crawling'],
    aliases: ['build a sitemap xml', 'generate sitemap.xml file', 'create a google sitemap'],
    featured: true,
    popular: true,
    load: () => import('./xml-sitemap'),
  },
  {
    id: 'utm-builder',
    name: 'UTM Builder',
    slug: 'utm-builder',
    description:
      'Build a correctly encoded UTM campaign URL from a base link, with presets for Google, email, social and partners.',
    categoryId: 'seo',
    icon: 'Link2',
    keywords: ['utm', 'utm builder', 'campaign url', 'tracking parameters', 'utm source'],
    tags: ['seo', 'urls', 'analytics', 'marketing'],
    aliases: ['add utm parameters to a url', 'make a campaign tracking link'],
    popular: true,
    load: () => import('./utm-builder'),
  },
  {
    id: 'keyword-density-checker',
    name: 'Keyword Density Checker',
    slug: 'keyword-density-checker',
    description:
      'Measure one, two and three-word phrase density in your content to spot repetitive writing — not a ranking factor.',
    categoryId: 'seo',
    icon: 'Percent',
    keywords: ['keyword density', 'phrase frequency', 'n-gram', 'repetition', 'word frequency'],
    tags: ['seo', 'content', 'analysis'],
    aliases: ['how often do i use this keyword', 'check keyword density of my article'],
    load: () => import('./keyword-density'),
  },
  {
    id: 'schema-markup-generator',
    name: 'Schema Markup Generator',
    slug: 'schema-markup-generator',
    description:
      'Generate valid JSON-LD structured data for Article, Product, FAQ, LocalBusiness, Organization, Recipe, Event and more.',
    categoryId: 'seo',
    icon: 'Braces',
    keywords: ['schema markup', 'json-ld', 'structured data', 'schema.org', 'rich results'],
    tags: ['seo', 'structured data', 'json'],
    aliases: [
      'generate schema markup for my page',
      'create json-ld structured data',
      'add faq schema to my website',
    ],
    featured: true,
    popular: true,
    load: () => import('./schema-markup'),
  },
  {
    id: 'serp-preview',
    name: 'SERP Preview',
    slug: 'serp-preview',
    description:
      'Preview how your title and description will look in Google results on desktop and mobile, with realistic truncation.',
    categoryId: 'seo',
    icon: 'Search',
    keywords: ['serp preview', 'google result', 'snippet preview', 'search appearance'],
    tags: ['seo', 'search', 'preview'],
    aliases: ['preview my google result', 'how will my page look in google'],
    load: () => import('./serp-preview'),
  },
  {
    id: 'alt-text-generator',
    name: 'Alt Text Generator',
    slug: 'alt-text-generator',
    description:
      'Suggest accessible alt text from a filename or short image description, with length guidance and best-practice notes.',
    categoryId: 'seo',
    icon: 'Image',
    keywords: ['alt text', 'image accessibility', 'alt attribute', 'image seo'],
    tags: ['seo', 'accessibility', 'images'],
    aliases: ['write alt text for an image', 'generate image alt attributes'],
    load: () => import('./alt-text'),
  },
  {
    id: 'heading-hierarchy-checker',
    name: 'Heading Hierarchy Checker',
    slug: 'heading-hierarchy-checker',
    description:
      'Check HTML or Markdown headings for skipped levels, empty headings, multiple H1s and out-of-order outlines.',
    categoryId: 'seo',
    icon: 'Heading',
    keywords: ['heading hierarchy', 'h1 check', 'heading structure', 'outline', 'accessibility'],
    tags: ['seo', 'structure', 'accessibility'],
    aliases: ['check my heading structure', 'is my h1 h2 order right'],
    load: () => import('./heading-hierarchy'),
  },
  {
    id: 'robots-meta-generator',
    name: 'Robots Meta Generator',
    slug: 'robots-meta-generator',
    description:
      'Build a robots meta tag from individual directives such as noindex, nofollow and max-snippet, with plain-English notes.',
    categoryId: 'seo',
    icon: 'Shield',
    keywords: ['robots meta', 'noindex', 'nofollow', 'max-snippet', 'meta robots'],
    tags: ['seo', 'indexing', 'metadata'],
    aliases: ['make a noindex meta tag', 'generate robots meta content'],
    load: () => import('./robots-meta'),
  },
  {
    id: 'canonical-url-generator',
    name: 'Canonical URL Generator',
    slug: 'canonical-url-generator',
    description:
      'Normalise a URL for a canonical link — strip tracking parameters, force https, tidy the host and sort the query.',
    categoryId: 'seo',
    icon: 'Link',
    keywords: ['canonical url', 'rel canonical', 'url normalisation', 'duplicate content'],
    tags: ['seo', 'urls', 'canonical'],
    aliases: ['generate a canonical link', 'clean up a url for rel canonical'],
    popular: true,
    load: () => import('./canonical-url'),
  },
])
