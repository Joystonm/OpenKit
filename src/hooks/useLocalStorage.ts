import { useCallback, useEffect, useState } from 'react'

/**
 * A `useState` that persists to `localStorage`.
 *
 * Values never leave the browser — this is the whole storage layer for
 * favourites, recents and preferences.
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T,
): [T, (value: T | ((previous: T) => T)) => void] {
  const [stored, setStored] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue
    try {
      const raw = window.localStorage.getItem(key)
      if (raw === null) return initialValue
      return JSON.parse(raw) as T
    } catch {
      return initialValue
    }
  })

  const setValue = useCallback(
    (value: T | ((previous: T) => T)) => {
      setStored((previous) => {
        const next =
          typeof value === 'function' ? (value as (previous: T) => T)(previous) : value
        try {
          window.localStorage.setItem(key, JSON.stringify(next))
        } catch {
          // Storage can be full or blocked (private mode) — fail quietly.
        }
        return next
      })
    },
    [key],
  )

  // Keep multiple tabs in sync.
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key !== key) return
      try {
        setStored(event.newValue === null ? initialValue : (JSON.parse(event.newValue) as T))
      } catch {
        setStored(initialValue)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return [stored, setValue]
}

/** Remove a key from localStorage. */
export function clearStorageKey(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

/** Remove every key that starts with the given prefix. */
export function clearStoragePrefix(prefix: string): void {
  try {
    const keys: string[] = []
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i)
      if (key && key.startsWith(prefix)) keys.push(key)
    }
    keys.forEach((key) => window.localStorage.removeItem(key))
  } catch {
    // ignore
  }
}
