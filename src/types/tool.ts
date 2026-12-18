import type { ComponentType } from 'react'

/** A category id — matches `CategoryId` union in `src/data/categories.ts`. */
export type CategoryId = string

export type AccentName = 'yellow' | 'blue' | 'coral' | 'mint'

/** How a tool performs its work. `local` means it never leaves the browser. */
export type ProcessingType = 'local' | 'server'

/**
 * `live` tools are fully implemented and routable.
 * `coming-soon` tools are listed but explicitly marked as not yet available.
 */
export type ToolStatus = 'live' | 'coming-soon'

export interface Category {
  id: CategoryId
  name: string
  slug: string
  description: string
  icon: string
  accent: AccentName
  sortOrder: number
}

/** Props every tool implementation receives. */
export interface ToolComponentProps {
  /** The registry entry this component is rendering. */
  tool: ToolMeta
  /**
   * Values supplied via the query string (e.g. `?q=...`).
   *
   * Optional so a tool can be rendered on its own — in tests, or as a
   * sub-component of another tool — without a search string.
   */
  params?: URLSearchParams
}

/**
 * A single entry in the tool registry.
 *
 * `load` is a lazy import so that a tool's implementation is only fetched
 * when its route is visited — this keeps the initial bundle small even with
 * hundreds of tools.
 */
export interface ToolMeta {
  id: string
  name: string
  slug: string
  description: string
  categoryId: CategoryId
  icon: string
  keywords: string[]
  tags: string[]
  /** Alternative phrasings and colloquial task descriptions used by search. */
  aliases: string[]
  featured: boolean
  popular: boolean
  status: ToolStatus
  processing: ProcessingType
  /** Required third-party libraries, surfaced in the UI as an install note. */
  requires: string[]
  load: () => Promise<{ default: ComponentType<ToolComponentProps> }>
}

/** A tool registry entry without the lazy loader — safe to serialise. */
export type ToolRecord = Omit<ToolMeta, 'load'>

export type FeedbackType = 'bug' | 'feature' | 'praise' | 'other'

/** The states a suggestion moves through in the Convex `toolSuggestions` table. */
export type SuggestionStatus = 'pending' | 'reviewing' | 'accepted' | 'rejected'

/** Sort orders offered on the All Tools directory. */
export type ToolSort = 'popular' | 'newest' | 'az' | 'za' | 'category'

export const TOOL_SORTS: { value: ToolSort; label: string }[] = [
  { value: 'popular', label: 'Most popular' },
  { value: 'newest', label: 'Recently added' },
  { value: 'az', label: 'Name (A–Z)' },
  { value: 'za', label: 'Name (Z–A)' },
  { value: 'category', label: 'Category' },
]
