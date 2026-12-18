/**
 * Pure JSON helpers shared by the wave-two data tools.
 *
 * Every function here is a plain transformation with no DOM or network
 * access, which makes them straightforward to unit test.
 */

/** The kinds of value JSON can hold. */
export type JsonTypeName = 'string' | 'number' | 'boolean' | 'null' | 'array' | 'object'

/** True for a plain JSON object (not an array, not null). */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The result of trying to parse a JSON document. */
export interface JsonParseResult {
  value: unknown
  error: string | null
}

/** Parse JSON text, returning a friendly message instead of throwing. */
export function parseJsonText(text: string): JsonParseResult {
  const trimmed = text.trim()
  if (trimmed === '') return { value: null, error: 'Paste a JSON document first.' }
  try {
    return { value: JSON.parse(trimmed) as unknown, error: null }
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : 'Unknown parser error.'
    return { value: null, error: `That is not valid JSON — ${message}` }
  }
}

/** Coerce a value to a finite number, or null when it is not numeric. */
export function toNumberOrNull(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '') return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/** The JSON type name of a value. */
export function jsonTypeName(value: unknown): JsonTypeName {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  if (isPlainObject(value)) return 'object'
  if (typeof value === 'number') return 'number'
  if (typeof value === 'boolean') return 'boolean'
  return 'string'
}

/* -------------------------------------------------------------------------- */
/* Reading a key out of a record                                              */
/* -------------------------------------------------------------------------- */

/**
 * Read a value out of a record.
 *
 * Dots separate path segments and numeric segments index into arrays, so
 * `address.city` and `items.0.name` both work.
 */
export function readKey(value: unknown, path: string): unknown {
  if (path === '') return value
  let current: unknown = value
  for (const part of path.split('.')) {
    if (Array.isArray(current)) {
      const index = Number(part)
      if (!Number.isInteger(index)) return undefined
      current = current[index]
    } else if (isPlainObject(current)) {
      current = current[part]
    } else {
      return undefined
    }
  }
  return current
}

/** Every top-level key found across a list of records, in first-seen order. */
export function collectKeys(items: unknown[]): string[] {
  const keys: string[] = []
  const seen = new Set<string>()
  for (const item of items) {
    if (!isPlainObject(item)) continue
    for (const key of Object.keys(item)) {
      if (seen.has(key)) continue
      seen.add(key)
      keys.push(key)
    }
  }
  return keys
}

/* -------------------------------------------------------------------------- */
/* Sorting an array of objects                                                 */
/* -------------------------------------------------------------------------- */

/** Which way the list is sorted. */
export type SortDirection = 'asc' | 'desc'

/** How two values are compared. */
export type SortMode = 'text' | 'number'

export interface SortOptions {
  /** The key (or dotted path) to sort by. */
  key: string
  direction: SortDirection
  mode: SortMode
  /** When true, null and undefined always end up at the bottom. */
  nullsLast: boolean
}

/** Compare two values as text, with embedded numbers ordered naturally. */
function compareText(a: unknown, b: unknown): number {
  return String(a).localeCompare(String(b), undefined, { numeric: true })
}

/**
 * Sort a list of records by one key.
 *
 * The sort is stable, so records with equal keys keep their original order.
 */
export function sortJsonArray(items: unknown[], options: SortOptions): unknown[] {
  const { key, direction, mode, nullsLast } = options
  const sign = direction === 'desc' ? -1 : 1

  return [...items].sort((a, b) => {
    const rawA = readKey(a, key)
    const rawB = readKey(b, key)
    const missingA = rawA === null || rawA === undefined
    const missingB = rawB === null || rawB === undefined

    if (missingA || missingB) {
      if (missingA && missingB) return 0
      if (nullsLast) return missingA ? 1 : -1
      // Missing values behave like the smallest possible value.
      return missingA ? -sign : sign
    }

    if (mode === 'number') {
      const numberA = toNumberOrNull(rawA)
      const numberB = toNumberOrNull(rawB)
      if (numberA === null || numberB === null) return sign * compareText(rawA, rawB)
      if (numberA === numberB) return 0
      return sign * (numberA < numberB ? -1 : 1)
    }

    const result = compareText(rawA, rawB)
    return result === 0 ? 0 : sign * result
  })
}

/* -------------------------------------------------------------------------- */
/* Renaming keys                                                               */
/* -------------------------------------------------------------------------- */

/** One row of the find-and-replace mapping table. */
export interface RenameRule {
  from: string
  to: string
}

export interface RenameOutcome {
  value: unknown
  /** How many keys were actually renamed. */
  changed: number
}

/**
 * Rename keys throughout a JSON document.
 *
 * Every object at every depth is visited. The first matching rule wins, so
 * the order of the mapping table matters.
 */
export function renameJsonKeys(
  root: unknown,
  rules: RenameRule[],
  caseSensitive = true,
): RenameOutcome {
  const lookup = new Map<string, string>()
  for (const rule of rules) {
    const from = rule.from.trim()
    if (from === '') continue
    if (!lookup.has(from)) lookup.set(from, rule.to)
  }

  const match = (key: string): string | undefined => {
    if (lookup.has(key)) return lookup.get(key)
    if (caseSensitive) return undefined
    const lower = key.toLowerCase()
    for (const [from, to] of lookup) {
      if (from.toLowerCase() === lower) return to
    }
    return undefined
  }

  let changed = 0

  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk)
    if (!isPlainObject(node)) return node
    const out: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(node)) {
      const replacement = match(key)
      if (replacement !== undefined) changed += 1
      out[replacement ?? key] = walk(value)
    }
    return out
  }

  return { value: walk(root), changed }
}

/* -------------------------------------------------------------------------- */
/* Querying with a path                                                        */
/* -------------------------------------------------------------------------- */

/** One step of a JSON path. */
export type PathSegment =
  | { kind: 'key'; value: string }
  | { kind: 'index'; value: number }
  | { kind: 'wildcard' }

/** A single hit produced by a path query. */
export interface PathMatch {
  /** The concrete path of the hit, e.g. `$.items[2].name`. */
  path: string
  value: unknown
}

/** Turn a path string into segments, or explain why it cannot be read. */
export function parseJsonPath(path: string): { segments: PathSegment[]; error: string | null } {
  const trimmed = path.trim()
  if (trimmed === '') return { segments: [], error: 'Enter a path such as $.a.b[0].c' }
  if (!trimmed.startsWith('$')) {
    return { segments: [], error: 'A path has to start with $ — try $.a.b[0].c' }
  }

  const segments: PathSegment[] = []
  let index = 1

  while (index < trimmed.length) {
    const char = trimmed[index]

    if (char === '.') {
      index += 1
      if (trimmed[index] === '*') {
        segments.push({ kind: 'wildcard' })
        index += 1
        continue
      }
      let name = ''
      while (index < trimmed.length && trimmed[index] !== '.' && trimmed[index] !== '[') {
        name += trimmed[index]
        index += 1
      }
      if (name === '') return { segments: [], error: 'Expected a key after "." in the path' }
      segments.push({ kind: 'key', value: name })
      continue
    }

    if (char === '[') {
      const close = trimmed.indexOf(']', index)
      if (close === -1) return { segments: [], error: 'Missing "]" in the path' }
      const inner = trimmed.slice(index + 1, close).trim()
      index = close + 1
      if (inner === '*') {
        segments.push({ kind: 'wildcard' })
      } else if (
        (inner.startsWith("'") && inner.endsWith("'") && inner.length >= 2) ||
        (inner.startsWith('"') && inner.endsWith('"') && inner.length >= 2)
      ) {
        segments.push({ kind: 'key', value: inner.slice(1, -1) })
      } else if (/^-?\d+$/.test(inner)) {
        segments.push({ kind: 'index', value: Number(inner) })
      } else {
        return { segments: [], error: `"${inner}" is not a valid path step` }
      }
      continue
    }

    return { segments: [], error: `Unexpected character "${char}" at position ${index}` }
  }

  return { segments, error: null }
}

/**
 * Query a JSON document with a path.
 *
 * Wildcards (`[*]` or `.*`) produce one hit per match, so a single query can
 * return many values.
 */
export function queryJsonPath(root: unknown, path: string): PathMatch[] {
  const { segments, error } = parseJsonPath(path)
  if (error) return []

  const results: PathMatch[] = []

  const walk = (node: unknown, remaining: PathSegment[], currentPath: string): void => {
    if (remaining.length === 0) {
      results.push({ path: currentPath, value: node })
      return
    }
    const [head, ...tail] = remaining

    if (head.kind === 'key') {
      if (isPlainObject(node) && head.value in node) {
        walk(node[head.value], tail, `${currentPath}.${head.value}`)
      }
      return
    }

    if (head.kind === 'index') {
      if (Array.isArray(node) && head.value >= 0 && head.value < node.length) {
        walk(node[head.value], tail, `${currentPath}[${head.value}]`)
      }
      return
    }

    if (Array.isArray(node)) {
      node.forEach((child, childIndex) => walk(child, tail, `${currentPath}[${childIndex}]`))
      return
    }
    if (isPlainObject(node)) {
      for (const [key, child] of Object.entries(node)) {
        walk(child, tail, `${currentPath}.${key}`)
      }
    }
  }

  walk(root, segments, '$')
  return results
}

/* -------------------------------------------------------------------------- */
/* Flattening and rebuilding                                                   */
/* -------------------------------------------------------------------------- */

/** How arrays are treated while flattening. */
export type ArrayMode = 'index' | 'json'

/** One flattened leaf. */
export interface FlatEntry {
  /** The dotted path of the leaf, e.g. `address.city`. */
  path: string
  value: unknown
}

/**
 * Flatten a nested JSON document into dotted key paths.
 *
 * In `index` mode arrays expand to `items.0.name`; in `json` mode the whole
 * array is kept as a single leaf.
 */
export function flattenJson(value: unknown, arrayMode: ArrayMode = 'index'): FlatEntry[] {
  const entries: FlatEntry[] = []

  const walk = (node: unknown, path: string): void => {
    if (Array.isArray(node)) {
      if (arrayMode === 'json' || node.length === 0) {
        if (path !== '') entries.push({ path, value: node })
        return
      }
      node.forEach((child, index) => walk(child, path === '' ? String(index) : `${path}.${index}`))
      return
    }
    if (isPlainObject(node)) {
      const keys = Object.keys(node)
      if (keys.length === 0) {
        if (path !== '') entries.push({ path, value: {} })
        return
      }
      for (const key of keys) {
        walk(node[key], path === '' ? key : `${path}.${key}`)
      }
      return
    }
    if (path !== '') entries.push({ path, value: node })
  }

  walk(value, '')
  return entries
}

/** Read the flat text format back into entries. */
export function parseFlatEntries(text: string): FlatEntry[] {
  const trimmed = text.trim()
  if (trimmed === '') return []

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      if (Array.isArray(parsed)) {
        const entries: FlatEntry[] = []
        for (const item of parsed) {
          if (isPlainObject(item) && typeof item.path === 'string') {
            entries.push({ path: item.path, value: 'value' in item ? item.value : null })
          }
        }
        if (entries.length > 0) return entries
      }
    } catch {
      // Not JSON — fall through to the line-based format.
    }
  }

  const entries: FlatEntry[] = []
  for (const line of text.split(/\r?\n/)) {
    const clean = line.trim()
    if (clean === '') continue
    const tab = clean.indexOf('\t')
    if (tab === -1) continue
    const path = clean.slice(0, tab)
    const raw = clean.slice(tab + 1)
    if (path === '') continue
    let value: unknown = raw
    try {
      value = JSON.parse(raw) as unknown
    } catch {
      value = raw
    }
    entries.push({ path, value })
  }
  return entries
}

/** Serialise entries into the tab-separated flat text format. */
export function formatFlatEntries(entries: FlatEntry[]): string {
  return entries
    .map((entry) => `${entry.path}\t${JSON.stringify(entry.value ?? null)}`)
    .join('\n')
}

/** Turn objects whose keys are `0`, `1`, `2` … back into arrays. */
function convertNumericObjects(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(convertNumericObjects)
  if (!isPlainObject(value)) return value
  const keys = Object.keys(value)
  if (keys.length > 0 && keys.every((key) => /^\d+$/.test(key))) {
    return keys
      .slice()
      .sort((a, b) => Number(a) - Number(b))
      .map((key) => convertNumericObjects(value[key]))
  }
  const out: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value)) out[key] = convertNumericObjects(child)
  return out
}

/**
 * Rebuild a nested document from dotted paths.
 *
 * Objects whose keys are the numbers `0`, `1`, `2` … become arrays again.
 */
export function unflattenJson(entries: FlatEntry[]): unknown {
  const root: Record<string, unknown> = {}
  for (const entry of entries) {
    const parts = entry.path.split('.').filter((part) => part !== '')
    if (parts.length === 0) continue
    let node = root
    for (let index = 0; index < parts.length - 1; index += 1) {
      const part = parts[index]
      if (!isPlainObject(node[part])) node[part] = {}
      node = node[part] as Record<string, unknown>
    }
    node[parts[parts.length - 1]] = entry.value
  }
  return convertNumericObjects(root)
}
