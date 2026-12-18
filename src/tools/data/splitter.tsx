import { useMemo, useState } from 'react'
import JSZip from 'jszip'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, withExtension } from '@/utils/download'
import { toCsv } from './csv-utils'
import { CsvError, CsvFileDrop, OptionSelect, ResetButton, useCsvFile } from './shared'

type SplitMode = 'rows' | 'column'

interface SplitFile {
  name: string
  rows: number
  content: string
}

/**
 * CSV Splitter — splits one CSV into many, either by row count or by the
 * value of a column, and packages the results as a ZIP.
 */
export default function CsvSplitterTool(_props: ToolComponentProps) {
  const { fileName, table, error, loading, delimiter, loadFile, reset } = useCsvFile()
  const [mode, setMode] = useState<SplitMode>('rows')
  const [rowsPerFile, setRowsPerFile] = useState('1000')
  const [columnIndex, setColumnIndex] = useState('0')
  const [zipError, setZipError] = useState<string | null>(null)
  const [building, setBuilding] = useState(false)

  const pieces = useMemo<SplitFile[]>(() => {
    if (table.headers.length === 0) return []

    if (mode === 'rows') {
      const size = Math.max(1, Number(rowsPerFile) || 1)
      const files: SplitFile[] = []
      for (let start = 0; start < table.rows.length; start += size) {
        const slice = table.rows.slice(start, start + size)
        const index = files.length + 1
        files.push({
          name: `part-${String(index).padStart(3, '0')}.csv`,
          rows: slice.length,
          content: toCsv(table.headers, slice, table.delimiter),
        })
      }
      return files
    }

    const index = Math.max(0, Math.min(table.headers.length - 1, Number(columnIndex) || 0))
    const groups = new Map<string, string[][]>()
    for (const row of table.rows) {
      const key = (row[index] ?? '').trim()
      const label = key === '' ? '(empty)' : key
      const list = groups.get(label)
      if (list) list.push(row)
      else groups.set(label, [row])
    }
    return [...groups.entries()].map(([label, rows], position) => ({
      name: `${String(position + 1).padStart(3, '0')}-${slugifyLabel(label)}.csv`,
      rows: rows.length,
      content: toCsv(table.headers, rows, table.delimiter),
    }))
  }, [table, mode, rowsPerFile, columnIndex])

  async function downloadZip() {
    setZipError(null)
    setBuilding(true)
    try {
      const zip = new JSZip()
      for (const piece of pieces) {
        zip.file(piece.name, piece.content)
      }
      const blob = await zip.generateAsync({ type: 'blob' })
      const base = fileName ? withExtension(fileName, 'zip') : 'split.zip'
      downloadBlob(blob, base)
    } catch (caught) {
      setZipError(caught instanceof Error ? caught.message : 'Could not build the ZIP file.')
    } finally {
      setBuilding(false)
    }
  }

  const hasFile = table.headers.length > 0

  return (
    <ToolShell
      inputTitle="CSV file"
      outputTitle="Split files"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <CsvFileDrop onFile={(file) => void loadFile(file, delimiter)} loading={loading} />
          <div className="flex flex-wrap items-end gap-3">
            <OptionSelect
              id="splitter-mode"
              label="Split by"
              value={mode}
              onChange={(value) => setMode(value as SplitMode)}
              options={[
                { value: 'rows', label: 'Row count' },
                { value: 'column', label: 'Column value' },
              ]}
            />
            {mode === 'rows' ? (
              <div className="min-w-[140px]">
                <label className="label" htmlFor="splitter-rows">
                  Rows per file
                </label>
                <input
                  id="splitter-rows"
                  className="input"
                  type="number"
                  min={1}
                  value={rowsPerFile}
                  onChange={(event) => setRowsPerFile(event.target.value)}
                />
              </div>
            ) : (
              <OptionSelect
                id="splitter-column"
                label="Column"
                value={columnIndex}
                onChange={setColumnIndex}
                options={table.headers.map((header, index) => ({
                  value: String(index),
                  label: header,
                }))}
                hint="One file is created per distinct value."
              />
            )}
            <ResetButton onClick={reset} />
          </div>
          {fileName && <p className="hint">{fileName}</p>}
          <CsvError error={error} />
        </>
      }
      output={
        hasFile ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip chip-yellow">{pieces.length} file{pieces.length === 1 ? '' : 's'}</span>
              <span className="chip chip-blue">
                {table.rows.length.toLocaleString()} rows total
              </span>
            </div>

            <Button variant="primary" onClick={() => void downloadZip()} disabled={building || pieces.length === 0}>
              {building ? 'Building ZIP…' : 'Download all as ZIP'}
            </Button>

            <div className="max-h-[420px] overflow-auto border-2 border-ink bg-card">
              <table className="w-full border-collapse text-left font-mono text-[12px]">
                <thead className="bg-accent-yellow">
                  <tr>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      File
                    </th>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      Rows
                    </th>
                    <th className="border-b-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      Preview
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pieces.slice(0, 300).map((piece) => (
                    <tr key={piece.name} className="align-top">
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1">{piece.name}</td>
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1">{piece.rows}</td>
                      <td className="max-w-[420px] truncate border-b border-ink-200 px-2 py-1" title={piece.content}>
                        {piece.content.slice(0, 160).replace(/\r?\n/g, ' ⏎ ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pieces.length > 300 && (
              <p className="hint">Showing the first 300 of {pieces.length} files.</p>
            )}

            {zipError && <ErrorState title="Could not build the ZIP" message={zipError} />}
          </>
        ) : (
          <EmptyState
            title="No CSV loaded"
            description="Load a CSV file and choose how it should be split. The result downloads as a ZIP archive."
          />
        )
      }
    />
  )
}

/** Make a safe filename fragment from a column value. */
function slugifyLabel(label: string): string {
  const cleaned = label
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
  return cleaned || 'value'
}
