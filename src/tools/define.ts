import type { ComponentType } from 'react'
import type { ProcessingType, ToolComponentProps, ToolMeta, ToolStatus } from '@/types/tool'

export interface ToolDefinition {
  id: string
  name: string
  slug: string
  description: string
  categoryId: string
  icon: string
  keywords?: string[]
  tags?: string[]
  aliases?: string[]
  featured?: boolean
  popular?: boolean
  status?: ToolStatus
  processing?: ProcessingType
  requires?: string[]
  /** Lazy import of the implementation. */
  load: () => Promise<{ default: ComponentType<ToolComponentProps> }>
}

/**
 * Creates a fully-populated tool registry entry from a compact definition.
 *
 * Every field has a sensible default so that adding a tool means writing one
 * object — no boilerplate and no chance of forgetting a required field.
 */
export function defineTool(def: ToolDefinition): ToolMeta {
  return {
    id: def.id,
    name: def.name,
    slug: def.slug,
    description: def.description,
    categoryId: def.categoryId,
    icon: def.icon,
    keywords: def.keywords ?? [],
    tags: def.tags ?? [],
    aliases: def.aliases ?? [],
    featured: def.featured ?? false,
    popular: def.popular ?? false,
    status: def.status ?? 'live',
    processing: def.processing ?? 'local',
    requires: def.requires ?? [],
    load: def.load,
  }
}

/** Build several tools that share a single implementation module. */
export function defineTools(defs: ToolDefinition[]): ToolMeta[] {
  return defs.map(defineTool)
}

/**
 * Derive a slug from a tool name.
 * `Image Compressor` → `image-compressor`
 */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
