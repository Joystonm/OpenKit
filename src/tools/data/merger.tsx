import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import { FileDrop } from '@/components/tools/FileDrop'
import type { ToolComponentProps } from '@/types/tool'
import { readFileAsText } from '@/utils/download'
import { parseCsv, toCsv, type ParsedCsv } from './csv-utils'
import { ResetButton, Toggle } from './shared'

interface LoadedFile {
  name: string
  size: number
  table: ParsedCsv
}

/**
 * CSV Merger — concatenates several CSV files into one, aligning the headers
 * to the union of every column.
 */
export default function CsvMergerTool(_props: ToolComponentProps) {
  const [files, setFiles] = useState<LoadedFile[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [keepSource, setKeepSource] = useState(false)
  const [sourceColumn, setSourceColumn] = useState('source_file')

  async function handleFiles(incoming: File[]) {
    setLoading(true)
    setError(null)
    try {
      const loaded: LoadedFile[] = []
      for (const file of incoming) {
        const text = await readFileAsText(file)
        const table = parseCsv(text)
        if (table.headers.length === 0) {
          throw new Error(`"${file.name}" does not contain any CSV rows.`)
        }
        loaded.push({ name: file.name, size: file.size, table })
      }
      setFiles((current) => [...current, ...loaded])
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not read those files.')
    } finally {
      setLoading(false)
    }
  }

  const merged = useMemo(() => {
    if (files.length === 0) return { headers: [] as string[], rows: [] as string[][] }

    const headers: string[] = []
    const seen = new Set<string>()
    for (const file of files) {
      for (const header of file.table.headers) {
        if (!seen.has(header)) {
          seen.add(header)
          headers.push(header)
        }
      }
    }

    const sourceHeader = sourceColumn.trim() || 'source_file'
    const finalHeaders = keepSource ? [...headers, sourceHeader] : headers

    const rows: string[][] = []
    for (const file of files) {
      const index = file.table.headers
      for (const row of file.table.rows) {
        const aligned = finalHeaders.map((header) => {
          if (keepSource && header === sourceHeader) return file.name
          const columnIndex = index.indexOf(header)
          return columnIndex === -1 ? '' : row[columnIndex] ?? ''
        })
        rows.push(aligned)
      }
    }
    return { headers: finalHeaders, rows }
  }, [files, keepSource, sourceColumn])

  const csv = useMemo(() => toCsv(merged.headers, merged.rows), [merged])

  const duplicateHeaders = useMemo(() => {
    const mergedNames = new Set<string>()
    const duplicates: string[] = []
    for (const file of files) {
      for (const header of file.table.headers) {
        if (mergedNames.has(header)) duplicates.push(header)
        else mergedNames.add(header)
      }
    }
    return [...new Set(duplicates)]
  }, [files])

  return (
    <ToolShell
      inputTitle="CSV files"
      outputTitle="Merged CSV"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            multiple
            accept=".csv,.tsv,.txt,text/csv"
            disabled={loading}
            label={loading ? 'Reading files…' : 'Drop CSV files here'}
            hint="or click to browse — select two or more files"
            onFiles={(incoming) => void handleFiles(incoming)}
          />

          {files.length > 0 && (
            <ul className="flex flex-col gap-1 text-xs text-ink-700">
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`} className="flex items-center gap-2">
                  <span className="border border-ink bg-accent-mint px-1.5 font-mono text-[11px]">
                    {file.table.rows.length} rows
                  </span>
                  <span className="break-all">{file.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    className="border border-ink bg-card px-1 text-[10px] hover:bg-accent-coral"
                    onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-2 border-2 border-ink bg-card p-3">
            <Toggle
              id="merger-keep-source"
              label="Keep the source filename as a column"
              checked={keepSource}
              onChange={setKeepSource}
            />
            {keepSource && (
              <div className="min-w-0">
                <label className="label" htmlFor="merger-source-column">
                  Source column name
                </label>
                <input
                  id="merger-source-column"
                  className="input"
                  value={sourceColumn}
                  onChange={(event) => setSourceColumn(event.target.value)}
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ResetButton onClick={() => { setFiles([]); setError(null) }} />
            {files.length > 1 && (
              <Button variant="danger" onClick={() => setFiles([])}>
                Remove all
              </Button>
            )}
          </div>

          {error && <ErrorState title="Could not merge" message={error} />}
        </>
      }
      output={
        merged.headers.length > 0 ? (
          <>
            <div className="flex flex-wrap gap-2">
              <span className="chip chip-mint">{files.length} file{files.length === 1 ? '' : 's'}</span>
              <span className="chip chip-yellow">{merged.rows.length.toLocaleString()} rows</span>
              <span className="chip chip-blue">{merged.headers.length} columns</span>
            </div>

            {duplicateHeaders.length > 0 && (
              <p className="hint">
                Repeated header names found in more than one file: {duplicateHeaders.join(', ')}.
                Their values are combined into one column.
              </p>
            )}

            <div className="max-h-[480px] overflow-auto border-2 border-ink bg-card">
              <table className="w-full min-w-max border-collapse text-left font-mono text-[12px]">
                <thead className="sticky top-0 bg-accent-mint">
                  <tr>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      #
                    </th>
                    {merged.headers.map((header, index) => (
                      <th
                        key={index}
                        className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {merged.rows.slice(0, 200).map((row, rowIndex) => (
                    <tr key={rowIndex} className={rowIndex % 2 === 1 ? 'bg-paper' : 'bg-card'}>
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1 text-right text-ink-400">
                        {rowIndex + 1}
                      </td>
                      {row.map((cell, cellIndex) => (
                        <td
                          key={cellIndex}
                          className="max-w-[260px] truncate border-b border-r border-ink-200 px-2 py-1"
                          title={cell}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {merged.rows.length > 200 && (
              <p className="hint">Showing the first 200 rows of {merged.rows.length.toLocaleString()}.</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={csv} label="Copy CSV" size="sm" />
              <DownloadButton
                value={csv}
                filename="merged.csv"
                mime="text/csv;charset=utf-8"
                label="Download CSV"
                size="sm"
              />
            </div>
          </>
        ) : (
          <EmptyState
            title="No files merged yet"
            description="Add two or more CSV files and they will be concatenated with their headers aligned to the union of all columns."
          />
        )
      }
    />
  )
}
