/**
 * Generates the static artefacts that are derived from the tool registry:
 *
 *   - `convex/_seed/catalogue.json` — the catalogue pushed into the Convex
 *     deployment by `npm run seed:convex`.
 *   - `public/sitemap.xml` — every page and tool route.
 *   - `public/robots.txt` — crawler rules and the sitemap pointer.
 *
 * Run with: `npm run generate`
 */
import { build } from 'esbuild'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.cwd()
const cacheDir = path.join(root, 'node_modules', '.cache', 'openkit-registry')

// Load `.env` (if present) so `VITE_SITE_URL` can be used as a fallback.
try {
  process.loadEnvFile(path.join(root, '.env'))
} catch {
  // No .env file — the defaults below apply.
}

/**
 * The canonical origin of the deployed site.
 *
 * Set `SITE_URL` in the environment (or `VITE_SITE_URL` in `.env`) when the
 * site does not live on the default domain.
 */
const SITE = (
  process.env.SITE_URL ??
  process.env.VITE_SITE_URL ??
  'https://outgoing-mongoose-664.convex.site'
).replace(/\/+$/, '')

await rm(cacheDir, { recursive: true, force: true })
await mkdir(cacheDir, { recursive: true })

await build({
  entryPoints: [path.join(root, 'scripts', 'registry-entry.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  outdir: cacheDir,
  logLevel: 'error',
  define: { 'import.meta.env.DEV': 'false' },
  alias: { '@': path.join(root, 'src') },
})

const { TOOLS, CATEGORIES } = await import(
  pathToFileURL(path.join(cacheDir, 'registry-entry.js')).href
)

const liveTools = TOOLS.filter((tool) => tool.status === 'live')

/* ----------------------------------------------------------- seed catalogue */

// The field names here match the Convex schema in `convex/schema.ts`, so the
// seed can be pushed straight into the `tools` and `categories` tables.
const seed = {
  generatedFrom: 'src/tools/registry.ts',
  toolCount: liveTools.length,
  tools: liveTools.map((tool, index) => ({
    toolId: tool.id,
    name: tool.name,
    slug: tool.slug,
    description: tool.description,
    categoryId: tool.categoryId,
    keywords: tool.keywords,
    tags: tool.tags,
    aliases: tool.aliases,
    featured: tool.featured,
    popular: tool.popular,
    status: tool.status,
    processing: tool.processing,
    icon: tool.icon,
    sortOrder: index,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  })),
  categories: CATEGORIES.map((category) => ({
    categoryId: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    icon: category.icon,
    accent: category.accent,
    sortOrder: category.sortOrder,
    toolCount: liveTools.filter((tool) => tool.categoryId === category.id).length,
  })),
}

const seedDir = path.join(root, 'convex', '_seed')
await mkdir(seedDir, { recursive: true })
await writeFile(
  path.join(seedDir, 'catalogue.json'),
  `${JSON.stringify(seed, null, 2)}\n`,
  'utf8',
)

/* ------------------------------------------------------------------ sitemap */

const staticPaths = [
  { loc: '/', priority: '1.0', changefreq: 'weekly' },
  { loc: '/tools', priority: '0.9', changefreq: 'weekly' },
  { loc: '/categories', priority: '0.8', changefreq: 'monthly' },
  { loc: '/about', priority: '0.5', changefreq: 'yearly' },
  { loc: '/privacy', priority: '0.4', changefreq: 'yearly' },
  { loc: '/contact', priority: '0.4', changefreq: 'yearly' },
]

const urls = [
  ...staticPaths.map(
    (entry) =>
      `  <url><loc>${SITE}${entry.loc}</loc><changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`,
  ),
  ...CATEGORIES.map(
    (category) =>
      `  <url><loc>${SITE}/categories/${category.slug}</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>`,
  ),
  ...liveTools.map(
    (tool) =>
      `  <url><loc>${SITE}/tools/${tool.slug}</loc><changefreq>monthly</changefreq><priority>${tool.featured || tool.popular ? '0.8' : '0.6'}</priority></url>`,
  ),
]

await writeFile(
  path.join(root, 'public', 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
  'utf8',
)

/* ------------------------------------------------------------------- robots */

await writeFile(
  path.join(root, 'public', 'robots.txt'),
  `User-agent: *\nAllow: /\n\nDisallow: /favorites\nDisallow: /recent\n\nSitemap: ${SITE}/sitemap.xml\n`,
  'utf8',
)

console.log(
  `Generated catalogue seed (${seed.tools.length} tools), sitemap (${urls.length} urls) and robots.txt.`,
)
