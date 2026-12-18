import { useId, useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button, IconButton } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, ProblemRow, escapeXml } from './shared'

/**
 * XML sitemap generator.
 *
 * Rows are validated individually: a malformed row is excluded from the XML
 * and reported with the reason, so the downloaded sitemap is always valid.
 */

const CHANGE_FREQS = ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly'] as const

interface Row {
  id: number
  url: string
  lastmod: string
  changefreq: string
  priority: string
}

interface RowError {
  id: number
  message: string
}

let nextId = 1
const makeId = () => nextId++

function initialRows(): Row[] {
  return [
    { id: makeId(), url: 'https://example.com/', lastmod: '2026-01-15', changefreq: 'weekly', priority: '1.0' },
    { id: makeId(), url: 'https://example.com/blog/running-shoes', lastmod: '', changefreq: 'monthly', priority: '0.8' },
    { id: makeId(), url: 'https://example.com/about', lastmod: '', changefreq: '', priority: '' },
  ]
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1 || d > 31) return false
  const date = new Date(Date.UTC(y, m - 1, d))
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  )
}

function validateRow(row: Row): string | null {
  const url = row.url.trim()
  if (!url) return 'URL is empty.'
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(url)) {
    return 'URL must include a protocol — add https:// at the start.'
  }
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Only http:// and https:// URLs can appear in a sitemap.'
    }
    if (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
      return 'URL does not contain a valid domain name.'
    }
  } catch {
    return 'URL could not be parsed.'
  }
  if (row.lastmod.trim() && !isIsoDate(row.lastmod.trim())) {
    return 'Last modified date must be a real date in YYYY-MM-DD format.'
  }
  if (row.changefreq.trim() && !CHANGE_FREQS.includes(row.changefreq.trim() as (typeof CHANGE_FREQS)[number])) {
    return `Change frequency must be one of: ${CHANGE_FREQS.join(', ')}.`
  }
  if (row.priority.trim()) {
    const priority = Number(row.priority.trim())
    if (!Number.isFinite(priority)) return 'Priority must be a number between 0.0 and 1.0.'
    if (priority < 0 || priority > 1) return 'Priority must be between 0.0 and 1.0.'
  }
  return null
}

export default function XmlSitemapTool(_props: ToolComponentProps) {
  const id = useId()
  const [rows, setRows] = useState<Row[]>(initialRows)

  const updateRow = (rowId: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r)))

  const removeRow = (rowId: number) => setRows((prev) => prev.filter((r) => r.id !== rowId))

  const addRow = () =>
    setRows((prev) => [
      ...prev,
      { id: makeId(), url: '', lastmod: '', changefreq: 'monthly', priority: '0.5' },
    ])

  const rowErrors = useMemo(() => {
    const errors: RowError[] = []
    for (const row of rows) {
      const message = validateRow(row)
      if (message) errors.push({ id: row.id, message })
    }
    return errors
  }, [rows])

  const validRows = useMemo(() => rows.filter((row) => validateRow(row) === null), [rows])

  const duplicateUrls = useMemo(() => {
    const seen = new Set<string>()
    const dupes = new Set<string>()
    for (const row of validRows) {
      const key = row.url.trim()
      if (seen.has(key)) dupes.add(key)
      else seen.add(key)
    }
    return [...dupes]
  }, [validRows])

  const xml = useMemo(() => {
    const lines: string[] = []
    lines.push('<?xml version="1.0" encoding="UTF-8"?>')
    lines.push('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    for (const row of validRows) {
      lines.push('  <url>')
      lines.push(`    <loc>${escapeXml(row.url.trim())}</loc>`)
      if (row.lastmod.trim()) {
        lines.push(`    <lastmod>${escapeXml(row.lastmod.trim())}</lastmod>`)
      }
      if (row.changefreq.trim()) {
        lines.push(`    <changefreq>${escapeXml(row.changefreq.trim())}</changefreq>`)
      }
      if (row.priority.trim()) {
        lines.push(`    <priority>${escapeXml(Number(row.priority.trim()).toFixed(1))}</priority>`)
      }
      lines.push('  </url>')
    }
    lines.push('</urlset>')
    return lines.join('\n')
  }, [validRows])

  return (
    <ToolShell
      inputTitle="URLs"
      outputTitle="sitemap.xml"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <p className="hint">
            Add one row per page. Rows with problems are excluded from the XML and listed in the
            output panel.
          </p>

          {rows.map((row) => {
            const problem = validateRow(row)
            return (
              <div
                key={row.id}
                className={`border-2 bg-paper p-3 ${problem ? 'border-[#a4262c]' : 'border-ink'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-600">
                    {problem ? 'Invalid URL' : 'Valid URL'}
                  </span>
                  <IconButton label="Remove this URL" variant="danger" onClick={() => removeRow(row.id)}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>

                <div className="mt-2">
                  <Field label="URL" htmlFor={`${id}-url-${row.id}`}>
                    <ToolInput
                      id={`${id}-url-${row.id}`}
                      value={row.url}
                      onChange={(v) => updateRow(row.id, { url: v })}
                      placeholder="https://example.com/page"
                    />
                  </Field>
                </div>

                <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field label="Last modified" htmlFor={`${id}-lastmod-${row.id}`} hint="YYYY-MM-DD">
                    <ToolInput
                      id={`${id}-lastmod-${row.id}`}
                      value={row.lastmod}
                      onChange={(v) => updateRow(row.id, { lastmod: v })}
                      placeholder="2026-01-15"
                    />
                  </Field>
                  <Field label="Change frequency" htmlFor={`${id}-freq-${row.id}`}>
                    <select
                      id={`${id}-freq-${row.id}`}
                      className="select"
                      value={row.changefreq}
                      onChange={(e) => updateRow(row.id, { changefreq: e.target.value })}
                    >
                      <option value="">— none —</option>
                      {CHANGE_FREQS.map((freq) => (
                        <option key={freq} value={freq}>
                          {freq}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Priority" htmlFor={`${id}-priority-${row.id}`} hint="0.0 – 1.0">
                    <ToolInput
                      id={`${id}-priority-${row.id}`}
                      value={row.priority}
                      onChange={(v) => updateRow(row.id, { priority: v })}
                      placeholder="0.5"
                    />
                  </Field>
                </div>

                {problem && (
                  <p className="mt-2 border-2 border-ink bg-accent-coral/30 px-3 py-2 text-sm">
                    <span className="font-display text-[11px] font-bold uppercase tracking-wide">
                      ERROR —{' '}
                    </span>
                    {problem}
                  </p>
                )}
              </div>
            )
          })}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={addRow}>
              Add URL
            </Button>
            <Button
              variant="secondary"
              onClick={() => setRows(initialRows())}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Rows" value={rows.length} tone="yellow" />
            <StatBox label="In sitemap" value={validRows.length} tone="mint" />
            <StatBox label="Errors" value={rowErrors.length} tone="coral" />
            <StatBox label="Duplicates" value={duplicateUrls.length} tone="blue" />
          </StatRow>

          {rowErrors.length > 0 && (
            <div className="border-2 border-ink bg-paper p-3">
              <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                Excluded rows
              </h3>
              <ul className="mt-2 flex flex-col gap-1.5">
                {rowErrors.map((error) => {
                  const row = rows.find((r) => r.id === error.id)
                  return (
                    <ProblemRow key={error.id} tone="error">
                      <span className="font-mono break-all">{row?.url.trim() || '(empty)'}</span> — {error.message}
                    </ProblemRow>
                  )
                })}
              </ul>
            </div>
          )}

          {duplicateUrls.length > 0 && (
            <div className="border-2 border-ink bg-paper p-3">
              <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                Duplicate URLs
              </h3>
              <ul className="mt-2 flex flex-col gap-1.5">
                {duplicateUrls.map((url) => (
                  <ProblemRow key={url} tone="warn">
                    <span className="font-mono break-all">{url}</span> appears more than once.
                  </ProblemRow>
                ))}
              </ul>
            </div>
          )}

          {rows.length > 0 && validRows.length === 0 && (
            <ErrorState
              title="No valid URLs"
              message="Every row has an error, so there is nothing to put in the sitemap. Fix the rows listed above."
            />
          )}

          <ToolOutput
            value={xml}
            downloadName="sitemap.xml"
            mime="application/xml;charset=utf-8"
            copyLabel="Copy XML"
            emptyMessage="Add at least one valid URL to build the sitemap."
          />
        </>
      }
    />
  )
}
