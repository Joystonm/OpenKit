import { useEffect, useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { toCsv } from './csv-utils'
import {
  CsvError,
  CsvFileDrop,
  OptionSelect,
  ResetButton,
  useCsvFile,
} from './shared'

const PAGE_SIZE = 20

interface CellRef {
  row: number
  column: number
}

/**
 * CSV Editor — an editable spreadsheet grid that can be downloaded again.
 */
export default function CsvEditorTool(_props: ToolComponentProps) {
  const { fileName, table, error, loading, delimiter, reparse, loadFile, reset } = useCsvFile()
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<string[][]>([])
  const [editing, setEditing] = useState<CellRef | null>(null)
  const [page, setPage] = useState(0)

  // Seed the editable grid whenever a new file is parsed.
  useEffect(() => {
    if (table.headers.length === 0) return
    setHeaders(table.headers)
    setRows(table.rows)
    setPage(0)
    setEditing(null)
  }, [table])

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages - 1)
  const visible = useMemo(
    () => rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE),
    [rows, safePage],
  )

  const csv = useMemo(() => toCsv(headers, rows, delimiter === 'auto' ? table.delimiter : delimiter), [
    headers,
    rows,
    delimiter,
    table.delimiter,
  ])

  function setCell(row: number, column: number, value: string) {
    setRows((current) =>
      current.map((line, index) =>
        index === row ? line.map((cell, cellIndex) => (cellIndex === column ? value : cell)) : line,
      ),
    )
  }

  function setHeader(column: number, value: string) {
    setHeaders((current) => current.map((cell, index) => (index === column ? value : cell)))
  }

  function addRow() {
    setRows((current) => [...current, headers.map(() => '')])
    setPage(Math.floor(rows.length / PAGE_SIZE))
  }

  function deleteRow(index: number) {
    setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))
  }

  function addColumn() {
    setHeaders((current) => [...current, `Column ${current.length + 1}`])
    setRows((current) => current.map((line) => [...line, '']))
  }

  function deleteColumn(index: number) {
    setHeaders((current) => current.filter((_, columnIndex) => columnIndex !== index))
    setRows((current) => current.map((line) => line.filter((_, cellIndex) => cellIndex !== index)))
  }

  function handleFile(file: File) {
    void loadFile(file, delimiter)
  }

  function handleReset() {
    reset()
    setHeaders([])
    setRows([])
    setEditing(null)
    setPage(0)
  }

  const hasFile = headers.length > 0

  return (
    <ToolShell
      inputTitle="CSV file"
      outputTitle="Spreadsheet"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <CsvFileDrop onFile={handleFile} loading={loading} />
          <div className="flex flex-wrap items-end gap-3">
            <OptionSelect
              id="editor-delimiter"
              label="Delimiter"
              value={delimiter}
              onChange={(value) => reparse(value as typeof delimiter)}
              options={[
                { value: 'auto', label: 'Auto-detect' },
                { value: ',', label: 'Comma  ,' },
                { value: ';', label: 'Semicolon  ;' },
                { value: '\t', label: 'Tab' },
                { value: '|', label: 'Pipe  |' },
              ]}
              hint="Delimiter used when the edited file is downloaded."
            />
            <ResetButton onClick={handleReset} />
          </div>
          {fileName && <p className="hint">{fileName}</p>}
          <CsvError error={error} />
        </>
      }
      output={
        hasFile ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="primary" onClick={addRow}>
                Add row
              </Button>
              <Button size="sm" variant="secondary" onClick={addColumn}>
                Add column
              </Button>
              <CopyButton value={csv} label="Copy CSV" size="sm" />
              <DownloadButton
                value={csv}
                filename="edited.csv"
                mime="text/csv;charset=utf-8"
                label="Download CSV"
                size="sm"
              />
            </div>

            <p className="hint">
              Click any cell to edit it. {rows.length.toLocaleString()} rows ·{' '}
              {headers.length} columns.
            </p>

            <div className="max-h-[520px] overflow-auto border-2 border-ink bg-card">
              <table className="w-full min-w-max border-collapse text-left font-mono text-[12px]">
                <thead className="sticky top-0 z-10 bg-accent-yellow">
                  <tr>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 text-right font-display text-[11px] uppercase tracking-wide">
                      #
                    </th>
                    {headers.map((header, columnIndex) => (
                      <th
                        key={columnIndex}
                        className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide"
                      >
                        {editing && editing.row === -1 && editing.column === columnIndex ? (
                          <input
                            autoFocus
                            aria-label={`Header for column ${columnIndex + 1}`}
                            className="input px-1 py-0.5 text-[12px]"
                            value={header}
                            onChange={(event) => setHeader(columnIndex, event.target.value)}
                            onBlur={() => setEditing(null)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === 'Escape') setEditing(null)
                            }}
                          />
                        ) : (
                          <span className="flex items-center gap-1">
                            <button
                              type="button"
                              className="text-left hover:underline"
                              onClick={() => setEditing({ row: -1, column: columnIndex })}
                            >
                              {header || '(blank)'}
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete column ${header || columnIndex + 1}`}
                              className="border border-ink bg-card px-1 text-[10px] leading-tight hover:bg-accent-coral"
                              onClick={() => deleteColumn(columnIndex)}
                            >
                              ×
                            </button>
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row, rowIndex) => {
                    const absoluteRow = safePage * PAGE_SIZE + rowIndex
                    return (
                      <tr key={absoluteRow} className={rowIndex % 2 === 1 ? 'bg-paper' : 'bg-card'}>
                        <td className="border-b border-r-2 border-ink-200 px-2 py-1 text-right text-ink-400">
                          {absoluteRow + 1}
                        </td>
                        {row.map((cell, columnIndex) => (
                          <td
                            key={columnIndex}
                            className="max-w-[240px] border-b border-r border-ink-200 px-0 py-0"
                          >
                            {editing && editing.row === absoluteRow && editing.column === columnIndex ? (
                              <input
                                autoFocus
                                aria-label={`Row ${absoluteRow + 1}, column ${columnIndex + 1}`}
                                className="w-full bg-card px-2 py-1 text-[12px] outline-none"
                                value={cell}
                                onChange={(event) => setCell(absoluteRow, columnIndex, event.target.value)}
                                onBlur={() => setEditing(null)}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter' || event.key === 'Escape') setEditing(null)
                                }}
                              />
                            ) : (
                              <button
                                type="button"
                                className="block w-full truncate px-2 py-1 text-left hover:bg-accent-yellow/40"
                                onClick={() => setEditing({ row: absoluteRow, column: columnIndex })}
                                title={cell}
                              >
                                {cell}
                              </button>
                            )}
                          </td>
                        ))}
                        <td className="border-b border-ink-200 px-1 py-1">
                          <button
                            type="button"
                            aria-label={`Delete row ${absoluteRow + 1}`}
                            className="border border-ink bg-card px-1.5 text-[10px] hover:bg-accent-coral"
                            onClick={() => deleteRow(absoluteRow)}
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    )
                  })}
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
            </div>
          </>
        ) : (
          <EmptyState
            title="Nothing to edit yet"
            description="Load a CSV file and every cell becomes editable. You can add or delete rows and columns, then download the result."
          />
        )
      }
    />
  )
}
