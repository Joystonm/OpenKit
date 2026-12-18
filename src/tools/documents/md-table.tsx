import { useMemo, useState } from 'react'
import { parse as parseRaw } from 'papaparse'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { OptionSelect, ResetButton, TextFileDrop, Toggle, useTextFile } from './shared'

type Alignment = 'auto' | 'left' | 'center' | 'right' | 'none'

const ALIGN_MARK: Record<Exclude<Alignment, 'auto'>, string> = {
  left: ':---',
  center: ':---:',
  right: '---:',
  none: '---',
}

/** Escape a value so it can sit inside a Markdown table cell. */
function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br />')
}

/** Guess the delimiter used by pasted rows. */
function detectDelimiter(text: string): string {
  const lines = text
    .split(/\r\n|\r|\n/)
    .filter((line) => line.trim().length > 0)
    .slice(0, 8)
  if (lines.length === 0) return ','
  let best = ','
  let bestScore = -1
  for (const delimiter of [',', '\t', ';', '|']) {
    const first = lines[0].split(delimiter).length - 1
    if (first === 0) continue
    const consistent = lines.filter((line) => line.split(delimiter).length - 1 === first).length
    const score = first * consistent
    if (score > bestScore) {
      bestScore = score
      best = delimiter
    }
  }
  return best
}

/** True when every value in the column looks like a number. */
function isNumericColumn(values: string[]): boolean {
  const filled = values.map((value) => value.trim()).filter((value) => value !== '')
  if (filled.length === 0) return false
  return filled.every((value) => /^[+-]?(\d+|\d*\.\d+|\d+\.\d*)([eE][+-]?\d+)?$/.test(value))
}

/**
 * Markdown Table Generator — turns pasted CSV or TSV into a Markdown table.
 */
export default function MarkdownTableGeneratorTool(_props: ToolComponentProps) {
  const { fileName, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [delimiter, setDelimiter] = useState('auto')
  const [hasHeader, setHasHeader] = useState(true)
  const [alignment, setAlignment] = useState<Alignment>('auto')
  const [autoNumbers, setAutoNumbers] = useState(true)
  const [trimCells, setTrimCells] = useState(true)

  const table = useMemo(() => {
    if (text.trim() === '') return { headers: [] as string[], rows: [] as string[][] }

    const resolved = delimiter === 'auto' ? detectDelimiter(text) : delimiter
    const result = parseRaw<string[]>(text.replace(/^\ufeff/, ''), {
      delimiter: resolved,
      skipEmptyLines: 'greedy',
    })
    const data = result.data ?? []
    if (data.length === 0) return { headers: [], rows: [] }

    const width = Math.max(...data.map((row) => row.length))
    const clean = (value: string) => {
      const raw = value ?? ''
      return trimCells ? raw.trim() : raw
    }

    if (!hasHeader) {
      const headers = Array.from({ length: width }, (_, index) => `Column ${index + 1}`)
      const rows = data.map((row) => Array.from({ length: width }, (_, index) => clean(row[index])))
      return { headers, rows }
    }

    const headers = Array.from({ length: width }, (_, index) => clean(data[0][index]) || `Column ${index + 1}`)
    const rows = data.slice(1).map((row) => Array.from({ length: width }, (_, index) => clean(row[index])))
    return { headers, rows }
  }, [text, delimiter, hasHeader, trimCells])

  const markdown = useMemo(() => {
    if (table.headers.length === 0) return ''
    const numeric = table.headers.map((_, index) =>
      isNumericColumn(table.rows.map((row) => row[index] ?? '')),
    )

    const markFor = (index: number): string => {
      if (alignment === 'auto') {
        if (autoNumbers && numeric[index]) return ALIGN_MARK.right
        return ALIGN_MARK.left
      }
      return ALIGN_MARK[alignment]
    }

    const lines: string[] = []
    lines.push(`| ${table.headers.map(escapeCell).join(' | ')} |`)
    lines.push(`| ${table.headers.map((_, index) => markFor(index)).join(' | ')} |`)
    for (const row of table.rows) {
      lines.push(`| ${table.headers.map((_, index) => escapeCell(row[index] ?? '')).join(' | ')} |`)
    }
    return lines.join('\n')
  }, [table, alignment, autoNumbers])

  return (
    <ToolShell
      inputTitle="CSV or TSV"
      outputTitle="Markdown table"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".csv,.tsv,.txt,text/csv,text/plain"
            label="Drop a CSV or TSV file here"
            hint="or click to browse — .csv, .tsv"
          />
          <ToolTextArea
            id="md-table-input"
            label="Rows to convert"
            value={text}
            onChange={setText}
            rows={10}
            placeholder={'name,score,team\nAda,10,Blue'}
            hint="Paste comma, tab, semicolon or pipe separated rows."
          />
          <div className="flex flex-wrap items-end gap-3">
            <OptionSelect
              id="md-table-delimiter"
              label="Delimiter"
              value={delimiter}
              onChange={setDelimiter}
              options={[
                { value: 'auto', label: 'Auto-detect' },
                { value: ',', label: 'Comma  ,' },
                { value: '\t', label: 'Tab' },
                { value: ';', label: 'Semicolon  ;' },
                { value: '|', label: 'Pipe  |' },
              ]}
            />
            <OptionSelect
              id="md-table-align"
              label="Column alignment"
              value={alignment}
              onChange={(value) => setAlignment(value as Alignment)}
              options={[
                { value: 'auto', label: 'Automatic' },
                { value: 'left', label: 'Left' },
                { value: 'center', label: 'Centre' },
                { value: 'right', label: 'Right' },
                { value: 'none', label: 'No alignment' },
              ]}
            />
          </div>
          <div className="grid grid-cols-1 gap-2 border-2 border-ink bg-card p-3 sm:grid-cols-2">
            <Toggle
              id="md-table-header"
              label="First row is the header"
              checked={hasHeader}
              onChange={setHasHeader}
            />
            <Toggle
              id="md-table-numbers"
              label="Right-align numeric columns"
              checked={autoNumbers}
              onChange={setAutoNumbers}
              hint="Only used with the automatic alignment."
            />
            <Toggle
              id="md-table-trim"
              label="Trim cell whitespace"
              checked={trimCells}
              onChange={setTrimCells}
            />
          </div>
          <ResetButton onClick={reset} />
          {fileName && <p className="hint">{fileName}</p>}
          {error && <p className="hint text-coral">{error}</p>}
        </>
      }
      output={
        markdown ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip chip-blue">{table.rows.length} row(s)</span>
              <span className="chip chip-mint">{table.headers.length} column(s)</span>
              <CopyButton value={markdown} label="Copy Markdown" size="sm" />
              <DownloadButton
                value={markdown}
                filename="table.md"
                mime="text/markdown;charset=utf-8"
                label="Download .md"
                size="sm"
              />
            </div>
            <pre className="output-area max-h-[520px] overflow-auto whitespace-pre-wrap break-words">
              {markdown}
            </pre>
            <div className="overflow-auto border-2 border-ink bg-card">
              <table className="w-full border-collapse text-left font-mono text-[12px]">
                <thead className="bg-accent-blue">
                  <tr>
                    {table.headers.map((header, index) => (
                      <th
                        key={`${header}-${index}`}
                        className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.slice(0, 100).map((row, rowIndex) => (
                    <tr key={rowIndex} className={rowIndex % 2 === 1 ? 'bg-paper' : 'bg-card'}>
                      {table.headers.map((_, cellIndex) => (
                        <td
                          key={cellIndex}
                          className="max-w-[280px] truncate border-b border-r border-ink-200 px-2 py-1"
                        >
                          {row[cellIndex] ?? ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {table.rows.length > 100 && (
              <p className="hint">Showing the first 100 of {table.rows.length} rows.</p>
            )}
          </>
        ) : (
          <EmptyState
            title="No rows yet"
            description="Paste CSV or TSV rows on the left to build a Markdown table."
          />
        )
      }
    />
  )
}
