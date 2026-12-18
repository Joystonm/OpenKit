import { useEffect, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadText, formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { formatDuration, useAudioFile, useObjectUrl } from './shared'
import { formatDbTp, formatLufs, measureLoudness, type LoudnessReport } from './lib/loudness'

/**
 * Audio Loudness Meter — measures loudness the way EBU R128 does.
 *
 * The measurement follows ITU-R BS.1770-4: the signal is K-weighted, cut into
 * overlapping 400 ms blocks, gated and reported in LUFS. The loudness range
 * is measured the way EBU Tech 3342 describes it.
 */

/** The loudness targets that streaming services and broadcast use. */
const TARGETS = [
  { name: 'Spotify / YouTube', lufs: -14 },
  { name: 'Apple Music', lufs: -16 },
  { name: 'EBU R128 broadcast', lufs: -23 },
  { name: 'Amazon Music', lufs: -14 },
]

export default function AudioLoudnessMeterTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [report, setReport] = useState<LoudnessReport | null>(null)
  const [measuring, setMeasuring] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    setReport(null)
    setOutError(null)
  }, [file])

  useEffect(() => {
    if (!decoded) {
      setReport(null)
      return
    }
    let cancelled = false
    setMeasuring(true)
    // Let the browser paint the measuring state before the work starts.
    const handle = window.setTimeout(() => {
      try {
        const result = measureLoudness(decoded.channels, decoded.sampleRate)
        if (!cancelled) setReport(result)
      } catch (e) {
        if (!cancelled) {
          setOutError(e instanceof Error ? e.message : 'Could not measure that audio.')
        }
      } finally {
        if (!cancelled) setMeasuring(false)
      }
    }, 0)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [decoded])

  const differences = report
    ? TARGETS.map((target) => ({
        ...target,
        difference: report.integrated - target.lufs,
      }))
    : []

  const saveReport = () => {
    if (!report || !file) return
    const lines = [
      `Loudness report — ${file.name}`,
      '',
      `Integrated loudness:  ${formatLufs(report.integrated)}`,
      `Momentary maximum:    ${formatLufs(report.momentaryMax)}`,
      `Short-term maximum:   ${formatLufs(report.shortTermMax)}`,
      `Loudness range:       ${report.range.toFixed(1)} LU`,
      `Sample peak:          ${formatDbTp(report.samplePeakDb).replace('dBTP', 'dBFS')}`,
      `True peak (estimated):${formatDbTp(report.truePeakDb)}`,
      '',
      'Measured in the browser to ITU-R BS.1770-4 (EBU R128).',
      'The true peak is a 4x oversampled estimate, not a certified meter reading.',
    ]
    downloadText(lines.join('\n'), `${file.name.replace(/\.[^.]+$/, '')}-loudness.txt`)
  }

  return (
    <ToolShell
      inputTitle="Audio to measure"
      outputTitle="Measurement"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Measured in your browser — nothing is uploaded"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          {file && (
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={reset} disabled={measuring}>
                Reset
              </Button>
              {report && (
                <Button variant="secondary" onClick={saveReport}>
                  Save the report
                </Button>
              )}
            </div>
          )}
          {loading && <p className="text-sm text-ink-600">Decoding the file…</p>}
          {measuring && <p className="text-sm text-ink-600">Measuring loudness…</p>}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {outError && <ErrorState message={outError} />}
          {report && !report.tooShort && (
            <>
              <StatRow>
                <StatBox label="Integrated" value={formatLufs(report.integrated)} tone="yellow" />
                <StatBox label="Loudness range" value={`${report.range.toFixed(1)} LU`} tone="blue" />
                <StatBox label="Short-term max" value={formatLufs(report.shortTermMax)} tone="coral" />
                <StatBox label="Momentary max" value={formatLufs(report.momentaryMax)} tone="mint" />
              </StatRow>
              <StatRow>
                <StatBox label="Sample peak" value={formatDbTp(report.samplePeakDb).replace('dBTP', 'dBFS')} />
                <StatBox label="True peak" value={formatDbTp(report.truePeakDb)} tone="blue" />
                <StatBox label="Duration" value={formatDuration(decoded?.duration ?? 0)} tone="coral" />
                <StatBox label="File size" value={formatBytes(file?.size ?? 0)} tone="mint" />
              </StatRow>

              <div className="border-2 border-ink bg-card p-3">
                <p className="font-display text-[11px] font-bold uppercase tracking-widest">
                  Against common targets
                </p>
                <ul className="mt-2 flex flex-col gap-1">
                  {differences.map((entry) => (
                    <li
                      key={entry.name}
                      className="flex items-baseline justify-between gap-3 border-b border-ink-200 py-1 last:border-b-0"
                    >
                      <span className="text-sm">{entry.name}</span>
                      <span className="font-mono text-[12px]">
                        {entry.difference >= 0 ? '+' : ''}
                        {entry.difference.toFixed(1)} LU
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {report.momentary.length > 1 && (
                <div className="border-2 border-ink bg-card p-3">
                  <p className="font-display text-[11px] font-bold uppercase tracking-widest">
                    Loudness over time
                  </p>
                  <div className="mt-2 flex h-24 items-end gap-px">
                    {report.momentary.map((value, index) => {
                      const height = Number.isFinite(value)
                        ? Math.max(2, Math.min(100, ((value + 60) / 60) * 100))
                        : 2
                      return (
                        <div
                          key={index}
                          className="flex-1 bg-accent-blue"
                          style={{ height: `${height}%` }}
                          title={`${value.toFixed(1)} LUFS`}
                        />
                      )
                    })}
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-ink-600">
                    Every bar is one 400 ms window, drawn from −60 LUFS upwards.
                  </p>
                </div>
              )}
            </>
          )}
          {report && report.tooShort && (
            <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
              This file is shorter than one 400 ms block, so there is not enough of it to
              measure an integrated loudness. The peak levels below still apply.
            </p>
          )}
          {report && report.tooShort && (
            <StatRow>
              <StatBox label="Sample peak" value={formatDbTp(report.samplePeakDb).replace('dBTP', 'dBFS')} />
              <StatBox label="True peak" value={formatDbTp(report.truePeakDb)} tone="blue" />
            </StatRow>
          )}
          {!error && !outError && !report && !loading && !measuring && (
            <p className="text-sm text-ink-400">
              Choose an audio file to measure it. Long files take a moment because every window
              of the file has to be filtered and measured.
            </p>
          )}
          {report && !report.tooShort && (
            <p className="border-2 border-ink bg-accent-blue/20 px-3 py-2 text-[12px] leading-relaxed">
              Measured to ITU-R BS.1770-4 in this browser tab. The true peak is a 4× oversampled
              estimate rather than a certified meter reading, and a broadcast chain applies its
              own processing afterwards, so treat these numbers as a guide.
            </p>
          )}
        </>
      }
    />
  )
}
