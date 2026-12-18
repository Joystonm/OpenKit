import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { CsvError, CsvFileDrop, ResetButton, Toggle, useCsvFile } from './shared'

/** Tokens that spreadsheets use to mean "no value". */
const NULLISH = new Set(['na', 'n/a', 'null', 'nil', 'none', 'nan', 'undefined', '-', '?'])

interface ColumnStats {
  index: number
  name: string
  total: number
  filled: number
  empty: number
  nullish: number
  zero: number
  /** Percentage of cells that hold a real value. */
  fillRate: number
}

const BAR_SEGMENTS = [
  { key: 'filled' as const, label: 'Filled', className: 'bg-accent-mint' },
  { key: 'zero' as const, label: 'Zero', className: 'bg-accent-blue' },
  { key: 'nullish' as const, label: 'NA / NULL', className: 'bg-accent-yellow' },
  { key: 'empty' as const, label: 'Empty', className: 'bg-accent-coral' },
]

/**
 * Missing Value Analyzer — per-column counts of empty, zero and NA/NULL
 * values with fill-rate bars.
 */
export default function MissingValueAnalyzerTool(_props: ToolComponentProps) {
  const { fileName, table, error, loading, delimiter, loadFile, reset } = useCsvFile()
  const [countZeroAsMissing, setCountZeroAsMissing] = useState(false)
  const [caseSensitiveTokens, setCaseSensitiveTokens] = useState(false)

  const stats = useMemo<ColumnStats[]>(() => {
    const total = table.rows.length
    return table.headers.map((name, index) => {
      let filled = 0
      let empty = 0
      let nullish = 0
      let zero = 0

      for (const row of table.rows) {
        const raw = (row[index] ?? '').trim()
        if (raw === '') {
          empty += 1
          continue
        }
        const token = caseSensitiveTokens ? raw : raw.toLowerCase()
        if (NULLISH.has(token)) {
          nullish += 1
          continue
        }
        if (raw === '0' || raw === '0.0' || raw === '0,00') {
          zero += 1
          continue
        }
        filled += 1
      }

      const missing = empty + nullish + (countZeroAsMissing ? zero : 0)
      return {
        index,
        name,
        total,
        filled,
        empty,
        nullish,
        zero,
        fillRate: total === 0 ? 0 : ((total - missing) / total) * 100,
      }
    })
  }, [table, countZeroAsMissing, caseSensitiveTokens])

  const summary = useMemo(() => {
    const overall =
      stats.length === 0
        ? 0
        : stats.reduce((total, column) => total + column.fillRate, 0) / stats.length
    const worst = [...stats].sort((a, b) => a.fillRate - b.fillRate)[0]
    return { overall, worst }
  }, [stats])

  const report = useMemo(() => {
    const lines: string[] = ['Column,Total,Filled,Empty,NA/NULL,Zero,Fill rate %']
    for (const column of stats) {
      lines.push(
        [
          `"${column.name.replace(/"/g, '""')}"`,
          column.total,
          column.filled,
          column.empty,
          column.nullish,
          column.zero,
          column.fillRate.toFixed(1),
        ].join(','),
      )
    }
    return lines.join('\n')
  }, [stats])

  const hasFile = table.headers.length > 0

  return (
    <ToolShell
      inputTitle="CSV file"
      outputTitle="Column analysis"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <CsvFileDrop onFile={(file) => void loadFile(file, delimiter)} loading={loading} />
          <div className="grid grid-cols-1 gap-2 border-2 border-ink bg-card p-3">
            <Toggle
              id="missing-zero"
              label="Count zero as missing"
              checked={countZeroAsMissing}
              onChange={setCountZeroAsMissing}
            />
            <Toggle
              id="missing-case"
              label="Match NA / NULL tokens case-sensitively"
              checked={caseSensitiveTokens}
              onChange={setCaseSensitiveTokens}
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
              <span className="chip chip-mint">{summary.overall.toFixed(1)}% overall fill</span>
              {summary.worst && (
                <span className="chip chip-coral">
                  sparsest: {summary.worst.name} ({summary.worst.fillRate.toFixed(1)}%)
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-3 text-[11px] text-ink-600">
              {BAR_SEGMENTS.map((segment) => (
                <span key={segment.key} className="flex items-center gap-1.5">
                  <span className={`inline-block h-3 w-4 border border-ink ${segment.className}`} />
                  {segment.label}
                </span>
              ))}
            </div>

            <div className="max-h-[520px] overflow-auto border-2 border-ink bg-card">
              <table className="w-full min-w-max border-collapse text-left font-mono text-[12px]">
                <thead className="sticky top-0 bg-accent-blue">
                  <tr>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[10px] uppercase">
                      Column
                    </th>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 text-right font-display text-[10px] uppercase">
                      Total
                    </th>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 text-right font-display text-[10px] uppercase">
                      Empty
                    </th>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 text-right font-display text-[10px] uppercase">
                      NA/NULL
                    </th>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 text-right font-display text-[10px] uppercase">
                      Zero
                    </th>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[10px] uppercase">
                      Fill rate
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {stats.map((column) => {
                    const percent = (value: number) =>
                      column.total === 0 ? 0 : (value / column.total) * 100
                    const segments = [
                      { key: 'filled' as const, value: column.filled },
                      { key: 'zero' as const, value: column.zero },
                      { key: 'nullish' as const, value: column.nullish },
                      { key: 'empty' as const, value: column.empty },
                    ]
                    return (
                      <tr key={column.index} className={column.index % 2 === 1 ? 'bg-paper' : 'bg-card'}>
                        <td className="border-b border-r-2 border-ink-200 px-2 py-1.5 font-sans font-bold">
                          {column.name}
                        </td>
                        <td className="border-b border-r-2 border-ink-200 px-2 py-1.5 text-right">
                          {column.total}
                        </td>
                        <td className="border-b border-r-2 border-ink-200 px-2 py-1.5 text-right">
                          {column.empty}
                        </td>
                        <td className="border-b border-r-2 border-ink-200 px-2 py-1.5 text-right">
                          {column.nullish}
                        </td>
                        <td className="border-b border-r-2 border-ink-200 px-2 py-1.5 text-right">
                          {column.zero}
                        </td>
                        <td className="border-b border-ink-200 px-2 py-1.5">
                          <div className="flex items-center gap-2">
                            <div className="flex h-4 w-full min-w-[120px] border border-ink bg-card">
                              {segments.map((segment) => {
                                const style = BAR_SEGMENTS.find((item) => item.key === segment.key)
                                const width = percent(segment.value)
                                if (width <= 0) return null
                                return (
                                  <span
                                    key={segment.key}
                                    className={style?.className}
                                    style={{ width: `${width}%` }}
                                    title={`${style?.label}: ${segment.value}`}
                                  />
                                )
                              })}
                            </div>
                            <span className="w-14 shrink-0 text-right">
                              {column.fillRate.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={report} label="Copy report" size="sm" />
              <DownloadButton
                value={report}
                filename="missing-values.csv"
                mime="text/csv;charset=utf-8"
                label="Download report"
                size="sm"
              />
            </div>
          </>
        ) : (
          <EmptyState
            title="No CSV loaded"
            description="Drop a CSV file on the left to see how complete each column is."
          />
        )
      }
    />
  )
}
