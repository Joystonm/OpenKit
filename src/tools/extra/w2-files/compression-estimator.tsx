import { useMemo, useState } from 'react'
import { Gauge } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { formatBytes } from '@/utils/download'
import {
  COMPRESSION_PROFILES,
  compressionVerdict,
  estimateCompression,
  profileById,
  profileFor,
} from './lib-compression'
import { DataTable, Mono, Pill } from './w2-files-ui'

const SAMPLE_NAME = 'quarterly-report.pdf'

/**
 * Compression Estimator — predicts how well a file compresses.
 *
 * The estimate comes from a documented ratio table that ships with the app;
 * no file is opened and nothing is uploaded.
 */
export default function CompressionEstimatorTool({ tool }: ToolComponentProps) {
  const [fileName, setFileName] = useState(SAMPLE_NAME)
  const [sizeText, setSizeText] = useState('250 MB')
  const [profileId, setProfileId] = useState('')

  const bytes = useMemo(() => {
    const text = sizeText.trim().toLowerCase().replace(/,/g, '')
    const match = /^(\d+(?:\.\d+)?)\s*([a-z]*)$/.exec(text)
    if (!match) return null
    const units: Record<string, number> = {
      '': 1,
      b: 1,
      kb: 1024,
      k: 1024,
      mb: 1024 ** 2,
      m: 1024 ** 2,
      gb: 1024 ** 3,
      g: 1024 ** 3,
      tb: 1024 ** 4,
      t: 1024 ** 4,
    }
    const multiplier = units[match[2]]
    if (multiplier === undefined) return null
    return Math.round(Number.parseFloat(match[1]) * multiplier)
  }, [sizeText])

  const profile = useMemo(
    () => (profileId ? profileById(profileId) : profileFor(fileName)),
    [profileId, fileName],
  )

  const estimate = useMemo(
    () => (bytes === null ? null : estimateCompression(fileName, bytes, profile)),
    [bytes, fileName, profile],
  )

  const table = useMemo(() => {
    const rows = [['format family', 'expected ratio', 'compresses?', 'note']]
    for (const entry of COMPRESSION_PROFILES) {
      rows.push([
        entry.label,
        `${Math.round(entry.ratio * 100)} %`,
        entry.compressible ? 'yes' : 'no',
        entry.note,
      ])
    }
    return rows
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\n')
  }, [])

  const summary = useMemo(() => {
    if (!estimate) return ''
    return [
      `File: ${fileName}`,
      `Format family: ${estimate.profile.label}`,
      `Original: ${formatBytes(estimate.originalBytes)}`,
      `Estimated compressed: ${formatBytes(estimate.estimatedBytes)}`,
      `Estimated saving: ${formatBytes(estimate.savedBytes)} (${Math.round(estimate.savedPercent)} %)`,
      `Verdict: ${compressionVerdict(estimate)}`,
      estimate.warning ?? '',
    ]
      .filter(Boolean)
      .join('\n')
  }, [estimate, fileName])

  return (
    <ToolShell
      inputTitle="File to estimate"
      outputTitle="Estimate"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <ToolInput
            id="compression-name"
            label="File name"
            value={fileName}
            onChange={(value) => {
              setFileName(value)
              setProfileId('')
            }}
            placeholder="archive.tar.gz"
            hint="The extension decides the format family unless you override it below."
          />

          <ToolInput
            id="compression-size"
            label="Original size"
            value={sizeText}
            onChange={setSizeText}
            placeholder="250 MB"
            hint="Accepts 250 MB, 1.5 GB or a plain byte count."
          />

          <div>
            <label className="label" htmlFor="compression-profile">
              Format family
            </label>
            <select
              id="compression-profile"
              className="select"
              value={profileId}
              onChange={(event) => setProfileId(event.target.value)}
            >
              <option value="">Detect from the file name</option>
              {COMPRESSION_PROFILES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFileName(SAMPLE_NAME)
              setSizeText('250 MB')
              setProfileId('')
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {bytes === null ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              {tool.name} needs a size it can read, such as 250 MB.
            </div>
          ) : (
            <>
              <StatRow>
                <StatBox label="Original" value={formatBytes(estimate!.originalBytes)} tone="neutral" />
                <StatBox
                  label="Estimated"
                  value={formatBytes(estimate!.estimatedBytes)}
                  tone="mint"
                  hint={`${Math.round(profile.ratio * 100)} % of the original`}
                />
                <StatBox
                  label="Saving"
                  value={formatBytes(estimate!.savedBytes)}
                  tone={estimate!.savedBytes > 0 ? 'yellow' : 'coral'}
                  hint={`${Math.round(estimate!.savedPercent)} %`}
                />
                <StatBox
                  label="Verdict"
                  value={compressionVerdict(estimate!)}
                  tone={estimate!.willNotCompress ? 'coral' : 'blue'}
                />
              </StatRow>

              {estimate!.warning && (
                <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-sm">
                  {estimate!.warning}
                </p>
              )}

              <div className="border-2 border-ink bg-card px-3 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Gauge className="h-4 w-4" aria-hidden />
                  <span className="font-display font-bold">{profile.label}</span>
                  <Pill tone={profile.compressible ? 'mint' : 'coral'}>
                    {profile.compressible ? 'compresses' : 'already compressed'}
                  </Pill>
                </div>
                <p className="mt-1 text-sm text-ink-600">{profile.note}</p>
                <p className="mt-2 text-xs text-ink-400">
                  Extensions:{' '}
                  {profile.extensions.length > 0 ? (
                    <Mono>{profile.extensions.slice(0, 12).join(', ')}</Mono>
                  ) : (
                    <span>used when the extension is unknown</span>
                  )}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton value={summary} label="Copy estimate" size="sm" />
                </div>
              </div>

              <details className="border-2 border-ink bg-card px-3 py-2" open>
                <summary className="cursor-pointer font-display text-sm font-bold">
                  Ratio table used for the estimate
                </summary>
                <div className="mt-2">
                  <DataTable
                    head={['Family', 'Ratio', 'Worth it?', 'Why']}
                    label="Compression ratio table"
                    className="max-h-[320px] overflow-auto"
                  >
                    {COMPRESSION_PROFILES.map((entry) => (
                      <tr
                        key={entry.id}
                        className={
                          entry.id === profile.id
                            ? 'border-b border-ink-200 bg-accent-yellow/40'
                            : 'border-b border-ink-200'
                        }
                      >
                        <td className="whitespace-nowrap px-2 py-1.5">{entry.label}</td>
                        <td className="whitespace-nowrap px-2 py-1.5">
                          {Math.round(entry.ratio * 100)} %
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5">
                          {entry.compressible ? 'Yes' : 'No'}
                        </td>
                        <td className="px-2 py-1.5 text-ink-600">{entry.note}</td>
                      </tr>
                    ))}
                  </DataTable>
                </div>
                <div className="mt-2">
                  <DownloadButton value={table} filename="compression-ratios.csv" mime="text/csv" size="sm" />
                </div>
              </details>

              <p className="text-xs text-ink-400">
                These ratios are planning figures taken from how general-purpose compressors
                behave on each family of data — the real result depends on your content and
                compressor.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
