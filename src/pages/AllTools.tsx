import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react'
import clsx from 'clsx'
import { useSeo } from '@/hooks/useSeo'
import { ToolCard, ToolListItem } from '@/components/tools/ToolCard'
import { CATEGORIES, CATEGORY_BY_SLUG } from '@/data/categories'
import { LIVE_TOOLS } from '@/tools/registry'
import { useCatalog, orderByCatalog } from '@/hooks/useCatalog'
import { searchTools } from '@/utils/search'
import { useRecentSearches } from '@/hooks/useLibrary'
import type { ToolMeta, ToolSort } from '@/types/tool'
import { TOOL_SORTS } from '@/types/tool'

const PAGE_SIZE = 24

export default function AllToolsPage() {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [sort, setSort] = useState<ToolSort>((params.get('sort') as ToolSort) ?? 'popular')
  const [categorySlug, setCategorySlug] = useState<string>(params.get('category') ?? 'all')
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [showFilters, setShowFilters] = useState(false)
  const { record } = useRecentSearches()
  const { catalog } = useCatalog()

  useSeo({
    title: 'All tools',
    description:
      'Browse every free tool in the OpenKit catalogue. Filter by category, sort by popularity or name, and find the exact tool you need.',
    path: '/tools',
  })

  // Keep the URL in sync so the directory is shareable and linkable.
  useEffect(() => {
    const next = new URLSearchParams()
    if (query.trim()) next.set('q', query.trim())
    if (sort !== 'popular') next.set('sort', sort)
    if (categorySlug !== 'all') next.set('category', categorySlug)
    setParams(next, { replace: true })
  }, [query, sort, categorySlug, setParams])

  const filtered = useMemo(() => {
    const base =
      categorySlug === 'all'
        ? LIVE_TOOLS
        : LIVE_TOOLS.filter((tool) => tool.categoryId === CATEGORY_BY_SLUG[categorySlug]?.id)

    const searched = query.trim() ? searchTools(base, query, base.length) : base.map((tool) => ({ tool }))
    const list = searched.map((result) => result.tool)

    switch (sort) {
      case 'az':
        return [...list].sort((a, b) => a.name.localeCompare(b.name))
      case 'za':
        return [...list].sort((a, b) => b.name.localeCompare(a.name))
      case 'newest':
        return orderByCatalog(list, catalog, 'newest')
      case 'category':
        return [...list].sort(
          (a, b) =>
            (CATEGORY_BY_SLUG[categorySlug]?.id ?? '').localeCompare(a.categoryId) ||
            a.name.localeCompare(b.name),
        )
      case 'popular':
      default:
        return orderByCatalog(list, catalog, 'popular')
    }
  }, [catalog, categorySlug, query, sort])

  useEffect(() => {
    setVisible(PAGE_SIZE)
  }, [query, sort, categorySlug])

  const shown = filtered.slice(0, visible)
  const remaining = Math.max(filtered.length - visible, 0)

  const submitSearch = (value: string) => {
    setQuery(value)
    if (value.trim()) record(value)
  }

  return (
    <div className="container-page section">
      <header className="max-w-2xl">
        <span className="chip chip-yellow">{LIVE_TOOLS.length} free tools</span>
        <h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">All tools</h1>
        <p className="mt-3 text-pretty text-ink-600">
          Every tool in the catalogue is free, needs no account, and — where the format allows —
          runs entirely in your browser.
        </p>
      </header>

      {/* Controls */}
      <div className="mt-8 border-2 border-ink bg-card">
        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(event) => submitSearch(event.target.value)}
              placeholder="Filter by name, keyword or task…"
              aria-label="Filter tools"
              className="input pl-9"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-400 hover:text-ink"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={clsx('btn btn-md', showFilters ? 'btn-secondary' : 'btn-default')}
              aria-expanded={showFilters}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              Filters
            </button>

            <label className="sr-only" htmlFor="tool-sort">
              Sort tools
            </label>
            <select
              id="tool-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as ToolSort)}
              className="select w-auto"
            >
              {TOOL_SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <div className="flex border-2 border-ink">
              <button
                type="button"
                onClick={() => setView('grid')}
                aria-label="Grid view"
                aria-pressed={view === 'grid'}
                className={clsx(
                  'flex h-9 w-9 items-center justify-center',
                  view === 'grid' ? 'bg-accent-yellow' : 'bg-card hover:bg-paper',
                )}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                aria-label="List view"
                aria-pressed={view === 'list'}
                className={clsx(
                  'flex h-9 w-9 items-center justify-center border-l-2 border-ink',
                  view === 'list' ? 'bg-accent-yellow' : 'bg-card hover:bg-paper',
                )}
              >
                <List className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="border-t-2 border-ink p-4">
            <p className="label">Category</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCategorySlug('all')}
                className={clsx('chip', categorySlug === 'all' ? 'chip-yellow' : 'bg-card')}
                aria-pressed={categorySlug === 'all'}
              >
                All categories
              </button>
              {CATEGORIES.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setCategorySlug(category.slug)}
                  aria-pressed={categorySlug === category.slug}
                  className={clsx('chip', categorySlug === category.slug ? 'chip-yellow' : 'bg-card')}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <p className="mt-4 text-sm text-ink-400" role="status" aria-live="polite">
        Showing {shown.length} of {filtered.length} tool{filtered.length === 1 ? '' : 's'}
      </p>

      {filtered.length === 0 ? (
        <div className="mt-8 border-2 border-ink bg-card p-10 text-center">
          <h2 className="font-display text-xl font-bold">No tools match that filter</h2>
          <p className="mt-2 text-sm text-ink-600">
            Try a different keyword, or{' '}
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setCategorySlug('all')
              }}
              className="underline underline-offset-2"
            >
              clear the filters
            </button>
            .
          </p>
        </div>
      ) : (
        <div
          className={clsx(
            'mt-4 grid gap-4',
            view === 'grid' ? 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1',
          )}
        >
          {shown.map((tool: ToolMeta) =>
            view === 'grid' ? (
              <ToolCard key={tool.id} tool={tool} />
            ) : (
              <ToolListItem key={tool.id} tool={tool} />
            ),
          )}
        </div>
      )}

      {remaining > 0 && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((v) => v + PAGE_SIZE)}
            className="btn btn-md btn-primary"
          >
            Load {Math.min(remaining, PAGE_SIZE)} more
          </button>
        </div>
      )}

      <p className="mt-10 text-center text-sm text-ink-400">
        Looking for something specific that isn&rsquo;t here?{' '}
        <Link to="/contact" className="underline underline-offset-2">
          Tell us
        </Link>
        .
      </p>
    </div>
  )
}
