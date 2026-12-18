import { defineTools } from '../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Web Tools.
 *
 * Every entry runs entirely in the browser — no request is ever made, and no
 * value you type leaves the page. The implementation files are grouped by
 * subject so that related tools share one lazy-loaded chunk.
 */
export const webTools: ToolMeta[] = defineTools([
  {
    id: 'url-encoder-decoder',
    name: 'URL Encoder / Decoder',
    slug: 'url-encoder-decoder',
    description:
      'Encode text to percent-encoded form or decode it back, choosing between full URL, single component or query string rules.',
    categoryId: 'web',
    icon: 'Percent',
    keywords: ['percent encoding', 'uri', 'escape', 'unescape', 'url safe'],
    tags: ['web', 'url', 'encoding'],
    aliases: [
      'encode a url',
      'decode percent encoded text',
      'escape a url for a query string',
      'turn %20 back into a space',
    ],
    featured: true,
    popular: true,
    load: () => import('./urls'),
  },
  {
    id: 'url-analyzer',
    name: 'URL Analyzer',
    slug: 'url-analyzer',
    description:
      'Break a URL into scheme, host, port, path, query and fragment, and flag issues such as missing https or embedded credentials.',
    categoryId: 'web',
    icon: 'Link2',
    keywords: ['breakdown', 'parts', 'domain', 'path', 'query parameters', 'inspect'],
    tags: ['web', 'url', 'analysis'],
    aliases: [
      'break down this url',
      'what are the parts of a url',
      'check a link for problems',
      'see the query parameters in a url',
    ],
    featured: true,
    popular: true,
    load: () => import('./urls'),
  },
  {
    id: 'query-string-builder',
    name: 'Query String Builder',
    slug: 'query-string-builder',
    description:
      'Build a query string from key and value rows with optional percent-encoding, alphabetical sorting and a choice of separator.',
    categoryId: 'web',
    icon: 'List',
    keywords: ['params', 'parameters', 'querystring', 'url builder', 'ampersand'],
    tags: ['web', 'url', 'query'],
    aliases: [
      'build a query string',
      'make url parameters',
      'create a querystring from a list',
      'turn key value pairs into a url',
    ],
    featured: true,
    load: () => import('./urls'),
  },
  {
    id: 'query-json-converter',
    name: 'Query to JSON Converter',
    slug: 'query-json-converter',
    description:
      'Convert a query string to nested JSON, or flatten a JSON object back into query parameters, with depth and type controls.',
    categoryId: 'web',
    icon: 'Braces',
    keywords: ['json', 'query', 'nested', 'flatten', 'params to object'],
    tags: ['web', 'json', 'query'],
    aliases: [
      'convert query string to json',
      'turn json into url parameters',
      'flatten json into a querystring',
      'nested query parameters as json',
    ],
    load: () => import('./urls'),
  },
  {
    id: 'html-entity-encoder',
    name: 'HTML Entity Encoder',
    slug: 'html-entity-encoder',
    description:
      'Encode text as HTML entities or decode named, decimal and hexadecimal entities back into plain characters.',
    categoryId: 'web',
    icon: 'Code2',
    keywords: ['html escape', 'entities', 'ampersand', 'character codes', 'decode'],
    tags: ['web', 'html', 'encoding'],
    aliases: [
      'encode html entities',
      'decode html entities',
      'escape ampersands for html',
      'turn html entities back into text',
    ],
    popular: true,
    load: () => import('./markup'),
  },
  {
    id: 'user-agent-parser',
    name: 'User-Agent Parser',
    slug: 'user-agent-parser',
    description:
      'Parse a user-agent string to identify the browser, rendering engine, operating system and device type.',
    categoryId: 'web',
    icon: 'Bot',
    keywords: ['ua string', 'browser detection', 'device', 'crawler', 'user agent'],
    tags: ['web', 'user agent', 'analysis'],
    aliases: [
      'parse a user agent string',
      'what browser is this user agent',
      'detect the device from a user agent',
      'is this user agent a bot',
    ],
    featured: true,
    load: () => import('./analysis'),
  },
  {
    id: 'ip-address-validator',
    name: 'IP Address Validator',
    slug: 'ip-address-validator',
    description:
      'Validate an IPv4 or IPv6 address, check a CIDR range, and see how the address is classified and converted.',
    categoryId: 'web',
    icon: 'Network',
    keywords: ['ipv4', 'ipv6', 'cidr', 'subnet', 'private', 'loopback'],
    tags: ['web', 'network', 'ip'],
    aliases: [
      'validate an ip address',
      'is this ip private or public',
      'check an ip against a cidr range',
      'convert an ipv6 address to decimal',
    ],
    load: () => import('./analysis'),
  },
  {
    id: 'sitemap-generator',
    name: 'Sitemap Generator',
    slug: 'sitemap-generator',
    description:
      'Generate an XML sitemap from a base URL and a list of paths, with last modified dates, change frequency and priority.',
    categoryId: 'web',
    icon: 'Waypoints',
    keywords: ['xml', 'sitemap', 'urlset', 'lastmod', 'changefreq'],
    tags: ['web', 'sitemap', 'xml'],
    aliases: [
      'make an xml sitemap',
      'generate sitemap.xml for my site',
      'build a urlset from a list of pages',
      'create a sitemap with last modified dates',
    ],
    load: () => import('./markup'),
  },
  {
    id: 'og-preview-generator',
    name: 'Open Graph Preview Generator',
    slug: 'og-preview-generator',
    description:
      'Build Open Graph and Twitter card meta tags for a page, with character limits and a visual card preview.',
    categoryId: 'web',
    icon: 'Share2',
    keywords: ['open graph', 'twitter card', 'social share', 'preview', 'og tags'],
    tags: ['web', 'open graph', 'social'],
    aliases: [
      'make open graph tags',
      'preview how a link looks when shared',
      'generate twitter card meta tags',
      'create a social share preview',
    ],
    load: () => import('./markup'),
  },
  {
    id: 'web-font-generator',
    name: 'Web Font Stack Generator',
    slug: 'web-font-generator',
    description:
      'Build a CSS font stack from a web-safe or Google font, choosing fallbacks, weights, styles and font-display.',
    categoryId: 'web',
    icon: 'Baseline',
    keywords: ['font stack', 'fallback', 'css', 'typography', 'google fonts'],
    tags: ['web', 'css', 'typography'],
    aliases: [
      'make a css font stack',
      'choose font fallbacks for my site',
      'generate a google fonts import',
      'build a font family declaration',
    ],
    load: () => import('./media'),
  },
])
