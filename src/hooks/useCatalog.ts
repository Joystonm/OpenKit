import { useEffect, useMemo, useState } from 'react'
import { fetchCatalog, localCatalog } from '@/services/catalog'
import type { Catalog, CatalogTool } from '@/services/catalog'
import type { ToolMeta } from '@/types/tool'

export type CatalogState = 'loading' | 'ready' | 'error'

/**
 * The tool catalogue.
 *
 * In production the catalogue comes from the Convex deployment; in local
 * development it falls back to the bundled registry, so the pages always have
 * something real to show.
 */
export function useCatalog() {
  const [catalog, setCatalog] = useState<Catalog>(() => localCatalog())
  const [state, setState] = useState<CatalogState>('loading')

  useEffect(() => {
    let cancelled = false

    fetchCatalog()
      .then((result) => {
        if (cancelled) return
        setCatalog(result)
        setState('ready')
      })
      .catch(() => {
        if (cancelled) return
        setCatalog(localCatalog())
        setState('error')
      })

    return () => {
      cancelled = true
    }
  }, [])

  return { catalog, state, source: catalog.source }
}

/** Tool counts per category id, taken from the catalogue. */
export function useCatalogCounts(catalog: Catalog): Record<string, number> {
  return useMemo(() => {
    const counts: Record<string, number> = {}
    for (const category of catalog.categories) {
      counts[category.id] = category.toolCount
    }
    return counts
  }, [catalog])
}

/**
 * Reorder local tools to match the catalogue.
 *
 * The registry is the source of truth for what actually exists; the published
 * catalogue decides which tools are surfaced first and which are newest.
 */
export function orderByCatalog(
  tools: ToolMeta[],
  catalog: Catalog,
  mode: 'popular' | 'newest' = 'popular',
): ToolMeta[] {
  const bySlug = new Map<string, CatalogTool>()
  for (const entry of catalog.tools) bySlug.set(entry.slug, entry)

  return [...tools].sort((a, b) => {
    const aEntry = bySlug.get(a.slug)
    const bEntry = bySlug.get(b.slug)

    if (mode === 'newest') {
      const aTime = aEntry?.createdAt ?? ''
      const bTime = bEntry?.createdAt ?? ''
      if (aTime !== bTime) return bTime.localeCompare(aTime)
      return a.name.localeCompare(b.name)
    }

    const score = (entry?: CatalogTool, tool?: ToolMeta) => {
      let value = 0
      if (entry?.popular) value += 2
      else if (tool?.popular) value += 2
      if (entry?.featured) value += 1
      else if (tool?.featured) value += 1
      return value
    }

    const difference = score(bEntry, b) - score(aEntry, a)
    if (difference !== 0) return difference
    return a.name.localeCompare(b.name)
  })
}
