import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DELIMITER_OPTIONS, inferTypes, toCsv, type ColumnType } from './csv-utils'
import {
  CsvError,
  CsvFileDrop,
  OptionSelect,
  ResetButton,
  TableSummary,
  useCsvFile,
} from './shared'

const PAGE_SIZES = ['25', '50', '100', '250']
const MAX_PREVIEW_ROWS = 5000

const TYPE_LABEL: Record<ColumnType, string> = {
  integer: 'int',
  decimal: 'num',
  boolean: 'bool',
  date: 'date',
  text: 'text',
}

/**
 * CSV Viewer — a paginated, searchable table with per-column type detection.
 */
export default function CsvViewerTool(_props: ToolComponentProps) {
  const { fileName, fileSize, table, error, loading, delimiter, reparse, loadFile, reset } =
    useCsvFile()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(50)

  const types = useMemo(() => inferTypes(table.headers, table.rows), [table])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return table.rows
    return table.rows.filter((row) =>
      row.some((cell) => (cell ?? '').toLowerCase().includes(needle)),
    )
  }, [table.rows, query])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages - 1)
  const visible = useMemo(
    () => filtered.slice(safePage * pageSize, safePage * pageSize + pageSize),
    [filtered, safePage, pageSize],
  )

  const truncated = filtered.length > MAX_PREVIEW_ROWS
  const csvText = useMemo(
    () => toCsv(table.headers, filtered, table.delimiter),
    [table.headers, filtered, table.delimiter],
  )

  const hasFile = table.headers.length > 0

  return (
    <ToolShell
      inputTitle="CSV file"
      outputTitle="Table"
      inputAccent="mint"
      outputAccent="blue"
      input={
        <>
          <CsvFileDrop onFile={(file) => void loadFile(file, delimiter)} loading={loading} />
          <div className="flex flex-wrap items-end gap-3">
            <OptionSelect
              id="viewer-delimiter"
              label="Delimiter"
              value={delimiter}
              onChange={(value) => reparse(value as typeof delimiter)}
              options={DELIMITER_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
              hint="Changing this re-parses the loaded file."
            />
            <ResetButton onClick={reset} />
          </div>
          {hasFile && <TableSummary table={table} />}
          {fileName && !hasFile && (
            <p className="hint">
              {fileName} · {(fileSize / 1024).toFixed(1)} KB
            </p>
          )}
          <CsvError error={error} />
        </>
      }
      output={
        hasFile ? (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[200px] flex-1">
                <label className="label" htmlFor="viewer-search">
                  Search all cells
                </label>
                <input
                  id="viewer-search"
                  className="input"
                  type="search"
                  value={query}
                  placeholder="Filter rows…"
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setPage(0)
                  }}
                />
              </div>
              <OptionSelect
                id="viewer-page-size"
                label="Rows per page"
                value={String(pageSize)}
                onChange={(value) => {
                  setPageSize(Number(value))
                  setPage(0)
                }}
                options={PAGE_SIZES.map((size) => ({ value: size, label: size }))}
              />
            </div>

            <p className="hint">
              {query
                ? `${filtered.length.toLocaleString()} of ${table.rows.length.toLocaleString()} rows match`
                : `${table.rows.length.toLocaleString()} rows`}
              {truncated && ' · large file: only the first page is rendered at a time'}
            </p>

            <div className="max-h-[520px] overflow-auto border-2 border-ink bg-card">
              <table className="w-full min-w-max border-collapse text-left font-mono text-[12px]">
                <thead className="sticky top-0 z-10 bg-accent-blue">
                  <tr>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 text-right font-display text-[11px] uppercase tracking-wide">
                      #
                    </th>
                    {table.headers.map((header, index) => (
                      <th
                        key={`${header}-${index}`}
                        className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide"
                        title={`Detected type: ${types[index]}`}
                      >
                        <span className="flex items-center gap-1.5">
                          {header}
                          <span className="border border-ink bg-card px-1 text-[9px] uppercase">
                            {TYPE_LABEL[types[index]]}
                          </span>
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row, rowIndex) => (
                    <tr key={rowIndex} className={rowIndex % 2 === 1 ? 'bg-paper' : 'bg-card'}>
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1 text-right text-ink-400">
                        {safePage * pageSize + rowIndex + 1}
                      </td>
                      {row.map((cell, cellIndex) => (
                        <td
                          key={cellIndex}
                          className="max-w-[280px] truncate border-b border-r border-ink-200 px-2 py-1"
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

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                disabled={safePage === 0}
              >
                Previous
              </Button>
              <span className="text-xs text-ink-600">
                Page {safePage + 1} of {totalPages}
              </span>
              <Button
                size="sm"
                onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}
                disabled={safePage >= totalPages - 1}
              >
                Next
              </Button>
              <CopyButton value={csvText} label="Copy CSV" size="sm" />
              <DownloadButton
                value={csvText}
                filename="filtered.csv"
                mime="text/csv;charset=utf-8"
                label="Download CSV"
                size="sm"
              />
            </div>
          </>
        ) : (
          <EmptyState
            title="No CSV loaded"
            description="Drop a CSV file on the left to inspect its rows, columns and detected types."
          />
        )
      }
    />
  )
}
