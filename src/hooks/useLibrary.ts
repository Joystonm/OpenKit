import { useCallback, useMemo } from 'react'
import { useLocalStorage, clearStoragePrefix } from './useLocalStorage'
import { TOOLS_BY_ID } from '@/tools/registry'
import type { ToolMeta } from '@/types/tool'

export const STORAGE_PREFIX = 'openkit.'

export const FAVORITES_KEY = `${STORAGE_PREFIX}favorites`
export const RECENT_KEY = `${STORAGE_PREFIX}recent`
export const RECENT_SEARCHES_KEY = `${STORAGE_PREFIX}recent-searches`
export const RECENT_FILES_KEY = `${STORAGE_PREFIX}recent-files`
export const RECENT_CATEGORIES_KEY = `${STORAGE_PREFIX}recent-categories`

const MAX_RECENT_TOOLS = 24
const MAX_RECENT_SEARCHES = 8
const MAX_RECENT_FILES = 10
const MAX_RECENT_CATEGORIES = 8

/** Favourites — a list of tool ids kept in localStorage. */
export function useFavorites() {
  const [ids, setIds] = useLocalStorage<string[]>(FAVORITES_KEY, [])

  const toggle = useCallback(
    (id: string) => {
      setIds((previous) =>
        previous.includes(id) ? previous.filter((x) => x !== id) : [id, ...previous],
      )
    },
    [setIds],
  )

  const add = useCallback(
    (id: string) => setIds((previous) => (previous.includes(id) ? previous : [id, ...previous])),
    [setIds],
  )

  const remove = useCallback(
    (id: string) => setIds((previous) => previous.filter((x) => x !== id)),
    [setIds],
  )

  const clear = useCallback(() => setIds([]), [setIds])

  const tools = useMemo(
    () => ids.map((id) => TOOLS_BY_ID[id]).filter((t): t is ToolMeta => Boolean(t)),
    [ids],
  )

  return {
    ids,
    tools,
    toggle,
    add,
    remove,
    clear,
    isFavorite: (id: string) => ids.includes(id),
    count: ids.length,
  }
}

/** Recently opened tools. */
export function useRecentTools() {
  const [ids, setIds] = useLocalStorage<string[]>(RECENT_KEY, [])

  const record = useCallback(
    (id: string) => {
      setIds((previous) => [id, ...previous.filter((x) => x !== id)].slice(0, MAX_RECENT_TOOLS))
    },
    [setIds],
  )

  const clear = useCallback(() => setIds([]), [setIds])

  const remove = useCallback(
    (id: string) => setIds((previous) => previous.filter((x) => x !== id)),
    [setIds],
  )

  const tools = useMemo(
    () => ids.map((id) => TOOLS_BY_ID[id]).filter((t): t is ToolMeta => Boolean(t)),
    [ids],
  )

  return { ids, tools, record, clear, remove, count: ids.length }
}

/** Recent search terms. */
export function useRecentSearches() {
  const [terms, setTerms] = useLocalStorage<string[]>(RECENT_SEARCHES_KEY, [])

  const record = useCallback(
    (term: string) => {
      const clean = term.trim()
      if (!clean) return
      setTerms((previous) =>
        [clean, ...previous.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(
          0,
          MAX_RECENT_SEARCHES,
        ),
      )
    },
    [setTerms],
  )

  const clear = useCallback(() => setTerms([]), [setTerms])

  return { terms, record, clear }
}

/** Recently used categories. */
export function useRecentCategories() {
  const [ids, setIds] = useLocalStorage<string[]>(RECENT_CATEGORIES_KEY, [])

  const record = useCallback(
    (id: string) => {
      setIds((previous) => [id, ...previous.filter((x) => x !== id)].slice(0, MAX_RECENT_CATEGORIES))
    },
    [setIds],
  )

  const clear = useCallback(() => setIds([]), [setIds])

  return { ids, record, clear }
}

export interface RecentFile {
  name: string
  size: number
  type: string
  at: number
}

/**
 * Recently opened files.
 *
 * Only the file's *name, size and type* are stored — never the file contents.
 */
export function useRecentFiles() {
  const [files, setFiles] = useLocalStorage<RecentFile[]>(RECENT_FILES_KEY, [])

  const record = useCallback(
    (file: File) => {
      setFiles((previous) => {
        const entry: RecentFile = {
          name: file.name,
          size: file.size,
          type: file.type,
          at: Date.now(),
        }
        return [entry, ...previous.filter((f) => f.name !== file.name)].slice(
          0,
          MAX_RECENT_FILES,
        )
      })
    },
    [setFiles],
  )

  const clear = useCallback(() => setFiles([]), [setFiles])

  const remove = useCallback(
    (name: string) => setFiles((previous) => previous.filter((f) => f.name !== name)),
    [setFiles],
  )

  return { files, record, clear, remove }
}

/** Remove every piece of OpenKit data from localStorage. */
export function useClearLocalData() {
  const favorites = useFavorites()
  const recent = useRecentTools()
  const searches = useRecentSearches()
  const categories = useRecentCategories()
  const files = useRecentFiles()

  const clearAll = useCallback(() => {
    favorites.clear()
    recent.clear()
    searches.clear()
    categories.clear()
    files.clear()
    clearStoragePrefix(STORAGE_PREFIX)
  }, [favorites, recent, searches, categories, files])

  return {
    clearAll,
    clearFavorites: favorites.clear,
    clearRecent: recent.clear,
    clearSearches: searches.clear,
    clearFiles: files.clear,
  }
}
