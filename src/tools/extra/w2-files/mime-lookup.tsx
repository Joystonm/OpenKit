import { useMemo, useState } from 'react'
import { FileType, Search } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { MIME_CATEGORIES, MIME_TABLE, lookupMime, searchMime } from './mime-table'
import { DataTable, Field, Mono, Pill } from './w2-files-ui'

/**
 * MIME Type Lookup — searches an offline table of file extensions.
 *
 * The table ships with the app; no request is made and no file is read.
 */
export default function MimeLookupTool({ tool }: ToolComponentProps) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')

  const results = useMemo(
    () => searchMime(query, category || undefined),
    [query, category],
  )

  const direct = useMemo(() => {
    const text = query.trim()
    if (!text) return null
    return lookupMime(text)
  }, [query])

  const asJson = useMemo(
    () => JSON.stringify(results, null, 2),
    [results],
  )

  const asCsv = useMemo(() => {
    const rows = [['extension', 'mime', 'description', 'category']]
    for (const entry of results) {
      rows.push([entry.ext, entry.mime, entry.description, entry.category])
    }
    return rows
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\n')
  }, [results])

  return (
    <ToolShell
      inputTitle="Search"
      outputTitle="MIME types"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <Field
            label="Extension or keyword"
            htmlFor="mime-query"
            hint="Search by extension (.png), MIME type (image/png) or description (archive)."
          >
            <input
              id="mime-query"
              className="input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="png"
            />
          </Field>

          <Field label="Category" htmlFor="mime-category">
            <select
              id="mime-category"
              className="select"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All categories</option>
              {MIME_CATEGORIES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </Field>

          {direct && (
            <div className="border-2 border-ink bg-accent-yellow px-3 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <FileType className="h-4 w-4" aria-hidden />
                <span className="font-display font-bold">.{direct.ext}</span>
                <Mono>{direct.mime}</Mono>
              </div>
              <p className="mt-1 text-sm">{direct.description}</p>
              <div className="mt-2">
                <CopyButton value={direct.mime} label="Copy MIME type" size="sm" />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery('')
                setCategory('')
              }}
            >
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox label="Matches" value={results.length} tone="yellow" />
            <StatBox label="In table" value={MIME_TABLE.length} tone="neutral" />
            <StatBox
              label="Categories"
              value={category || MIME_CATEGORIES.length}
              tone="blue"
              hint={category ? undefined : 'all'}
            />
          </StatRow>

          <div className="flex flex-wrap items-center gap-2">
            <DownloadButton value={asJson} filename="mime-types.json" mime="application/json" size="sm" />
            <DownloadButton value={asCsv} filename="mime-types.csv" mime="text/csv" size="sm" />
          </div>

          {results.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              <Search className="mr-2 h-4 w-4" aria-hidden />
              No extension matches “{query}”. The table covers {MIME_TABLE.length} common formats.
            </div>
          ) : (
            <DataTable
              head={['Ext', 'MIME type', 'Description']}
              label="MIME type results"
              className="max-h-[480px] overflow-auto"
            >
              {results.map((entry) => (
                <tr key={entry.ext} className="border-b border-ink-200 align-top">
                  <td className="whitespace-nowrap px-2 py-1.5">
                    <Mono className="font-bold">.{entry.ext}</Mono>
                  </td>
                  <td className="px-2 py-1.5">
                    <Mono className="break-all">{entry.mime}</Mono>
                  </td>
                  <td className="px-2 py-1.5">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="min-w-0 break-words text-ink-600">{entry.description}</span>
                      <Pill tone="neutral">{entry.category}</Pill>
                    </span>
                  </td>
                </tr>
              ))}
            </DataTable>
          )}

          <p className="text-xs text-ink-400">
            {tool.name} reads a table bundled with the app. Nothing is requested from the
            network.
          </p>
        </div>
      }
    />
  )
}
