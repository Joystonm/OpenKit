import { LIVE_TOOLS } from '@/tools/registry'
import { CATEGORIES } from '@/data/categories'
import { convexQuery, isConvexConfigured } from './convex'
import type { AccentName, ProcessingType, ToolMeta, ToolStatus } from '@/types/tool'

/** A catalogue entry as it is stored in the Convex database. */
export interface CatalogTool {
  id: string
  name: string
  slug: string
  description: string
  categoryId: string
  keywords: string[]
  tags: string[]
  aliases: string[]
  featured: boolean
  popular: boolean
  status: ToolStatus
  processing: ProcessingType
  icon: string
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface CatalogCategory {
  id: string
  name: string
  slug: string
  description: string
  icon: string
  accent: AccentName
  sortOrder: number
  toolCount: number
}

export interface Catalog {
  tools: CatalogTool[]
  categories: CatalogCategory[]
  /**
   * Where the data came from:
   *   - `convex` — read from the Convex deployment
   *   - `local`  — read from the bundled registry in the browser
   */
  source: 'convex' | 'local'
  fetchedAt: number
}

/** A tool row as the Convex `tools:listTools` query returns it. */
interface ConvexTool {
  id: string
  name: string
  slug: string
  description: string
  categoryId: string
  keywords?: string[] | null
  tags?: string[] | null
  aliases?: string[] | null
  featured?: boolean | null
  popular?: boolean | null
  status?: string | null
  processing?: string | null
  icon?: string | null
  sortOrder?: number | null
  createdAt?: string | null
  updatedAt?: string | null
}

/** A category row as the Convex `categories:listCategories` query returns it. */
interface ConvexCategory {
  id: string
  name: string
  slug: string
  description: string
  icon: string
  accent?: string | null
  sortOrder?: number | null
  toolCount?: number | null
}

const ACCENTS: AccentName[] = ['yellow', 'blue', 'coral', 'mint']

/** Keep only the accents the design system knows about. */
function toAccent(value: string | null | undefined): AccentName {
  return ACCENTS.includes(value as AccentName) ? (value as AccentName) : 'yellow'
}

/** Keep only the statuses the app knows about. */
function toStatus(value: string | null | undefined): ToolStatus {
  return value === 'coming-soon' ? 'coming-soon' : 'live'
}

/** Keep only the processing kinds the app knows about. */
function toProcessing(value: string | null | undefined): ProcessingType {
  return value === 'server' ? 'server' : 'local'
}

/** Map a registry entry into the catalogue shape. */
export function toCatalogTool(tool: ToolMeta, index: number): CatalogTool {
  return {
    id: tool.id,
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
  }
}

/** The catalogue built from the bundled registry — the local fallback. */
export function localCatalog(): Catalog {
  return {
    tools: LIVE_TOOLS.map(toCatalogTool),
    categories: CATEGORIES.map((category) => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      icon: category.icon,
      accent: category.accent,
      sortOrder: category.sortOrder,
      toolCount: LIVE_TOOLS.filter((tool) => tool.categoryId === category.id).length,
    })),
    source: 'local',
    fetchedAt: Date.now(),
  }
}

/**
 * Load the catalogue.
 *
 * In production this reads from the Convex deployment. If the deployment is
 * unreachable — which is the normal case in local development, and the case
 * when no deployment has been configured at all — the bundled registry is used
 * instead, so the site always has a working catalogue.
 */
export async function fetchCatalog(): Promise<Catalog> {
  if (!isConvexConfigured()) return localCatalog()

  try {
    const [toolRows, categoryRows] = await Promise.all([
      convexQuery<ConvexTool[]>('tools:listTools'),
      convexQuery<ConvexCategory[]>('categories:listCategories'),
    ])

    if (!Array.isArray(toolRows) || toolRows.length === 0) return localCatalog()

    const tools: CatalogTool[] = toolRows.map((row, index) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      categoryId: row.categoryId,
      keywords: row.keywords ?? [],
      tags: row.tags ?? [],
      aliases: row.aliases ?? [],
      featured: Boolean(row.featured),
      popular: Boolean(row.popular),
      status: toStatus(row.status),
      processing: toProcessing(row.processing),
      icon: row.icon ?? 'Wrench',
      sortOrder: row.sortOrder ?? index,
      createdAt: row.createdAt ?? '2026-01-01T00:00:00.000Z',
      updatedAt: row.updatedAt ?? '2026-01-01T00:00:00.000Z',
    }))

    const categories: CatalogCategory[] =
      Array.isArray(categoryRows) && categoryRows.length > 0
        ? categoryRows.map((row, index) => ({
            id: row.id,
            name: row.name,
            slug: row.slug,
            description: row.description,
            icon: row.icon,
            accent: toAccent(row.accent),
            sortOrder: row.sortOrder ?? index,
            toolCount: row.toolCount ?? 0,
          }))
        : CATEGORIES.map((category) => ({
            id: category.id,
            name: category.name,
            slug: category.slug,
            description: category.description,
            icon: category.icon,
            accent: category.accent,
            sortOrder: category.sortOrder,
            toolCount: tools.filter((tool) => tool.categoryId === category.id).length,
          }))

    return { tools, categories, source: 'convex', fetchedAt: Date.now() }
  } catch {
    return localCatalog()
  }
}
