import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DELIMITER_OPTIONS, makeUniqueHeaders, toCsv } from './csv-utils'
import {
  CsvError,
  CsvFileDrop,
  OptionSelect,
  ResetButton,
  TextFileDrop,
  Toggle,
  useCsvFile,
  useTextFile,
} from './shared'

/**
 * Flatten a nested object into a single level using dotted keys.
 *
 * Arrays are kept whole and serialised into the cell as JSON text.
 */
export function flattenRecord(
  value: Record<string, unknown>,
  prefix = '',
  out: Record<string, string> = {},
): Record<string, string> {
  for (const [key, raw] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (raw === null || raw === undefined) {
      out[path] = ''
    } else if (Array.isArray(raw)) {
      out[path] = JSON.stringify(raw)
    } else if (typeof raw === 'object') {
      const nested = raw as Record<string, unknown>
      if (Object.keys(nested).length === 0) out[path] = ''
      else flattenRecord(nested, path, out)
    } else if (typeof raw === 'string') {
      out[path] = raw
    } else {
      out[path] = String(raw)
    }
  }
  return out
}

/** Parse JSON, returning a friendly error message on failure. */
function parseJson(text: string): { value: unknown; error: string | null } {
  if (text.trim() === '') return { value: null, error: 'Paste some JSON first.' }
  try {
    return { value: JSON.parse(text) as unknown, error: null }
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : 'Unknown parser error.'
    return { value: null, error: `That is not valid JSON — ${message}` }
  }
}

/** Find keys whose value is an array of objects (a common wrapper shape). */
function findArrayKeys(value: unknown): string[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return []
  return Object.entries(value as Record<string, unknown>)
    .filter(([, child]) => Array.isArray(child))
    .map(([key]) => key)
}

/**
 * JSON → CSV.
 *
 * Nested objects are flattened with dotted keys; arrays become JSON strings
 * inside a cell.
 */
function JsonToCsvTool(_props: ToolComponentProps) {
  const { fileName, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [arrayKey, setArrayKey] = useState('')
  const [delimiter, setDelimiter] = useState(',')

  const parsed = useMemo(() => parseJson(text), [text])
  const arrayKeys = useMemo(() => findArrayKeys(parsed.value), [parsed.value])

  const result = useMemo(() => {
    if (parsed.error) return { csv: '', rows: [] as Record<string, string>[], headers: [] as string[], note: '' }

    let source: unknown = parsed.value
    if (arrayKeys.length > 0 && arrayKey && parsed.value && typeof parsed.value === 'object') {
      const container = parsed.value as Record<string, unknown>
      source = container[arrayKey]
    }

    let records: unknown[]
    if (Array.isArray(source)) {
      records = source
    } else if (source && typeof source === 'object') {
      records = [source]
    } else {
      records = [{ value: source }]
    }

    const rows = records.map((record) => {
      if (record && typeof record === 'object' && !Array.isArray(record)) {
        return flattenRecord(record as Record<string, unknown>)
      }
      return { value: typeof record === 'string' ? record : JSON.stringify(record ?? null) }
    })

    const headerSet: string[] = []
    const seen = new Set<string>()
    for (const row of rows) {
      for (const key of Object.keys(row)) {
        if (!seen.has(key)) {
          seen.add(key)
          headerSet.push(key)
        }
      }
    }
    const headers = makeUniqueHeaders(headerSet)
    const matrix = rows.map((row) => headers.map((header) => row[header] ?? ''))

    return {
      csv: toCsv(headers, matrix, delimiter),
      rows,
      headers,
      note:
        arrayKeys.length > 0 && !arrayKey
          ? 'The document has several arrays — pick one in “Rows from”.'
          : '',
    }
  }, [parsed, arrayKeys, arrayKey, delimiter])

  return (
    <ToolShell
      inputTitle="JSON"
      outputTitle="CSV"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".json,application/json,text/plain"
            label="Drop a JSON file here"
            hint="or click to browse — .json"
          />
          <ToolTextArea
            id="json-to-csv-input"
            label="JSON document"
            value={text}
            onChange={setText}
            rows={12}
            placeholder={'{\n  "id": 1,\n  "name": "Ada"\n}'}
            hint="Nested objects are flattened with dotted keys; arrays become JSON text in a cell."
          />
          {arrayKeys.length > 0 && (
            <OptionSelect
              id="json-to-csv-array"
              label="Rows from"
              value={arrayKey}
              onChange={setArrayKey}
              options={[
                { value: '', label: 'The whole document' },
                ...arrayKeys.map((key) => ({ value: key, label: key })),
              ]}
            />
          )}
          <OptionSelect
            id="json-to-csv-delimiter"
            label="CSV delimiter"
            value={delimiter}
            onChange={setDelimiter}
            options={DELIMITER_OPTIONS.filter((option) => option.value !== 'auto').map((option) => ({
              value: option.value,
              label: option.label,
            }))}
          />
          <ResetButton onClick={reset} />
          {fileName && <p className="hint">{fileName}</p>}
          {error && <ErrorState title="Could not read that file" message={error} />}
        </>
      }
      output={
        parsed.error ? (
          <ErrorState title="Invalid JSON" message={parsed.error} />
        ) : result.csv ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip chip-mint">{result.rows.length} row(s)</span>
              <span className="chip chip-blue">{result.headers.length} column(s)</span>
              <CopyButton value={result.csv} label="Copy CSV" size="sm" />
              <DownloadButton
                value={result.csv}
                filename="data.csv"
                mime="text/csv;charset=utf-8"
                label="Download CSV"
                size="sm"
              />
            </div>
            {result.note && <p className="hint">{result.note}</p>}
            <div className="max-h-[460px] overflow-auto border-2 border-ink bg-card">
              <table className="w-full min-w-max border-collapse text-left font-mono text-[12px]">
                <thead className="sticky top-0 bg-accent-blue">
                  <tr>
                    {result.headers.map((header) => (
                      <th
                        key={header}
                        className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.slice(0, 100).map((row, index) => (
                    <tr key={index} className={index % 2 === 1 ? 'bg-paper' : 'bg-card'}>
                      {result.headers.map((header) => (
                        <td
                          key={header}
                          className="max-w-[280px] truncate border-b border-r border-ink-200 px-2 py-1"
                          title={row[header] ?? ''}
                        >
                          {row[header] ?? ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result.rows.length > 100 && (
              <p className="hint">Showing the first 100 of {result.rows.length} rows.</p>
            )}
          </>
        ) : (
          <EmptyState
            title="Nothing to convert"
            description="Paste a JSON document on the left and the CSV appears here."
          />
        )
      }
    />
  )
}

/** Turn a CSV cell into a typed JSON value. */
function coerceCell(value: string, typed: boolean): unknown {
  if (!typed) return value
  const trimmed = value.trim()
  if (trimmed === '') return ''
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(trimmed)) return Number(trimmed)
  return value
}

/**
 * CSV → JSON.
 *
 * Produces an array of row objects, optionally wrapped in a root object.
 */
function CsvToJsonTool(_props: ToolComponentProps) {
  const { fileName, table, error, loading, delimiter, loadFile, applyText, text, reset } =
    useCsvFile()
  const [rootMode, setRootMode] = useState<'array' | 'object'>('array')
  const [rootKey, setRootKey] = useState('data')
  const [typed, setTyped] = useState(true)
  const [indent, setIndent] = useState('2')

  const json = useMemo(() => {
    if (table.headers.length === 0) return ''
    const records = table.rows.map((row) => {
      const record: Record<string, unknown> = {}
      table.headers.forEach((header, index) => {
        record[header] = coerceCell(row[index] ?? '', typed)
      })
      return record
    })

    const payload =
      rootMode === 'array' ? records : { [rootKey.trim() || 'data']: records }

    return JSON.stringify(payload, null, Math.max(0, Math.min(8, Number(indent) || 2)))
  }, [table, typed, rootMode, rootKey, indent])

  return (
    <ToolShell
      inputTitle="CSV"
      outputTitle="JSON"
      inputAccent="yellow"
      outputAccent="coral"
      input={
        <>
          <CsvFileDrop onFile={(file) => void loadFile(file, delimiter)} loading={loading} />
          <ToolTextArea
            id="csv-to-json-input"
            label="…or paste CSV"
            value={text}
            onChange={(value) => applyText(value, delimiter)}
            rows={8}
            placeholder="name,score&#10;Ada,10"
          />
          <div className="flex flex-wrap items-end gap-3">
            <OptionSelect
              id="csv-to-json-delimiter"
              label="Delimiter"
              value={delimiter}
              onChange={(value) => {
                applyText(text, value as typeof delimiter)
              }}
              options={DELIMITER_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
              hint="Changing this re-parses the pasted CSV."
            />
            <OptionSelect
              id="csv-to-json-root"
              label="Root"
              value={rootMode}
              onChange={(value) => setRootMode(value as 'array' | 'object')}
              options={[
                { value: 'array', label: 'Root array' },
                { value: 'object', label: 'Root object' },
              ]}
            />
            {rootMode === 'object' && (
              <div className="min-w-[140px]">
                <label className="label" htmlFor="csv-to-json-root-key">
                  Root key
                </label>
                <input
                  id="csv-to-json-root-key"
                  className="input"
                  value={rootKey}
                  onChange={(event) => setRootKey(event.target.value)}
                />
              </div>
            )}
            <div className="min-w-[110px]">
              <label className="label" htmlFor="csv-to-json-indent">
                Indent
              </label>
              <input
                id="csv-to-json-indent"
                className="input"
                type="number"
                min={0}
                max={8}
                value={indent}
                onChange={(event) => setIndent(event.target.value)}
              />
            </div>
          </div>
          <div className="border-2 border-ink bg-card p-3">
            <Toggle
              id="csv-to-json-typed"
              label="Detect numbers and booleans"
              checked={typed}
              onChange={setTyped}
              hint="When off every value stays a string."
            />
          </div>
          <ResetButton onClick={reset} />
          {fileName && <p className="hint">{fileName}</p>}
          <CsvError error={error} />
        </>
      }
      output={
        json ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip chip-coral">{table.rows.length} row(s)</span>
              <span className="chip chip-blue">{table.headers.length} key(s)</span>
              <CopyButton value={json} label="Copy JSON" size="sm" />
              <DownloadButton
                value={json}
                filename="data.json"
                mime="application/json;charset=utf-8"
                label="Download JSON"
                size="sm"
              />
            </div>
            <pre className="output-area max-h-[520px] overflow-auto whitespace-pre-wrap break-words">
              {json}
            </pre>
          </>
        ) : (
          <EmptyState
            title="No CSV loaded"
            description="Drop a CSV file on the left (or paste one) to convert it into JSON."
          />
        )
      }
    />
  )
}

/**
 * JSON ⇄ CSV — two catalogue entries share this component.
 */
export default function JsonCsvTool({ tool }: ToolComponentProps) {
  if (tool.id === 'json-to-csv') return <JsonToCsvTool tool={tool} />
  return <CsvToJsonTool tool={tool} />
}
