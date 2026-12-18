import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, Search, X } from 'lucide-react'
import clsx from 'clsx'
import { useSearchDialog } from './SearchProvider'
import { LIVE_TOOLS, TOOL_COUNT } from '@/tools/registry'
import { searchTools, noResultSuggestions } from '@/utils/search'
import { useRecentSearches } from '@/hooks/useLibrary'
import { getIcon } from '@/components/icons'
import { CATEGORY_BY_ID, ACCENT_CLASSES } from '@/data/categories'

/**
 * Global search.
 *
 * Searches the whole catalogue instantly and entirely in the browser. Recent
 * searches are kept in localStorage and never leave the device.
 */
export function SearchDialog() {
  const { isOpen, query: externalQuery, close, open } = useSearchDialog()
  const [query, setQuery] = useState(externalQuery)
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { terms, record, clear } = useRecentSearches()

  useEffect(() => {
    setQuery(externalQuery)
  }, [externalQuery])

  useEffect(() => {
    if (isOpen) {
      setActiveIndex(0)
      // Focus after the dialog has painted.
      const timer = window.setTimeout(() => inputRef.current?.focus(), 30)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [isOpen])

  const results = useMemo(() => {
    if (!query.trim()) return []
    return searchTools(LIVE_TOOLS, query, 30)
  }, [query])

  const suggestions = useMemo(
    () => (query.trim() && results.length === 0 ? noResultSuggestions(LIVE_TOOLS, query) : []),
    [query, results.length],
  )

  const rowCount = query.trim() ? results.length + suggestions.length : terms.length

  const go = useCallback(
    (slug: string) => {
      record(query)
      close()
      navigate(`/tools/${slug}`)
    },
    [close, navigate, query, record],
  )

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
        return
      }

      if (!query.trim()) {
        if (event.key === 'ArrowDown' && terms.length > 0) {
          event.preventDefault()
          setActiveIndex((i) => (i + 1) % terms.length)
        } else if (event.key === 'ArrowUp' && terms.length > 0) {
          event.preventDefault()
          setActiveIndex((i) => (i - 1 + terms.length) % terms.length)
        } else if (event.key === 'Enter' && terms[activeIndex]) {
          event.preventDefault()
          setQuery(terms[activeIndex])
        }
        return
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setActiveIndex((i) => (i + 1) % Math.max(rowCount, 1))
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setActiveIndex((i) => (i - 1 + Math.max(rowCount, 1)) % Math.max(rowCount, 1))
      } else if (event.key === 'Enter') {
        event.preventDefault()
        if (results[activeIndex]) {
          go(results[activeIndex].tool.slug)
        } else if (suggestions[activeIndex - results.length]) {
          go(suggestions[activeIndex - results.length].slug)
        }
      }
    },
    [activeIndex, close, go, query, results, rowCount, suggestions, terms],
  )

  // Keep the highlighted row inside the scroll container.
  useEffect(() => {
    const container = listRef.current
    if (!container) return
    const row = container.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
    row?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  if (!isOpen) return null

  const hasQuery = query.trim().length > 0

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[10vh] sm:pt-[14vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Search tools"
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-ink/60"
        aria-label="Close search"
        onClick={close}
        tabIndex={-1}
      />

      <div
        className="relative flex max-h-[72vh] w-full max-w-2xl animate-pop-in flex-col border-2 border-ink bg-card shadow-brutal-xl"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b-2 border-ink px-4">
          <Search className="h-5 w-5 shrink-0 text-ink-400" aria-hidden />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            placeholder={`Search ${TOOL_COUNT} tools…`}
            aria-label="Search tools"
            className="w-full bg-transparent py-4 font-display text-base outline-none placeholder:text-ink-400"
          />
          <button
            type="button"
            onClick={close}
            className="icon-btn bg-paper"
            aria-label="Close search"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div ref={listRef} className="min-h-[120px] flex-1 overflow-y-auto p-2">
          {!hasQuery && (
            <div className="p-2">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-display text-xs font-bold uppercase tracking-wider text-ink-400">
                  Recent searches
                </h2>
                {terms.length > 0 && (
                  <button
                    type="button"
                    onClick={clear}
                    className="font-display text-xs font-bold uppercase tracking-wider underline underline-offset-2 hover:text-ink"
                  >
                    Clear
                  </button>
                )}
              </div>

              {terms.length === 0 ? (
                <p className="px-2 py-6 text-center text-sm text-ink-400">
                  No recent searches yet. Try &ldquo;compress image&rdquo; or &ldquo;json formatter&rdquo;.
                </p>
              ) : (
                <ul>
                  {terms.map((term, index) => (
                    <li key={term}>
                      <button
                        type="button"
                        data-index={index}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => {
                          setQuery(term)
                          inputRef.current?.focus()
                        }}
                        className={clsx(
                          'flex w-full items-center gap-3 px-3 py-2.5 text-left font-display text-sm',
                          index === activeIndex ? 'bg-accent-yellow' : 'hover:bg-paper',
                        )}
                      >
                        <Clock className="h-4 w-4 shrink-0 text-ink-400" aria-hidden />
                        {term}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {hasQuery && results.length === 0 && suggestions.length === 0 && (
            <div className="px-4 py-10 text-center">
              <p className="font-display text-lg font-bold">No tools match &ldquo;{query}&rdquo;</p>
              <p className="mt-1 text-sm text-ink-400">
                Try a shorter phrase, or browse every category from the menu.
              </p>
            </div>
          )}

          {hasQuery && results.length > 0 && (
            <ul>
              {results.map((result, index) => {
                const category = CATEGORY_BY_ID[result.tool.categoryId]
                const accent = ACCENT_CLASSES[category?.accent ?? 'yellow']
                const Icon = getIcon(result.tool.icon)
                return (
                  <li key={result.tool.id}>
                    <button
                      type="button"
                      data-index={index}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => go(result.tool.slug)}
                      className={clsx(
                        'flex w-full items-center gap-3 px-3 py-2.5 text-left',
                        index === activeIndex ? 'bg-accent-yellow' : 'hover:bg-paper',
                      )}
                    >
                      <span
                        className={clsx(
                          'flex h-8 w-8 shrink-0 items-center justify-center border-2 border-ink',
                          accent.bg,
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-display text-sm font-bold">
                          {result.tool.name}
                        </span>
                        <span className="block truncate text-xs text-ink-400">
                          {result.tool.description}
                        </span>
                      </span>
                      {category && (
                        <span className={clsx('chip hidden shrink-0 sm:inline-flex', accent.bg)}>
                          {category.name}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          {suggestions.length > 0 && (
            <div className="mt-2 border-t-2 border-ink p-2">
              <h2 className="mb-2 px-2 font-display text-xs font-bold uppercase tracking-wider text-ink-400">
                Did you mean one of these?
              </h2>
              <ul>
                {suggestions.map((tool, index) => {
                  const absoluteIndex = results.length + index
                  const category = CATEGORY_BY_ID[tool.categoryId]
                  const accent = ACCENT_CLASSES[category?.accent ?? 'yellow']
                  const Icon = getIcon(tool.icon)
                  return (
                    <li key={tool.id}>
                      <button
                        type="button"
                        data-index={absoluteIndex}
                        onMouseEnter={() => setActiveIndex(absoluteIndex)}
                        onClick={() => go(tool.slug)}
                        className={clsx(
                          'flex w-full items-center gap-3 px-3 py-2.5 text-left',
                          absoluteIndex === activeIndex ? 'bg-accent-yellow' : 'hover:bg-paper',
                        )}
                      >
                        <span
                          className={clsx(
                            'flex h-8 w-8 shrink-0 items-center justify-center border-2 border-ink',
                            accent.bg,
                          )}
                        >
                          <Icon className="h-4 w-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-display text-sm font-bold">
                            {tool.name}
                          </span>
                          <span className="block truncate text-xs text-ink-400">
                            {tool.description}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t-2 border-ink bg-paper px-4 py-2">
          <p className="hidden text-xs text-ink-400 sm:block">
            <kbd className="border border-ink-200 bg-card px-1.5 py-0.5 font-mono">↑</kbd>{' '}
            <kbd className="border border-ink-200 bg-card px-1.5 py-0.5 font-mono">↓</kbd> to
            navigate ·{' '}
            <kbd className="border border-ink-200 bg-card px-1.5 py-0.5 font-mono">Enter</kbd> to open ·{' '}
            <kbd className="border border-ink-200 bg-card px-1.5 py-0.5 font-mono">Esc</kbd> to close
          </p>
          <button
            type="button"
            onClick={() => {
              close()
              open('')
              window.setTimeout(() => inputRef.current?.focus(), 40)
            }}
            className="font-display text-xs font-bold uppercase tracking-wider underline underline-offset-2"
          >
            Browse all
          </button>
        </div>
      </div>
    </div>
  )
}
