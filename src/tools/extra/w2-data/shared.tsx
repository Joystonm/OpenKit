/**
 * Small shared UI pieces for the wave-two data tools.
 *
 * These are local copies so that this folder never imports from
 * `src/tools/data/` — another team owns that code and may change it.
 */
import { useCallback, useState } from 'react'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { readFileAsText } from '@/utils/download'
import { parseCsv, type ParsedCsv } from './csv-utils'

/** A labelled `<select>` used for the small option rows. */
export function OptionSelect({
  id,
  label,
  value,
  onChange,
  options,
  hint,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled checkbox used for the operation toggles. */
export function Toggle({
  id,
  label,
  checked,
  onChange,
  hint,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <label className="flex cursor-pointer items-center gap-2 text-sm" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="h-4 w-4 shrink-0 accent-ink"
        />
        <span>{label}</span>
      </label>
      {hint && <p className="hint mt-0.5 pl-6">{hint}</p>}
    </div>
  )
}

/** A reset button that clears the current document. */
export function ResetButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" onClick={onClick}>
      Reset
    </Button>
  )
}

/** Shows an error in a consistent way. */
export function ToolError({ error, title = 'Something went wrong' }: { error: string | null; title?: string }) {
  if (!error) return null
  return <ErrorState title={title} message={error} />
}

/** A drop target for plain-text documents (JSON, CSV …). */
export function TextFileDrop({
  onFile,
  loading,
  accept = '.json,.txt,.csv,.tsv,text/plain,application/json',
  label = 'Drop a text file here',
  hint = 'or click to browse — or paste below',
}: {
  onFile: (file: File) => void
  loading?: boolean
  accept?: string
  label?: string
  hint?: string
}) {
  return (
    <FileDrop
      accept={accept}
      disabled={loading}
      label={label}
      hint={loading ? 'Reading file…' : hint}
      onFiles={(files) => {
        const file = files[0]
        if (file) onFile(file)
      }}
    />
  )
}

/**
 * Holds a text buffer that can be pasted into or loaded from a file.
 *
 * The file is read in the browser with the File API — it is never uploaded.
 */
export function useTextBuffer() {
  const [fileName, setFileName] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const loadFile = useCallback(async (nextFile: File) => {
    setLoading(true)
    try {
      const content = await readFileAsText(nextFile)
      setFileName(nextFile.name)
      setText(content)
      setError(null)
    } catch (caught) {
      setError(
        caught instanceof Error
          ? `Could not read "${nextFile.name}": ${caught.message}`
          : `Could not read "${nextFile.name}".`,
      )
    } finally {
      setLoading(false)
    }
  }, [])

  const reset = useCallback(() => {
    setFileName('')
    setText('')
    setError(null)
    setLoading(false)
  }, [])

  return { fileName, text, setText, error, loading, loadFile, reset }
}

/** A parsed table plus the text it came from. */
export interface CsvBuffer {
  fileName: string
  text: string
  table: ParsedCsv
  error: string | null
  loading: boolean
  /** The delimiter currently used for parsing. */
  delimiter: string
}

/**
 * Holds a CSV document and keeps a parsed copy in sync with the delimiter.
 */
export function useCsvBuffer(initialDelimiter = ',') {
  const [fileName, setFileName] = useState('')
  const [text, setTextState] = useState('')
  const [table, setTable] = useState<ParsedCsv>({ headers: [], rows: [], errors: [], delimiter: initialDelimiter })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [delimiter, setDelimiter] = useState(initialDelimiter)

  /** Re-parse a block of text and store it as the current table. */
  const applyText = useCallback((csvText: string, nextDelimiter: string) => {
    if (csvText.trim() === '') {
      setTable({ headers: [], rows: [], errors: [], delimiter: nextDelimiter })
      setTextState('')
      setError(null)
      return
    }
    const parsed = parseCsv(csvText, nextDelimiter)
    if (parsed.headers.length === 0) {
      setError('That document does not contain any rows.')
      return
    }
    setTable(parsed)
    setTextState(csvText)
    setDelimiter(nextDelimiter)
    setError(null)
  }, [])

  /** Update the pasted text and re-parse it straight away. */
  const setText = useCallback(
    (next: string) => {
      setTextState(next)
      if (next.trim() === '') {
        setTable({ headers: [], rows: [], errors: [], delimiter })
        setError(null)
        return
      }
      const parsed = parseCsv(next, delimiter)
      setTable(parsed)
      setError(parsed.headers.length === 0 ? 'That document does not contain any rows.' : null)
    },
    [delimiter],
  )

  const loadFile = useCallback(
    async (nextFile: File, nextDelimiter: string = delimiter) => {
      setLoading(true)
      try {
        const csvText = await readFileAsText(nextFile)
        setFileName(nextFile.name)
        applyText(csvText, nextDelimiter)
      } catch (caught) {
        setError(
          caught instanceof Error
            ? `Could not read "${nextFile.name}": ${caught.message}`
            : `Could not read "${nextFile.name}".`,
        )
      } finally {
        setLoading(false)
      }
    },
    [applyText, delimiter],
  )

  const reset = useCallback(() => {
    setFileName('')
    setTextState('')
    setTable({ headers: [], rows: [], errors: [], delimiter: initialDelimiter })
    setError(null)
    setLoading(false)
    setDelimiter(initialDelimiter)
  }, [initialDelimiter])

  return {
    fileName,
    text,
    table,
    error,
    loading,
    delimiter,
    setDelimiter,
    setText,
    applyText,
    loadFile,
    reset,
  }
}

/** A compact “N rows · M columns” summary line. */
export function TableSummary({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <p className="hint">
      {rows.length.toLocaleString()} rows · {headers.length} columns
    </p>
  )
}

/**
 * A scrollable table preview.
 *
 * Wide tables scroll inside their own box so the page never overflows on a
 * phone.
 */
export function TablePreview({
  headers,
  rows,
  maxRows = 200,
}: {
  headers: string[]
  rows: string[][]
  maxRows?: number
}) {
  if (headers.length === 0) return null
  const visible = rows.slice(0, maxRows)

  return (
    <div className="max-h-[420px] w-full overflow-auto border-2 border-ink">
      <table className="w-full min-w-[420px] border-collapse text-left text-xs">
        <thead className="sticky top-0 bg-accent-yellow">
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                scope="col"
                className="border-b-2 border-r border-ink px-2 py-1.5 font-display font-bold uppercase tracking-wide last:border-r-0"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((row, rowIndex) => (
            <tr key={rowIndex} className="even:bg-paper">
              {headers.map((_, cellIndex) => (
                <td
                  key={cellIndex}
                  className="border-b border-r border-ink-200 px-2 py-1 font-mono last:border-r-0"
                >
                  {row[cellIndex] ?? ''}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > visible.length && (
        <p className="border-t-2 border-ink bg-card px-2 py-1.5 text-[11px] text-ink-600">
          Showing the first {visible.length.toLocaleString()} of {rows.length.toLocaleString()} rows.
        </p>
      )}
    </div>
  )
}
