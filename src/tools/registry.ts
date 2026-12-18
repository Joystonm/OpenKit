import type { ToolMeta } from '@/types/tool'
import { CATEGORY_BY_ID } from '@/data/categories'

import { imageTools } from './images'
import { videoTools } from './video'
import { audioTools } from './audio'
import { pdfTools } from './pdf'
import { documentTools } from './documents'
import { developerTools } from './developer'
import { textTools } from './text'
import { dataTools } from './data'
import { designTools } from './design'
import { productivityTools } from './productivity'
import { utilityTools } from './utilities'
import { converterTools } from './converters'
import { securityTools } from './security'
import { seoTools } from './seo'
import { socialTools } from './social'
import { businessTools } from './business'
import { financeTools } from './finance'
import { mathTools } from './math'
import { educationTools } from './education'
import { aiTools } from './ai'
import { fileTools } from './files'
import { webTools } from './web'
import { dateTimeTools } from './datetime'
import { generatorTools } from './generators'
import { extraTools } from './extra'

/**
 * The complete OpenKit catalogue.
 *
 * Each category module owns its own tools, so the directory can grow without
 * any single file becoming unwieldy. Everything here is static so that the
 * bundler can code-split each tool implementation on demand.
 */
export const TOOLS: ToolMeta[] = [
  ...imageTools,
  ...videoTools,
  ...audioTools,
  ...pdfTools,
  ...documentTools,
  ...developerTools,
  ...textTools,
  ...dataTools,
  ...designTools,
  ...productivityTools,
  ...utilityTools,
  ...converterTools,
  ...securityTools,
  ...seoTools,
  ...socialTools,
  ...businessTools,
  ...financeTools,
  ...mathTools,
  ...educationTools,
  ...aiTools,
  ...fileTools,
  ...webTools,
  ...dateTimeTools,
  ...generatorTools,
  ...extraTools,
]

export const LIVE_TOOLS: ToolMeta[] = TOOLS.filter((tool) => tool.status === 'live')

export const COMING_SOON_TOOLS: ToolMeta[] = TOOLS.filter((tool) => tool.status !== 'live')

export const TOOLS_BY_SLUG: Record<string, ToolMeta> = Object.fromEntries(
  TOOLS.map((tool) => [tool.slug, tool]),
)

export const TOOLS_BY_ID: Record<string, ToolMeta> = Object.fromEntries(
  TOOLS.map((tool) => [tool.id, tool]),
)

export const TOOL_COUNT = LIVE_TOOLS.length

export function getToolBySlug(slug: string): ToolMeta | undefined {
  return TOOLS_BY_SLUG[slug]
}

export function getToolsByCategory(categoryId: string): ToolMeta[] {
  return LIVE_TOOLS.filter((tool) => tool.categoryId === categoryId)
}

export function countToolsByCategory(): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const tool of LIVE_TOOLS) {
    counts[tool.categoryId] = (counts[tool.categoryId] ?? 0) + 1
  }
  return counts
}

/** Featured tools, in registry order. */
export function getFeaturedTools(limit?: number): ToolMeta[] {
  const featured = LIVE_TOOLS.filter((tool) => tool.featured)
  return limit ? featured.slice(0, limit) : featured
}

/**
 * The tools shown in the homepage's "Popular tools" grid.
 *
 * The grid is the first thing a visitor sees, so it is curated rather than
 * derived from a flag: a spread across categories, each one a tool that
 * genuinely works. The ids are checked against the registry when the list is
 * read, so removing a tool here is harmless.
 */
export const HOMEPAGE_POPULAR_IDS = [
  'image-compressor',
  'pdf-merger',
  'json-formatter',
  'word-counter',
  'qr-code-generator',
  'password-generator',
  'base64-encoder',
  'color-picker',
  'unit-converter',
  'markdown-editor',
  'uuid-generator',
  'csv-to-json',
] as const

/**
 * The tools shown in the homepage's "Hand-picked essentials" grid.
 *
 * One from each of several different areas, so the grid reads as a range
 * rather than a shelf of near-identical converters.
 */
export const HOMEPAGE_FEATURED_IDS = [
  'image-cropper',
  'pdf-splitter',
  'regex-tester',
  'text-diff',
  'palette-generator',
  'pomodoro-timer',
  'csv-viewer',
  'timestamp-converter',
] as const

/** Resolve a list of ids to tools, dropping any that no longer exist. */
function resolveIds(ids: readonly string[]): ToolMeta[] {
  const tools: ToolMeta[] = []
  for (const id of ids) {
    const tool = TOOLS_BY_ID[id]
    if (tool && tool.status === 'live') tools.push(tool)
  }
  return tools
}

/**
 * The homepage popular grid.
 *
 * Falls back to the popular flag if the curated list resolves to nothing, so
 * the homepage is never empty.
 */
export function getHomepagePopular(limit = 12): ToolMeta[] {
  const curated = resolveIds(HOMEPAGE_POPULAR_IDS)
  if (curated.length > 0) return curated.slice(0, limit)
  return getPopularTools(limit)
}

/** The homepage featured grid, with the same fallback. */
export function getHomepageFeatured(limit = 8): ToolMeta[] {
  const curated = resolveIds(HOMEPAGE_FEATURED_IDS)
  if (curated.length > 0) return curated.slice(0, limit)
  return getFeaturedTools(limit)
}

/** Popular tools, in registry order. */
export function getPopularTools(limit?: number): ToolMeta[] {
  const popular = LIVE_TOOLS.filter((tool) => tool.popular)
  const list = popular.length > 0 ? popular : LIVE_TOOLS
  return limit ? list.slice(0, limit) : list
}

/**
 * Validate the registry at module load.
 *
 * Catches the two mistakes that are easy to make when adding tools by hand:
 * a duplicate slug and a category id that does not exist.
 */
export function validateRegistry(tools: ToolMeta[] = TOOLS): string[] {
  const problems: string[] = []
  const slugs = new Set<string>()
  const ids = new Set<string>()

  for (const tool of tools) {
    if (slugs.has(tool.slug)) problems.push(`Duplicate slug: ${tool.slug}`)
    if (ids.has(tool.id)) problems.push(`Duplicate id: ${tool.id}`)
    slugs.add(tool.slug)
    ids.add(tool.id)

    if (!CATEGORY_BY_ID[tool.categoryId]) {
      problems.push(`Unknown category "${tool.categoryId}" on tool ${tool.id}`)
    }
    if (!tool.description.trim()) {
      problems.push(`Missing description on tool ${tool.id}`)
    }
    if (!tool.name.trim()) {
      problems.push(`Missing name on tool ${tool.id}`)
    }
  }

  return problems
}

if (import.meta.env.DEV) {
  const problems = validateRegistry()
  if (problems.length > 0) {
    // eslint-disable-next-line no-console
    console.error('[OpenKit] Tool registry problems:\n' + problems.join('\n'))
  }
}
