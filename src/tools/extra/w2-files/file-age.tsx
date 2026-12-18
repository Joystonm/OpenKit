import { useMemo, useState } from 'react'
import { CalendarClock } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { fileAgeReport } from './lib-age'
import { formatBytes } from '@/utils/download'
import { KeyValueList, Mono, Pill } from './w2-files-ui'

/** Format a `datetime-local` value as `YYYY-MM-DDTHH:mm` in local time. */
function toLocalInputValue(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

function parseLocalInput(value: string): Date | null {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/**
 * File Age Calculator — how old is a file, and what has it been costing?
 *
 * Everything is computed locally from the date you type in.
 */
export default function FileAgeTool({ tool }: ToolComponentProps) {
  const [modified, setModified] = useState(() => toLocalInputValue(new Date()))
  const [reference, setReference] = useState(() => toLocalInputValue(new Date()))
  const [size, setSize] = useState('')

  const report = useMemo(() => {
    const from = parseLocalInput(modified)
    const to = parseLocalInput(reference)
    if (!from || !to) return null

    const bytes = size.trim() ? Number(size.replace(/[^0-9.]/g, '')) : null
    return fileAgeReport(from, to, Number.isFinite(bytes as number) ? bytes : null)
  }, [modified, reference, size])

  const summary = useMemo(() => {
    if (!report) return ''
    return [
      `Last modified: ${report.modifiedAt.toLocaleString()}`,
      `Measured against: ${report.referenceAt.toLocaleString()}`,
      `Age: ${report.age.years} years, ${report.age.months} months, ${report.age.days} days`,
      `Total: ${report.age.totalDays} days (${report.age.totalMonths} months, ${report.age.totalYears} years)`,
      `Label: ${report.lastModified}`,
      report.sizeBytes !== null ? `Size: ${formatBytes(report.sizeBytes)}` : '',
      report.storageDayBytes !== null
        ? `Storage held: ${formatBytes(report.storageDayBytes)} over the file's life`
        : '',
    ]
      .filter(Boolean)
      .join('\n')
  }, [report])

  const isFuture = report ? report.age.totalDays < 0 : false

  return (
    <ToolShell
      inputTitle="File details"
      outputTitle="Age"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <div className="flex flex-col gap-3">
          <ToolInput
            id="age-modified"
            label="Last modified date"
            type="datetime-local"
            value={modified}
            onChange={setModified}
            hint="The timestamp shown by the file system."
          />

          <ToolInput
            id="age-reference"
            label="Measure against"
            type="datetime-local"
            value={reference}
            onChange={setReference}
            hint="Defaults to now — change it to age a file relative to another moment."
          />

          <ToolInput
            id="age-size"
            label="File size in bytes (optional)"
            type="text"
            value={size}
            onChange={setSize}
            placeholder="1048576"
            hint="Used to work out how much space the file has been holding onto."
          />

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const now = new Date()
              setModified(toLocalInputValue(now))
              setReference(toLocalInputValue(now))
              setSize('')
            }}
          >
            Reset to now
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {!report ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              {tool.name} needs a valid date on the left.
            </div>
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Total age"
                  value={`${report.age.totalDays} d`}
                  tone="yellow"
                  hint={report.label}
                />
                <StatBox
                  label="Calendar age"
                  value={`${report.age.years}y ${report.age.months}m ${report.age.days}d`}
                  tone="blue"
                />
                <StatBox
                  label="Months"
                  value={report.age.totalMonths}
                  tone="neutral"
                  hint={`${report.age.totalYears} whole years`}
                />
                <StatBox
                  label="Hours"
                  value={report.age.totalHours.toLocaleString()}
                  tone="mint"
                />
              </StatRow>

              {isFuture && (
                <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-sm">
                  The modified date is after the reference date, so the file appears to come from
                  the future. Check the year you entered.
                </p>
              )}

              <KeyValueList
                rows={[
                  {
                    label: 'Modified',
                    value: <Mono>{report.modifiedAt.toLocaleString()}</Mono>,
                  },
                  {
                    label: 'Measured',
                    value: <Mono>{report.referenceAt.toLocaleString()}</Mono>,
                  },
                  { label: 'Label', value: report.lastModified },
                  {
                    label: 'Size',
                    value:
                      report.sizeBytes === null ? (
                        <span className="text-ink-400">not given</span>
                      ) : (
                        formatBytes(report.sizeBytes)
                      ),
                  },
                  {
                    label: 'Storage held',
                    value:
                      report.storageDayBytes === null ? (
                        <span className="text-ink-400">give a size to calculate</span>
                      ) : (
                        <span>
                          {formatBytes(report.storageDayBytes)}{' '}
                          <Pill tone="mint">bytes × days</Pill>
                        </span>
                      ),
                  },
                ]}
              />

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={summary} label="Copy summary" size="sm" />
                <span className="inline-flex items-center gap-1 text-xs text-ink-400">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                  Calendar months are counted with real month lengths, so a 31 Jan → 28 Feb file
                  is one month old.
                </span>
              </div>
            </>
          )}
        </div>
      }
    />
  )
}
