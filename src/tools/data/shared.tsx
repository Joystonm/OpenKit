import { useCallback, useMemo, useState } from 'react'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { readFileAsText } from '@/utils/download'
import { parseCsv, type DelimiterChoice, type ParsedCsv } from './csv-utils'

/** An empty parse result, used before a file has been loaded. */
export const EMPTY_CSV: ParsedCsv = { headers: [], rows: [], errors: [], delimiter: ',' }

export interface CsvFileState {
  fileName: string
  fileSize: number
  text: string
  table: ParsedCsv
  error: string | null
  loading: boolean
}

/**
 * Holds a CSV file (or pasted text) and keeps a parsed copy in sync.
 *
 * Every data tool that starts from a CSV uses this so error handling and the
 * reset behaviour stay identical across the category.
 */
export function useCsvFile() {
  const [file, setFile] = useState<File | null>(null)
  const [text, setText] = useState('')
  const [table, setTable] = useState<ParsedCsv>(EMPTY_CSV)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [delimiter, setDelimiter] = useState<DelimiterChoice>('auto')

  const applyText = useCallback((csvText: string, choice: DelimiterChoice) => {
    try {
      const parsed = parseCsv(csvText, choice)
      if (parsed.headers.length === 0) {
        setError('That file does not contain any CSV rows.')
        return
      }
      setTable(parsed)
      setText(csvText)
      setDelimiter(choice)
      setError(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not read that CSV file.')
    }
  }, [])

  const loadFile = useCallback(
    async (nextFile: File, choice: DelimiterChoice = 'auto') => {
      setLoading(true)
      try {
        const csvText = await readFileAsText(nextFile)
        setFile(nextFile)
        applyText(csvText, choice)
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
    [applyText],
  )

  /** Re-parse the currently loaded file with a different delimiter. */
  const reparse = useCallback(
    (choice: DelimiterChoice) => {
      if (!file) {
        setDelimiter(choice)
        return
      }
      void loadFile(file, choice)
    },
    [file, loadFile],
  )

  const reset = useCallback(() => {
    setFile(null)
    setText('')
    setTable(EMPTY_CSV)
    setError(null)
    setLoading(false)
    setDelimiter('auto')
  }, [])

  return {
    file,
    fileName: file?.name ?? '',
    fileSize: file?.size ?? 0,
    text,
    table,
    error,
    loading,
    delimiter,
    setDelimiter,
    loadFile,
    applyText,
    reparse,
    reset,
  }
}

/** A labelled `<select>` used for the small option rows in the data tools. */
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

/** The standard "drop a file" input used by the CSV tools. */
export function CsvFileDrop({
  onFile,
  loading,
  label = 'Drop a CSV file here',
  hint = 'or click to browse — .csv, .tsv, .txt',
  accept = '.csv,.tsv,.txt,text/csv',
}: {
  onFile: (file: File) => void
  loading?: boolean
  label?: string
  hint?: string
  accept?: string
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

/** Shows a parse error in a consistent way. */
export function CsvError({ error }: { error: string | null }) {
  if (!error) return null
  return <ErrorState title="Could not read that file" message={error} />
}

/** A compact “N rows · M columns” summary line. */
export function TableSummary({ table }: { table: ParsedCsv }) {
  const summary = useMemo(
    () => `${table.rows.length.toLocaleString()} rows · ${table.headers.length} columns`,
    [table],
  )
  return <p className="hint">{summary}</p>
}

/** A reset button that clears the current file. */
export function ResetButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" onClick={onClick}>
      Reset
    </Button>
  )
}

/**
 * Holds a text buffer that can be pasted into or loaded from a file.
 *
 * Used by the JSON and XML tools, which accept either a pasted document or a
 * file on disk.
 */
export function useTextFile() {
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

/** A drop target for plain-text documents (JSON, XML, CSV …). */
export function TextFileDrop({
  onFile,
  loading,
  accept = '.json,.xml,.txt,.csv,.md,text/plain,application/json,application/xml',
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

