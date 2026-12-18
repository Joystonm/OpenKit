import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { toCsv } from './csv-utils'
import { CsvError, CsvFileDrop, ResetButton, Toggle, useCsvFile } from './shared'

/** Rows analysed for near-duplicates before the tool stops. */
const MAX_ANALYSED_ROWS = 20000

interface ExactGroup {
  /** Row numbers in the original file (1-based). */
  rows: number[]
  values: string[]
}

interface NearGroup {
  rows: number[]
  column: string
  columnIndex: number
}

/**
 * Duplicate Row Finder — exact duplicate rows plus near-duplicates that
 * differ in exactly one column.
 */
export default function DuplicateRowFinderTool(_props: ToolComponentProps) {
  const { fileName, table, error, loading, delimiter, loadFile, reset } = useCsvFile()
  const [includeNear, setIncludeNear] = useState(true)
  const [removeDuplicates, setRemoveDuplicates] = useState(false)
  const [caseSensitive, setCaseSensitive] = useState(false)

  const analysed = useMemo(() => table.rows.slice(0, MAX_ANALYSED_ROWS), [table.rows])
  const wasTruncated = table.rows.length > MAX_ANALYSED_ROWS

  const { exact, near } = useMemo(() => {
    const exactGroups: ExactGroup[] = []
    const nearGroups: NearGroup[] = []

    const normalise = (value: string) => (caseSensitive ? value : value.toLowerCase())

    // --- exact duplicates -------------------------------------------------
    const exactMap = new Map<string, number[]>()
    analysed.forEach((row, index) => {
      const key = row.map(normalise).join('\u0000')
      const list = exactMap.get(key)
      if (list) list.push(index)
      else exactMap.set(key, [index])
    })
    for (const list of exactMap.values()) {
      if (list.length > 1) {
        exactGroups.push({
          rows: list.map((index) => index + 1),
          values: analysed[list[0]],
        })
      }
    }

    // --- near duplicates (identical in every column but one) --------------
    if (includeNear) {
      const columnCount = table.headers.length
      for (let column = 0; column < columnCount; column += 1) {
        const map = new Map<string, number[]>()
        analysed.forEach((row, index) => {
          const key = row
            .map((cell, cellIndex) => (cellIndex === column ? '\u0000' : normalise(cell)))
            .join('\u0001')
          const list = map.get(key)
          if (list) list.push(index)
          else map.set(key, [index])
        })

        for (const list of map.values()) {
          if (list.length < 2) continue
          const reference = analysed[list[0]]
          const differing = list.filter((index) => {
            const row = analysed[index]
            let differences = 0
            for (let cellIndex = 0; cellIndex < columnCount; cellIndex += 1) {
              if (normalise(row[cellIndex] ?? '') !== normalise(reference[cellIndex] ?? '')) {
                differences += 1
              }
            }
            return differences === 1
          })
          if (differing.length > 1) {
            nearGroups.push({
              rows: differing.map((index) => index + 1),
              column: table.headers[column] ?? `Column ${column + 1}`,
              columnIndex: column,
            })
          }
        }
      }
    }

    return { exact: exactGroups, near: nearGroups }
  }, [analysed, table.headers, includeNear, caseSensitive])

  const duplicateRowNumbers = useMemo(() => {
    const numbers = new Set<number>()
    for (const group of exact) for (const row of group.rows) numbers.add(row)
    return numbers
  }, [exact])

  const deduplicatedCsv = useMemo(() => {
    const kept = table.rows.filter((_, index) => !duplicateRowNumbers.has(index + 1))
    return toCsv(table.headers, kept, table.delimiter)
  }, [table, duplicateRowNumbers])

  const report = useMemo(() => {
    const lines: string[] = []
    lines.push(`Exact duplicate groups: ${exact.length}`)
    for (const group of exact) {
      lines.push(`  Rows ${group.rows.join(', ')} (${group.rows.length} copies)`)
      lines.push(`    ${group.values.join(' | ')}`)
    }
    lines.push('')
    lines.push(`Near-duplicate groups: ${near.length}`)
    for (const group of near) {
      lines.push(`  Rows ${group.rows.join(', ')} differ only in "${group.column}"`)
    }
    return lines.join('\n')
  }, [exact, near])

  const hasFile = table.headers.length > 0

  return (
    <ToolShell
      inputTitle="CSV file"
      outputTitle="Duplicates"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <CsvFileDrop onFile={(file) => void loadFile(file, delimiter)} loading={loading} />
          <div className="grid grid-cols-1 gap-2 border-2 border-ink bg-card p-3">
            <Toggle
              id="dup-near"
              label="Also find near-duplicates"
              hint="Rows that are identical in every column except one."
              checked={includeNear}
              onChange={setIncludeNear}
            />
            <Toggle
              id="dup-case"
              label="Case sensitive comparison"
              checked={caseSensitive}
              onChange={setCaseSensitive}
            />
            <Toggle
              id="dup-remove"
              label="Offer a CSV with duplicates removed"
              checked={removeDuplicates}
              onChange={setRemoveDuplicates}
            />
          </div>
          <ResetButton onClick={reset} />
          {fileName && <p className="hint">{fileName}</p>}
          <CsvError error={error} />
        </>
      }
      output={
        hasFile ? (
          <>
            <div className="flex flex-wrap gap-2">
              <span className="chip chip-coral">{exact.length} exact group(s)</span>
              <span className="chip chip-yellow">{near.length} near-duplicate group(s)</span>
              <span className="chip chip-mint">
                {duplicateRowNumbers.size.toLocaleString()} duplicate row(s)
              </span>
            </div>

            {wasTruncated && (
              <p className="hint">
                Large file: only the first {MAX_ANALYSED_ROWS.toLocaleString()} rows were analysed
                ({table.rows.length.toLocaleString()} rows in total).
              </p>
            )}

            <section className="min-w-0">
              <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                Exact duplicates
              </h3>
              {exact.length === 0 ? (
                <p className="hint">No exact duplicate rows found.</p>
              ) : (
                <div className="max-h-64 overflow-auto border-2 border-ink bg-card">
                  <table className="w-full min-w-max border-collapse text-left font-mono text-[11px]">
                    <thead className="bg-accent-coral">
                      <tr>
                        <th className="border-b-2 border-r-2 border-ink px-2 py-1 font-display text-[10px] uppercase">
                          Rows
                        </th>
                        <th className="border-b-2 border-r-2 border-ink px-2 py-1 font-display text-[10px] uppercase">
                          Copies
                        </th>
                        <th className="border-b-2 border-ink px-2 py-1 font-display text-[10px] uppercase">
                          Value
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {exact.slice(0, 100).map((group, index) => (
                        <tr key={index}>
                          <td className="border-b border-r-2 border-ink-200 px-2 py-1">
                            {group.rows.join(', ')}
                          </td>
                          <td className="border-b border-r-2 border-ink-200 px-2 py-1">
                            {group.rows.length}
                          </td>
                          <td
                            className="max-w-[380px] truncate border-b border-ink-200 px-2 py-1"
                            title={group.values.join(' | ')}
                          >
                            {group.values.join(' | ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {exact.length > 100 && <p className="hint">Showing the first 100 groups.</p>}
            </section>

            {includeNear && (
              <section className="min-w-0">
                <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Near-duplicates
                </h3>
                {near.length === 0 ? (
                  <p className="hint">No near-duplicate rows found.</p>
                ) : (
                  <div className="max-h-64 overflow-auto border-2 border-ink bg-card">
                    <table className="w-full min-w-max border-collapse text-left font-mono text-[11px]">
                      <thead className="bg-accent-yellow">
                        <tr>
                          <th className="border-b-2 border-r-2 border-ink px-2 py-1 font-display text-[10px] uppercase">
                            Rows
                          </th>
                          <th className="border-b-2 border-r-2 border-ink px-2 py-1 font-display text-[10px] uppercase">
                            Copies
                          </th>
                          <th className="border-b-2 border-ink px-2 py-1 font-display text-[10px] uppercase">
                            Differs in
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {near.slice(0, 100).map((group, index) => (
                          <tr key={index}>
                            <td className="border-b border-r-2 border-ink-200 px-2 py-1">
                              {group.rows.join(', ')}
                            </td>
                            <td className="border-b border-r-2 border-ink-200 px-2 py-1">
                              {group.rows.length}
                            </td>
                            <td className="border-b border-ink-200 px-2 py-1">{group.column}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {near.length > 100 && <p className="hint">Showing the first 100 groups.</p>}
              </section>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={report} label="Copy report" size="sm" />
              {removeDuplicates && (
                <DownloadButton
                  value={deduplicatedCsv}
                  filename="deduplicated.csv"
                  mime="text/csv;charset=utf-8"
                  label="Download deduplicated CSV"
                  size="sm"
                />
              )}
            </div>
          </>
        ) : (
          <EmptyState
            title="No CSV loaded"
            description="Drop a CSV file on the left to find exact and near-duplicate rows."
          />
        )
      }
    />
  )
}
