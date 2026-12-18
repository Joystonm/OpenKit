import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, withExtension } from '@/utils/download'
import { toCsv } from './csv-utils'
import { CsvError, CsvFileDrop, OptionSelect, ResetButton, Toggle, useCsvFile } from './shared'
import { buildXlsx, readXlsx, type XlsxSheet } from './xlsx-utils'

/**
 * CSV ⇄ Excel.
 *
 * Two catalogue entries share this component: one turns a CSV into a real
 * `.xlsx` workbook, the other reads a workbook back into CSV.
 */
export default function CsvExcelTool({ tool }: ToolComponentProps) {
  const isExcelToCsv = tool.id === 'excel-to-csv'

  if (isExcelToCsv) {
    return <ExcelToCsv />
  }
  return <CsvToExcel />
}

function CsvToExcel() {
  const { fileName, table, error, loading, delimiter, loadFile, reset } = useCsvFile()
  const [sheetName, setSheetName] = useState('Sheet1')
  const [buildError, setBuildError] = useState<string | null>(null)
  const [building, setBuilding] = useState(false)

  async function downloadWorkbook() {
    setBuildError(null)
    setBuilding(true)
    try {
      const blob = await buildXlsx(sheetName || 'Sheet1', table.headers, table.rows)
      const base = fileName ? withExtension(fileName, 'xlsx') : 'data.xlsx'
      downloadBlob(blob, base)
    } catch (caught) {
      setBuildError(caught instanceof Error ? caught.message : 'Could not build the workbook.')
    } finally {
      setBuilding(false)
    }
  }

  const csv = useMemo(() => toCsv(table.headers, table.rows, table.delimiter), [table])

  const hasFile = table.headers.length > 0

  return (
    <ToolShell
      inputTitle="CSV file"
      outputTitle="Excel workbook"
      inputAccent="mint"
      outputAccent="blue"
      input={
        <>
          <CsvFileDrop onFile={(file) => void loadFile(file, delimiter)} loading={loading} />
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[180px]">
              <label className="label" htmlFor="excel-sheet-name">
                Sheet name
              </label>
              <input
                id="excel-sheet-name"
                className="input"
                value={sheetName}
                maxLength={31}
                onChange={(event) => setSheetName(event.target.value)}
              />
            </div>
            <ResetButton onClick={reset} />
          </div>
          {fileName && <p className="hint">{fileName}</p>}
          <CsvError error={error} />
        </>
      }
      output={
        hasFile ? (
          <>
            <div className="flex flex-wrap gap-2">
              <span className="chip chip-mint">{table.rows.length.toLocaleString()} rows</span>
              <span className="chip chip-blue">{table.headers.length} columns</span>
            </div>

            <p className="hint">
              A genuine Office Open XML workbook is generated locally — numbers stay numbers and
              the header row is frozen and bolded.
            </p>

            <Button variant="primary" onClick={() => void downloadWorkbook()} disabled={building}>
              {building ? 'Building workbook…' : 'Download .xlsx'}
            </Button>

            {buildError && <ErrorState title="Could not build the workbook" message={buildError} />}

            <div className="max-h-[420px] overflow-auto border-2 border-ink bg-card">
              <table className="w-full min-w-max border-collapse text-left font-mono text-[12px]">
                <thead className="sticky top-0 bg-accent-mint">
                  <tr>
                    {table.headers.map((header, index) => (
                      <th
                        key={index}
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
                      {row.map((cell, cellIndex) => (
                        <td
                          key={cellIndex}
                          className="max-w-[240px] truncate border-b border-r border-ink-200 px-2 py-1"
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
            {table.rows.length > 100 && (
              <p className="hint">Showing the first 100 rows of {table.rows.length.toLocaleString()}.</p>
            )}

            <CopyButton value={csv} label="Copy source CSV" size="sm" />
          </>
        ) : (
          <EmptyState
            title="No CSV loaded"
            description="Drop a CSV file on the left to turn it into a real Excel workbook."
          />
        )
      }
    />
  )
}

function ExcelToCsv() {
  const [fileName, setFileName] = useState('')
  const [sheets, setSheets] = useState<XlsxSheet[]>([])
  const [activeSheet, setActiveSheet] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [includeHeader, setIncludeHeader] = useState(true)
  const [delimiter, setDelimiter] = useState(',')

  async function handleFile(file: File) {
    setLoading(true)
    setError(null)
    try {
      const parsed = await readXlsx(file)
      setSheets(parsed)
      setActiveSheet(0)
      setFileName(file.name)
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not read that workbook. It may not be a valid .xlsx file.',
      )
      setSheets([])
    } finally {
      setLoading(false)
    }
  }

  const sheet = sheets[activeSheet]
  const csv = useMemo(() => {
    if (!sheet) return ''
    const rows = sheet.rows.filter((row) => row.length > 0)
    if (rows.length === 0) return ''
    if (!includeHeader) return toCsv(rows[0].map((_, index) => `Column ${index + 1}`), rows, delimiter)
    return toCsv(rows[0], rows.slice(1), delimiter)
  }, [sheet, includeHeader, delimiter])

  return (
    <ToolShell
      inputTitle="Excel file"
      outputTitle="CSV"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <CsvFileDrop
            onFile={(file) => void handleFile(file)}
            loading={loading}
            label="Drop an .xlsx file here"
            hint="or click to browse — Excel workbooks only"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          />

          {sheets.length > 1 && (
            <OptionSelect
              id="excel-sheet"
              label="Sheet"
              value={String(activeSheet)}
              onChange={(value) => setActiveSheet(Number(value))}
              options={sheets.map((item, index) => ({ value: String(index), label: item.name }))}
            />
          )}

          <div className="border-2 border-ink bg-card p-3">
            <Toggle
              id="excel-header"
              label="Treat the first row as the header"
              checked={includeHeader}
              onChange={setIncludeHeader}
            />
          </div>

          <OptionSelect
            id="excel-delimiter"
            label="CSV delimiter"
            value={delimiter}
            onChange={(value) => setDelimiter(value)}
            options={[
              { value: ',', label: 'Comma  ,' },
              { value: ';', label: 'Semicolon  ;' },
              { value: '\t', label: 'Tab' },
              { value: '|', label: 'Pipe  |' },
            ]}
          />

          <Button
            variant="secondary"
            onClick={() => {
              setSheets([])
              setFileName('')
              setError(null)
            }}
          >
            Reset
          </Button>

          {fileName && <p className="hint">{fileName}</p>}
          {error && <ErrorState title="Could not read that workbook" message={error} />}
        </>
      }
      output={
        sheet ? (
          <>
            <div className="flex flex-wrap gap-2">
              <span className="chip chip-blue">{sheet.name}</span>
              <span className="chip chip-mint">{sheet.rows.length.toLocaleString()} rows</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={csv} label="Copy CSV" size="sm" />
              <DownloadButton
                value={csv}
                filename={fileName ? withExtension(fileName, 'csv') : 'sheet.csv'}
                mime="text/csv;charset=utf-8"
                label="Download CSV"
                size="sm"
              />
            </div>

            <div className="max-h-[460px] overflow-auto border-2 border-ink bg-card">
              <table className="w-full min-w-max border-collapse text-left font-mono text-[12px]">
                <tbody>
                  {sheet.rows.slice(0, 200).map((row, rowIndex) => (
                    <tr key={rowIndex} className={rowIndex % 2 === 1 ? 'bg-paper' : 'bg-card'}>
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1 text-right text-ink-400">
                        {rowIndex + 1}
                      </td>
                      {row.map((cell, cellIndex) => (
                        <td
                          key={cellIndex}
                          className="max-w-[240px] truncate border-b border-r border-ink-200 px-2 py-1"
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
            {sheet.rows.length > 200 && (
              <p className="hint">Showing the first 200 rows of {sheet.rows.length.toLocaleString()}.</p>
            )}
          </>
        ) : (
          <EmptyState
            title="No workbook loaded"
            description="Drop an .xlsx file on the left. Shared strings, inline strings, numbers, booleans and dates are all handled."
          />
        )
      }
    />
  )
}
