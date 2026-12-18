import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { HTTP_STATUS_CODES, findHttpStatus, searchHttpStatuses } from './http-status'

const CATEGORY_ORDER = [
  'Informational',
  'Success',
  'Redirect',
  'Client error',
  'Server error',
] as const

const CATEGORY_TONE: Record<string, string> = {
  Informational: 'chip-blue',
  Success: 'chip-mint',
  Redirect: 'chip-yellow',
  'Client error': 'chip-coral',
  'Server error': 'chip-ink',
}

/**
 * HTTP Status Lookup — a searchable, offline table of HTTP status codes.
 */
export default function HttpStatusLookupTool(_props: ToolComponentProps) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [selected, setSelected] = useState<number | null>(null)

  const results = useMemo(() => {
    const matched = searchHttpStatuses(query)
    return category === 'all'
      ? matched
      : matched.filter((entry) => entry.category === category)
  }, [query, category])

  const grouped = useMemo(() => {
    const map = new Map<string, typeof results>()
    for (const entry of results) {
      const list = map.get(entry.category) ?? []
      list.push(entry)
      map.set(entry.category, list)
    }
    return CATEGORY_ORDER.filter((name) => map.has(name)).map((name) => ({
      name,
      entries: map.get(name) ?? [],
    }))
  }, [results])

  const detail = selected === null ? null : findHttpStatus(selected)

  const counts = useMemo(() => {
    const totals = new Map<string, number>()
    for (const entry of HTTP_STATUS_CODES) {
      totals.set(entry.category, (totals.get(entry.category) ?? 0) + 1)
    }
    return totals
  }, [])

  return (
    <ToolShell
      inputTitle="Search"
      outputTitle="Status codes"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex min-w-0 flex-col gap-3">
          <ToolInput
            id="dev-status-query"
            label="Search codes, names or meanings"
            value={query}
            onChange={setQuery}
            placeholder="404, not found, redirect…"
            hint="Matches the code, name, category, when to use it and the common cause."
          />
          <div>
            <label className="label" htmlFor="dev-status-category">
              Category
            </label>
            <select
              id="dev-status-category"
              className="select"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="all">All categories</option>
              {CATEGORY_ORDER.map((name) => (
                <option key={name} value={name}>
                  {name} ({counts.get(name) ?? 0})
                </option>
              ))}
            </select>
          </div>
          <p className="hint">
            {results.length} of {HTTP_STATUS_CODES.length} codes shown. The table is bundled with
            the app — no requests are made.
          </p>
        </div>
      }
      output={
        <div className="flex min-w-0 flex-col gap-3" aria-live="polite">
          {results.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Nothing matches “{query}”.
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.name} className="min-w-0">
                <h3 className="mb-2 flex flex-wrap items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  {group.name}
                  <span className={`chip ${CATEGORY_TONE[group.name] ?? 'chip-ink'}`}>
                    {group.entries.length}
                  </span>
                </h3>
                <ul className="flex flex-col gap-2">
                  {group.entries.map((entry) => (
                    <li key={entry.code}>
                      <button
                        type="button"
                        onClick={() => setSelected(entry.code)}
                        aria-pressed={selected === entry.code}
                        className={`w-full border-2 border-ink px-3 py-2 text-left ${
                          selected === entry.code ? 'bg-accent-yellow' : 'bg-card'
                        }`}
                      >
                        <span className="flex flex-wrap items-baseline gap-2">
                          <span className="font-mono text-sm font-bold">{entry.code}</span>
                          <span className="font-display text-sm font-bold">{entry.name}</span>
                        </span>
                        <span className="mt-1 block text-xs text-ink-600">{entry.usage}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}

          {detail && (
            <div className="border-2 border-ink bg-accent-blue px-3 py-2">
              <p className="font-display text-sm font-bold">
                {detail.code} {detail.name}
              </p>
              <p className="mt-1 text-sm">
                <span className="font-bold">When to use it: </span>
                {detail.usage}
              </p>
              <p className="mt-1 text-sm">
                <span className="font-bold">Common cause: </span>
                {detail.cause}
              </p>
              <div className="mt-2">
                <CopyButton
                  value={`${detail.code} ${detail.name} — ${detail.usage} (${detail.cause})`}
                  label="Copy entry"
                  size="sm"
                />
              </div>
            </div>
          )}
        </div>
      }
    />
  )
}
