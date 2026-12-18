/**
 * CSV tools: column statistics, pivot table and transpose.
 *
 * All three read a CSV document (pasted or dropped) and work on the parsed
 * table. The file is read in the browser and never uploaded.
 */
import { useId, useMemo, useState } from 'react'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  buildPivot,
  computeColumnStats,
  toCsv,
  transposeTable,
  type PivotAggregate,
} from './csv-utils'
import {
  OptionSelect,
  ResetButton,
  TablePreview,
  TableSummary,
  TextFileDrop,
  Toggle,
  useCsvBuffer,
} from './shared'

/** The delimiter options offered in the UI. */
const DELIMITER_OPTIONS = [
  { value: ',', label: 'Comma  ,' },
  { value: ';', label: 'Semicolon  ;' },
  { value: '\t', label: 'Tab' },
  { value: '|', label: 'Pipe  |' },
]

/* -------------------------------------------------------------------------- */
/* CSV column statistics                                                       */
/* -------------------------------------------------------------------------- */

function CsvColumnStatistics() {
  const buffer = useCsvBuffer()
  const id = useId()

  const stats = useMemo(
    () => computeColumnStats(buffer.table.headers, buffer.table.rows),
    [buffer.table],
  )

  const numericColumns = useMemo(
    () => stats.filter((stat) => stat.numeric).length,
    [stats],
  )

  const missingTotal = useMemo(
    () => stats.reduce((sum, stat) => sum + stat.missing, 0),
    [stats],
  )

  const output = useMemo(() => {
    if (stats.length === 0) return ''
    const lines = stats.map((stat) =>
      [
        stat.name,
        stat.count,
        stat.missing,
        stat.unique,
        stat.min,
        stat.max,
        stat.mean === null ? '' : stat.mean,
        stat.median === null ? '' : stat.median,
        stat.mode,
      ].join('\t'),
    )
    return ['column\tcount\tmissing\tunique\tmin\tmax\tmean\tmedian\tmode', ...lines].join('\n')
  }, [stats])

  return (
    <ToolShell
      inputTitle="CSV data"
      outputTitle="Column statistics"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[150px]">
            <label className="label" htmlFor={`${id}-delimiter`}>
              Delimiter
            </label>
            <select
              id={`${id}-delimiter`}
              className="select"
              value={buffer.delimiter}
              onChange={(event) => {
                const next = event.target.value
                buffer.setDelimiter(next)
                if (buffer.text) buffer.applyText(buffer.text, next)
              }}
            >
              {DELIMITER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <ResetButton onClick={buffer.reset} />
        </div>
      }
      input={
        <>
          <TextFileDrop
            onFile={(file) => void buffer.loadFile(file, buffer.delimiter)}
            loading={buffer.loading}
            accept=".csv,.tsv,.txt,text/csv"
            label="Drop a CSV file here"
            hint="or click to browse — .csv, .tsv, .txt"
          />
          <ToolTextArea
            id={`${id}-text`}
            label="CSV data"
            value={buffer.text}
            onChange={buffer.setText}
            rows={10}
            placeholder={'name,score\nAda,9\nGrace,10'}
          />
          {buffer.text && (
            <button
              type="button"
              className="btn btn-sm btn-secondary self-start"
              onClick={() => buffer.applyText(buffer.text, buffer.delimiter)}
            >
              Re-parse as {DELIMITER_OPTIONS.find((o) => o.value === buffer.delimiter)?.label}
            </button>
          )}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Columns" value={buffer.table.headers.length} tone="yellow" />
            <StatBox label="Rows" value={buffer.table.rows.length.toLocaleString()} tone="blue" />
            <StatBox label="Numeric columns" value={numericColumns} tone="mint" />
            <StatBox label="Missing values" value={missingTotal.toLocaleString()} tone="coral" />
          </StatRow>
          {buffer.error && <ErrorState title="Could not read that CSV" message={buffer.error} />}
          {buffer.table.headers.length > 0 && (
            <div className="max-h-[320px] overflow-auto border-2 border-ink">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-accent-yellow">
                  <tr>
                    {['Column', 'Count', 'Missing', 'Unique', 'Min', 'Max', 'Mean', 'Median', 'Mode'].map(
                      (heading) => (
                        <th
                          key={heading}
                          scope="col"
                          className="border-b-2 border-r border-ink px-2 py-1.5 font-display uppercase last:border-r-0"
                        >
                          {heading}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {stats.map((stat) => (
                    <tr key={stat.name} className="even:bg-paper">
                      <th scope="row" className="border-b border-r border-ink-200 px-2 py-1 text-left font-mono font-normal">
                        {stat.name}
                      </th>
                      <td className="border-b border-r border-ink-200 px-2 py-1 font-mono">{stat.count}</td>
                      <td className="border-b border-r border-ink-200 px-2 py-1 font-mono">{stat.missing}</td>
                      <td className="border-b border-r border-ink-200 px-2 py-1 font-mono">{stat.unique}</td>
                      <td className="border-b border-r border-ink-200 px-2 py-1 font-mono">{stat.min}</td>
                      <td className="border-b border-r border-ink-200 px-2 py-1 font-mono">{stat.max}</td>
                      <td className="border-b border-r border-ink-200 px-2 py-1 font-mono">
                        {stat.mean === null ? '—' : stat.mean}
                      </td>
                      <td className="border-b border-r border-ink-200 px-2 py-1 font-mono">
                        {stat.median === null ? '—' : stat.median}
                      </td>
                      <td className="border-b border-ink-200 px-2 py-1 font-mono">{stat.mode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div aria-live="polite">
            <ToolOutput
              value={output}
              downloadName="column-statistics.tsv"
              mime="text/tab-separated-values"
              emptyMessage="Statistics appear here once you load a CSV."
            />
          </div>
        </>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/* CSV pivot table                                                             */
/* -------------------------------------------------------------------------- */

function CsvPivotTable() {
  const buffer = useCsvBuffer()
  const [rowField, setRowField] = useState('')
  const [columnField, setColumnField] = useState('')
  const [valueField, setValueField] = useState('')
  const [aggregate, setAggregate] = useState<PivotAggregate>('sum')
  const id = useId()

  const headers = buffer.table.headers

  const activeRow = headers.includes(rowField) ? rowField : (headers[0] ?? '')
  const activeColumn = headers.includes(columnField) ? columnField : (headers[1] ?? '')
  const activeValue = headers.includes(valueField) ? valueField : (headers[2] ?? '')

  const pivot = useMemo(() => {
    if (headers.length === 0) return null
    return buildPivot(headers, buffer.table.rows, {
      rowField: activeRow,
      columnField: activeColumn,
      valueField: activeValue,
      aggregate,
    })
  }, [headers, buffer.table.rows, activeRow, activeColumn, activeValue, aggregate])

  const output = useMemo(() => {
    if (!pivot || pivot.headers.length === 0) return ''
    return toCsv(pivot.headers, pivot.rows)
  }, [pivot])

  return (
    <ToolShell
      inputTitle="CSV data"
      outputTitle="Pivot table"
      inputAccent="coral"
      outputAccent="yellow"
      settings={
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[140px]">
            <OptionSelect
              id={`${id}-row`}
              label="Rows"
              value={activeRow}
              onChange={setRowField}
              options={headers.map((header) => ({ value: header, label: header }))}
            />
          </div>
          <div className="min-w-[140px]">
            <OptionSelect
              id={`${id}-column`}
              label="Columns"
              value={activeColumn}
              onChange={setColumnField}
              options={headers.map((header) => ({ value: header, label: header }))}
            />
          </div>
          <div className="min-w-[140px]">
            <OptionSelect
              id={`${id}-value`}
              label="Values"
              value={activeValue}
              onChange={setValueField}
              options={headers.map((header) => ({ value: header, label: header }))}
            />
          </div>
          <div className="min-w-[140px]">
            <OptionSelect
              id={`${id}-aggregate`}
              label="Aggregate"
              value={aggregate}
              onChange={(value) =>
                setAggregate(
                  value === 'count' || value === 'average' || value === 'min' || value === 'max'
                    ? value
                    : 'sum',
                )
              }
              options={[
                { value: 'sum', label: 'Sum' },
                { value: 'count', label: 'Count' },
                { value: 'average', label: 'Average' },
                { value: 'min', label: 'Minimum' },
                { value: 'max', label: 'Maximum' },
              ]}
            />
          </div>
          <ResetButton onClick={buffer.reset} />
        </div>
      }
      input={
        <>
          <TextFileDrop
            onFile={(file) => void buffer.loadFile(file, buffer.delimiter)}
            loading={buffer.loading}
            accept=".csv,.tsv,.txt,text/csv"
            label="Drop a CSV file here"
            hint="or click to browse — .csv, .tsv, .txt"
          />
          <ToolTextArea
            id={`${id}-text`}
            label="CSV data"
            value={buffer.text}
            onChange={buffer.setText}
            rows={10}
            placeholder={'region,quarter,amount\nNorth,Q1,10\nNorth,Q2,20\nSouth,Q1,5'}
          />
          {buffer.text && <TableSummary headers={buffer.table.headers} rows={buffer.table.rows} />}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Pivot rows" value={pivot?.rows.length ?? 0} tone="coral" />
            <StatBox label="Pivot columns" value={Math.max(0, (pivot?.headers.length ?? 1) - 1)} tone="blue" />
            <StatBox label="Filled cells" value={pivot?.cells ?? 0} tone="mint" />
            <StatBox label="Rows skipped" value={pivot?.skipped ?? 0} tone="neutral" />
          </StatRow>
          {buffer.error && <ErrorState title="Could not read that CSV" message={buffer.error} />}
          {pivot && pivot.headers.length > 0 && (
            <TablePreview headers={pivot.headers} rows={pivot.rows} maxRows={100} />
          )}
          <div aria-live="polite">
            <ToolOutput
              value={output}
              downloadName="pivot.csv"
              mime="text/csv"
              emptyMessage="The pivot table appears here once you load a CSV."
            />
          </div>
        </>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/* CSV transpose                                                               */
/* -------------------------------------------------------------------------- */

function CsvTranspose() {
  const buffer = useCsvBuffer()
  const [firstRowIsHeader, setFirstRowIsHeader] = useState(true)
  const id = useId()

  const transposed = useMemo(
    () => transposeTable(buffer.table.headers, buffer.table.rows, firstRowIsHeader),
    [buffer.table, firstRowIsHeader],
  )

  const output = useMemo(() => {
    if (transposed.headers.length === 0) return ''
    return toCsv(transposed.headers, transposed.rows)
  }, [transposed])

  return (
    <ToolShell
      inputTitle="CSV data"
      outputTitle="Transposed table"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-3">
          <Toggle
            id={`${id}-header`}
            label="First row is a header"
            checked={firstRowIsHeader}
            onChange={setFirstRowIsHeader}
            hint="Turn it off to transpose every row, including the header."
          />
          <ResetButton onClick={buffer.reset} />
        </div>
      }
      input={
        <>
          <TextFileDrop
            onFile={(file) => void buffer.loadFile(file, buffer.delimiter)}
            loading={buffer.loading}
            accept=".csv,.tsv,.txt,text/csv"
            label="Drop a CSV file here"
            hint="or click to browse — .csv, .tsv, .txt"
          />
          <ToolTextArea
            id={`${id}-text`}
            label="CSV data"
            value={buffer.text}
            onChange={buffer.setText}
            rows={10}
            placeholder={'name,age\nAda,36\nGrace,45'}
          />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox
              label="Before"
              value={`${buffer.table.rows.length} × ${buffer.table.headers.length}`}
              tone="blue"
              hint="rows × columns"
            />
            <StatBox
              label="After"
              value={`${transposed.rows.length} × ${transposed.headers.length}`}
              tone="mint"
              hint="rows × columns"
            />
          </StatRow>
          {buffer.error && <ErrorState title="Could not read that CSV" message={buffer.error} />}
          {transposed.headers.length > 0 && (
            <TablePreview headers={transposed.headers} rows={transposed.rows} maxRows={100} />
          )}
          <div aria-live="polite">
            <ToolOutput
              value={output}
              downloadName="transposed.csv"
              mime="text/csv"
              emptyMessage="The transposed table appears here once you load a CSV."
            />
          </div>
        </>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */

export default function CsvTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'data-csv-column-statistics':
      return <CsvColumnStatistics />
    case 'data-csv-pivot-table':
      return <CsvPivotTable />
    case 'data-csv-transpose':
      return <CsvTranspose />
    default:
      return <CsvColumnStatistics />
  }
}
