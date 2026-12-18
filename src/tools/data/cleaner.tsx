import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  detectColumnType,
  isNumeric,
  normaliseDate,
  toCsv,
  type ColumnType,
} from './csv-utils'
import { CsvError, CsvFileDrop, OptionSelect, ResetButton, Toggle, useCsvFile } from './shared'

type HeaderCase = 'none' | 'title' | 'snake' | 'kebab'

interface CleanOptions {
  trim: boolean
  headerCase: HeaderCase
  removeEmptyRows: boolean
  removeEmptyColumns: boolean
  deduplicate: boolean
  normaliseDates: boolean
  convertTypes: boolean
}

const DEFAULT_OPTIONS: CleanOptions = {
  trim: true,
  headerCase: 'none',
  removeEmptyRows: true,
  removeEmptyColumns: false,
  deduplicate: false,
  normaliseDates: false,
  convertTypes: false,
}

/** Convert a header to the requested casing. */
function convertHeader(name: string, mode: HeaderCase): string {
  if (mode === 'none') return name
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-.]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  if (mode === 'title') {
    return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ')
  }
  if (mode === 'snake') {
    return words.map((word) => word.toLowerCase()).join('_')
  }
  return words.map((word) => word.toLowerCase()).join('-')
}

/** Strip currency symbols and thousands separators from a numeric string. */
function tidyNumber(value: string): string {
  const cleaned = value.replace(/[\s ]/g, '').replace(/^[$£€¥]/, '').replace(/,$/, '')
  if (!isNumeric(cleaned)) return value
  const number = Number(cleaned)
  if (!Number.isFinite(number)) return value
  return String(number)
}

function tidyBoolean(value: string): string {
  const lowered = value.trim().toLowerCase()
  if (lowered === 'yes' || lowered === 'y' || lowered === 'true') return 'true'
  if (lowered === 'no' || lowered === 'n' || lowered === 'false') return 'false'
  return value
}

interface CleanResult {
  headers: string[]
  rows: string[][]
  changes: string[]
}

/** Apply the selected cleaning operations to a parsed table. */
function cleanTable(
  headers: string[],
  rows: string[][],
  options: CleanOptions,
): CleanResult {
  const changes: string[] = []
  let workingHeaders = headers.slice()
  let workingRows = rows.map((row) => row.slice())

  if (options.trim) {
    let touched = 0
    workingRows = workingRows.map((row) =>
      row.map((cell) => {
        const trimmed = cell.trim()
        if (trimmed !== cell) touched += 1
        return trimmed
      }),
    )
    if (touched > 0) changes.push(`${touched.toLocaleString()} cells trimmed of surrounding whitespace`)
  }

  if (options.headerCase !== 'none') {
    const renamed = workingHeaders.map((header) => convertHeader(header, options.headerCase))
    const count = renamed.filter((header, index) => header !== workingHeaders[index]).length
    if (count > 0) {
      changes.push(`${count} header${count === 1 ? '' : 's'} renamed (${options.headerCase})`)
    }
    workingHeaders = renamed
  }

  if (options.normaliseDates) {
    const dateColumns: number[] = []
    workingRows = workingRows.map((row) =>
      row.map((cell, index) => {
        const iso = normaliseDate(cell)
        if (iso === null) return cell
        dateColumns.push(index)
        return iso
      }),
    )
    const unique = [...new Set(dateColumns)]
    if (unique.length > 0) {
      changes.push(
        `Dates normalised in ${unique.length} column${unique.length === 1 ? '' : 's'} (${unique
          .map((index) => workingHeaders[index] ?? `column ${index + 1}`)
          .join(', ')})`,
      )
    }
  }

  if (options.convertTypes) {
    const types: ColumnType[] = workingHeaders.map((_, index) =>
      detectColumnType(workingRows.map((row) => row[index] ?? '')),
    )
    const numericColumns = types
      .map((type, index) => (type === 'integer' || type === 'decimal' ? index : -1))
      .filter((index) => index >= 0)
    const booleanColumns = types
      .map((type, index) => (type === 'boolean' ? index : -1))
      .filter((index) => index >= 0)

    if (numericColumns.length > 0 || booleanColumns.length > 0) {
      workingRows = workingRows.map((row) =>
        row.map((cell, index) => {
          if (numericColumns.includes(index)) return tidyNumber(cell)
          if (booleanColumns.includes(index)) return tidyBoolean(cell)
          return cell
        }),
      )
    }
    if (numericColumns.length > 0) {
      changes.push(
        `Numbers tidied in ${numericColumns.length} column${numericColumns.length === 1 ? '' : 's'}`,
      )
    }
    if (booleanColumns.length > 0) {
      changes.push(
        `Booleans normalised in ${booleanColumns.length} column${booleanColumns.length === 1 ? '' : 's'}`,
      )
    }
  }

  if (options.removeEmptyRows) {
    const before = workingRows.length
    workingRows = workingRows.filter((row) => row.some((cell) => cell.trim() !== ''))
    const removed = before - workingRows.length
    if (removed > 0) changes.push(`${removed} empty row${removed === 1 ? '' : 's'} removed`)
  }

  if (options.removeEmptyColumns) {
    const keep: number[] = []
    workingHeaders.forEach((_, index) => {
      const hasValue = workingRows.some((row) => (row[index] ?? '').trim() !== '')
      if (hasValue) keep.push(index)
    })
    if (keep.length === 0 && workingHeaders.length > 0) {
      keep.push(0)
      changes.push('All columns were empty — the first column was kept')
    } else if (keep.length !== workingHeaders.length) {
      const removed = workingHeaders.length - keep.length
      workingHeaders = keep.map((index) => workingHeaders[index])
      workingRows = workingRows.map((row) => keep.map((index) => row[index] ?? ''))
      changes.push(`${removed} empty column${removed === 1 ? '' : 's'} removed`)
    }
  }

  if (options.deduplicate) {
    const seen = new Set<string>()
    const deduped: string[][] = []
    let removed = 0
    for (const row of workingRows) {
      const key = row.map((cell) => cell.trim()).join('\u0000')
      if (seen.has(key)) {
        removed += 1
        continue
      }
      seen.add(key)
      deduped.push(row)
    }
    workingRows = deduped
    if (removed > 0) changes.push(`${removed} duplicate row${removed === 1 ? '' : 's'} removed`)
  }

  if (changes.length === 0) changes.push('No changes were needed')
  return { headers: workingHeaders, rows: workingRows, changes }
}

/** A tiny preview table used for the before/after diff. */
function PreviewTable({
  headers,
  rows,
  caption,
}: {
  headers: string[]
  rows: string[][]
  caption: string
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 font-display text-[11px] font-bold uppercase tracking-wider text-ink-600">
        {caption}
      </p>
      <div className="max-h-64 overflow-auto border-2 border-ink bg-card">
        <table className="w-full min-w-max border-collapse text-left font-mono text-[11px]">
          <thead className="bg-paper">
            <tr>
              {headers.map((header, index) => (
                <th
                  key={index}
                  className="border-b-2 border-r border-ink-200 px-2 py-1 font-display text-[10px] uppercase tracking-wide"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td
                    key={cellIndex}
                    className="max-w-[200px] truncate border-b border-r border-ink-200 px-2 py-1"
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
    </div>
  )
}

/**
 * CSV Cleaner — a set of individually toggleable cleaning operations with a
 * before/after preview.
 */
export default function CsvCleanerTool(_props: ToolComponentProps) {
  const { fileName, table, error, loading, delimiter, loadFile, reset } = useCsvFile()
  const [options, setOptions] = useState<CleanOptions>(DEFAULT_OPTIONS)

  const result = useMemo(
    () => cleanTable(table.headers, table.rows, options),
    [table, options],
  )

  const csv = useMemo(
    () => toCsv(result.headers, result.rows, table.delimiter || delimiter),
    [result, table.delimiter, delimiter],
  )

  function update<K extends keyof CleanOptions>(key: K, value: CleanOptions[K]) {
    setOptions((current) => ({ ...current, [key]: value }))
  }

  const hasFile = table.headers.length > 0
  const previewRows = 8

  return (
    <ToolShell
      inputTitle="Cleaning options"
      outputTitle="Cleaned CSV"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <CsvFileDrop onFile={(file) => void loadFile(file, delimiter)} loading={loading} />
          <div className="flex flex-wrap items-end gap-3">
            <OptionSelect
              id="cleaner-header-case"
              label="Header casing"
              value={options.headerCase}
              onChange={(value) => update('headerCase', value as HeaderCase)}
              options={[
                { value: 'none', label: 'Leave as-is' },
                { value: 'title', label: 'Title Case (First Name)' },
                { value: 'snake', label: 'snake_case (first_name)' },
                { value: 'kebab', label: 'kebab-case (first-name)' },
              ]}
            />
            <ResetButton onClick={reset} />
          </div>

          <div className="grid grid-cols-1 gap-2 border-2 border-ink bg-card p-3 sm:grid-cols-2">
            <Toggle
              id="clean-trim"
              label="Trim whitespace"
              checked={options.trim}
              onChange={(value) => update('trim', value)}
            />
            <Toggle
              id="clean-empty-rows"
              label="Remove empty rows"
              checked={options.removeEmptyRows}
              onChange={(value) => update('removeEmptyRows', value)}
            />
            <Toggle
              id="clean-empty-cols"
              label="Remove empty columns"
              checked={options.removeEmptyColumns}
              onChange={(value) => update('removeEmptyColumns', value)}
            />
            <Toggle
              id="clean-dedupe"
              label="Remove duplicate rows"
              checked={options.deduplicate}
              onChange={(value) => update('deduplicate', value)}
            />
            <Toggle
              id="clean-dates"
              label="Normalise date formats"
              hint="Converts recognised dates to YYYY-MM-DD."
              checked={options.normaliseDates}
              onChange={(value) => update('normaliseDates', value)}
            />
            <Toggle
              id="clean-types"
              label="Convert detected types"
              hint="Strips currency/thousand separators and normalises yes/no."
              checked={options.convertTypes}
              onChange={(value) => update('convertTypes', value)}
            />
          </div>

          {fileName && <p className="hint">{fileName}</p>}
          <CsvError error={error} />
        </>
      }
      output={
        hasFile ? (
          <>
            <ul className="flex flex-col gap-1 text-xs text-ink-700">
              {result.changes.map((change) => (
                <li key={change} className="flex items-start gap-2">
                  <span aria-hidden className="mt-1 h-2 w-2 shrink-0 border border-ink bg-accent-yellow" />
                  {change}
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
              <PreviewTable
                caption={`Before — ${table.rows.length.toLocaleString()} rows`}
                headers={table.headers}
                rows={table.rows.slice(0, previewRows)}
              />
              <PreviewTable
                caption={`After — ${result.rows.length.toLocaleString()} rows`}
                headers={result.headers}
                rows={result.rows.slice(0, previewRows)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={csv} label="Copy CSV" size="sm" />
              <DownloadButton
                value={csv}
                filename="cleaned.csv"
                mime="text/csv;charset=utf-8"
                label="Download CSV"
                size="sm"
              />
            </div>

            <details className="border-2 border-ink bg-card">
              <summary className="cursor-pointer px-3 py-2 font-display text-xs font-bold uppercase tracking-wide">
                Raw CSV output
              </summary>
              <pre className="output-area max-h-64 overflow-auto whitespace-pre-wrap break-words border-0">
                {csv}
              </pre>
            </details>
          </>
        ) : (
          <EmptyState
            title="No CSV loaded"
            description="Drop a CSV file on the left, pick the cleaning operations you want and preview the result."
          />
        )
      }
    />
  )
}
