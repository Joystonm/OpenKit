import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

interface SearchContextValue {
  isOpen: boolean
  query: string
  open: (query?: string) => void
  close: () => void
  toggle: () => void
}

const SearchContext = createContext<SearchContextValue | null>(null)

/**
 * Owns the global search dialog so that the nav bar, the homepage hero and
 * the keyboard shortcut all open the same component.
 */
export function SearchProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')

  const open = useCallback((initial = '') => {
    setQuery(initial)
    setIsOpen(true)
  }, [])

  const close = useCallback(() => setIsOpen(false), [])

  const toggle = useCallback(() => {
    setIsOpen((current) => !current)
  }, [])

  const value = useMemo<SearchContextValue>(
    () => ({ isOpen, query, open, close, toggle }),
    [isOpen, query, open, close, toggle],
  )

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>
}

export function useSearchDialog(): SearchContextValue {
  const context = useContext(SearchContext)
  if (!context) {
    throw new Error('useSearchDialog must be used inside <SearchProvider>')
  }
  return context
}
