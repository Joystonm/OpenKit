import { useMemo, useState } from 'react'
import { Database } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { parseFileList, parseTargetList, planStorage } from './lib-storage'
import { formatBytes } from '@/utils/download'
import { DataTable, Mono, UsageBar } from './w2-files-ui'

const SAMPLE_FILES = `holiday-photos.zip 850 MB
project-backup.tar 4.2 GB
design-assets.psd 220 MB
demo-video.mp4 1.8 GB
release-notes.md 18 KB
database-dump.sql 640 MB`

const SAMPLE_TARGETS = `Internal SSD 1 TB
External HDD 2 TB
Cloud bucket 500 GB`

/**
 * Storage Planner — works out how a pile of files fits across several
 * drives or quotas.
 *
 * The packing runs locally with a first-fit-decreasing strategy, so the
 * numbers are real and reproducible.
 */
export default function StoragePlannerTool({ tool }: ToolComponentProps) {
  const [fileText, setFileText] = useState(SAMPLE_FILES)
  const [targetText, setTargetText] = useState(SAMPLE_TARGETS)

  const files = useMemo(() => parseFileList(fileText), [fileText])
  const targets = useMemo(() => parseTargetList(targetText), [targetText])
  const plan = useMemo(() => planStorage(files, targets), [files, targets])

  const asText = useMemo(() => {
    const lines: string[] = []
    lines.push(`Files: ${files.length} (${formatBytes(plan.totalFileBytes)})`)
    lines.push(`Capacity: ${formatBytes(plan.totalCapacity)}`)
    lines.push('')
    for (const usage of plan.usage) {
      lines.push(
        `${usage.name}: ${formatBytes(usage.used)} used of ${formatBytes(usage.capacity)} — ${formatBytes(usage.free)} free`,
      )
      for (const file of usage.files) lines.push(`  ${file.name} (${formatBytes(file.size)})`)
    }
    if (plan.unplaced.length > 0) {
      lines.push('')
      lines.push('Does not fit anywhere:')
      for (const file of plan.unplaced) lines.push(`  ${file.name} (${formatBytes(file.size)})`)
    }
    return lines.join('\n')
  }, [files, plan, targets])

  const asCsv = useMemo(() => {
    const rows = [['target', 'capacity_bytes', 'used_bytes', 'free_bytes', 'used_percent', 'files']]
    for (const usage of plan.usage) {
      rows.push([
        usage.name,
        String(usage.capacity),
        String(usage.used),
        String(usage.free),
        usage.usedPercent.toFixed(1),
        usage.files.map((file) => file.name).join(' | '),
      ])
    }
    return rows
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\n')
  }, [plan])

  return (
    <ToolShell
      inputTitle="Files and targets"
      outputTitle="Plan"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <ToolTextArea
            id="plan-files"
            label="Files — one per line: name size"
            value={fileText}
            onChange={setFileText}
            rows={10}
            placeholder="movie.mp4 1.8 GB"
            hint="Sizes accept 500 MB, 1.5 GB or a plain byte count."
          />

          <ToolTextArea
            id="plan-targets"
            label="Targets — one per line: name capacity"
            value={targetText}
            onChange={setTargetText}
            rows={6}
            placeholder="Internal SSD 1 TB"
          />

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFileText(SAMPLE_FILES)
              setTargetText(SAMPLE_TARGETS)
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox label="Files" value={files.length} tone="neutral" />
            <StatBox label="Needed" value={formatBytes(plan.totalFileBytes)} tone="yellow" />
            <StatBox label="Capacity" value={formatBytes(plan.totalCapacity)} tone="blue" />
            <StatBox
              label="Left free"
              value={formatBytes(plan.totalFree)}
              tone={plan.totalFree < 0 ? 'coral' : 'mint'}
              hint={plan.totalFree < 0 ? 'over capacity' : undefined}
            />
          </StatRow>

          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={asText} label="Copy plan" size="sm" />
            <DownloadButton value={asCsv} filename="storage-plan.csv" mime="text/csv" size="sm" />
          </div>

          {targets.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              {tool.name} needs at least one target with a capacity to plan against.
            </div>
          ) : (
            <>
              <DataTable
                head={['Target', 'Used', 'Free', 'Load']}
                label="Space per target"
                className="max-h-[320px] overflow-auto"
              >
                {plan.usage.map((usage, index) => (
                  <tr key={`${usage.name}-${index}`} className="border-b border-ink-200 align-top">
                    <td className="px-2 py-2">
                      <Mono className="font-bold">{usage.name}</Mono>
                      <div className="mt-0.5 text-[11px] text-ink-400">
                        {formatBytes(usage.used)} of {formatBytes(usage.capacity)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-ink-600">
                      {formatBytes(usage.used)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-ink-600">
                      {formatBytes(usage.free)}
                    </td>
                    <td className="min-w-[120px] px-2 py-2">
                      <UsageBar
                        percent={usage.usedPercent}
                        tone={
                          usage.usedPercent > 90
                            ? 'coral'
                            : usage.usedPercent > 70
                              ? 'yellow'
                              : 'mint'
                        }
                        label={`${usage.name}: ${Math.round(usage.usedPercent)} percent used`}
                      />
                      <div className="mt-0.5 text-[11px] text-ink-400">
                        {Math.round(usage.usedPercent)}% · {usage.files.length} file
                        {usage.files.length === 1 ? '' : 's'}
                      </div>
                    </td>
                  </tr>
                ))}
              </DataTable>

              {plan.unplaced.length > 0 && (
                <div className="border-2 border-ink bg-accent-coral/30 px-3 py-2">
                  <h3 className="font-display text-sm font-bold">
                    {plan.unplaced.length} file{plan.unplaced.length === 1 ? '' : 's'} do not fit
                    anywhere
                  </h3>
                  <ul className="mt-1.5 flex flex-col gap-0.5">
                    {plan.unplaced.map((file, index) => (
                      <li key={`${file.name}-${index}`} className="flex flex-wrap items-baseline gap-2">
                        <Mono className="min-w-0 break-all">{file.name}</Mono>
                        <span className="whitespace-nowrap text-[11px] text-ink-400">
                          {formatBytes(file.size)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <details className="border-2 border-ink bg-card px-3 py-2">
                <summary className="cursor-pointer font-display text-sm font-bold">
                  <Database className="mr-1 inline h-4 w-4" aria-hidden />
                  Placement detail
                </summary>
                <ul className="mt-2 flex flex-col gap-1">
                  {plan.placements.map((placement, index) => (
                    <li
                      key={`${placement.file.name}-${index}`}
                      className="flex flex-wrap items-baseline gap-2"
                    >
                      <Mono className="min-w-0 flex-1 break-all">{placement.file.name}</Mono>
                      <span className="whitespace-nowrap text-[11px] text-ink-400">
                        {formatBytes(placement.file.size)}
                      </span>
                      <span className="whitespace-nowrap text-[11px] font-bold">
                        → {placement.targetName}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>

              <p className="text-xs text-ink-400">
                Files are placed largest first onto the first target with room, so large files do
                not get split across drives.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
