import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * A tiny `useState` that mirrors into `localStorage` under a namespaced key.
 *
 * Every productivity tool stores its data locally — nothing is uploaded, and
 * clearing site data removes it for good.
 */
export function useStoredState<T>(
  key: string,
  initial: T,
): [T, (value: T | ((prev: T) => T)) => void, () => void] {
  const [value, setValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initial
    try {
      const raw = window.localStorage.getItem(key)
      if (raw === null) return initial
      return JSON.parse(raw) as T
    } catch {
      return initial
    }
  })

  const keyRef = useRef(key)
  keyRef.current = key

  const set = useCallback((next: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
      try {
        window.localStorage.setItem(keyRef.current, JSON.stringify(resolved))
      } catch {
        // Storage can be unavailable (private mode, quota). The tool still
        // works in memory, so we do not surface an error.
      }
      return resolved
    })
  }, [])

  const reset = useCallback(() => {
    try {
      window.localStorage.removeItem(keyRef.current)
    } catch {
      // Ignore — see above.
    }
    setValue(initial)
    // `initial` is intentionally captured once: a reset always restores the
    // tool's declared starting state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return [value, set, reset]
}

/** Read a stored value without subscribing to changes. */
export function readStored<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** Write a value to `localStorage`, ignoring quota / privacy-mode failures. */
export function writeStored<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore.
  }
}

/**
 * Persist a value to `localStorage` whenever it changes.
 * Used by the timer tools, which keep a running target time.
 */
export function useStoredEffect<T>(key: string, value: T): void {
  useEffect(() => {
    writeStored(key, value)
  }, [key, value])
}
