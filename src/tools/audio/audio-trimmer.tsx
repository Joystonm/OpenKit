import { useEffect, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  encodeWav,
  formatDuration,
  formatPrecise,
  sliceChannels,
  useAudioFile,
  useObjectUrl,
} from './shared'

/**
 * Audio Trimmer — keeps a range of the decoded audio and exports it as WAV.
 *
 * The cut is made on the sample data, so the result is exactly the selected
 * range with nothing re-timed.
 */
export default function AudioTrimmerTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [start, setStart] = useState(0)
  const [end, setEnd] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; duration: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    if (!decoded) return
    setStart(0)
    setEnd(decoded.duration)
    setResult(null)
    setOutError(null)
  }, [decoded])

  const duration = decoded?.duration ?? 0

  const trim = async () => {
    if (!decoded || !file) return
    if (end - start < 0.05) {
      setOutError('The end point must be at least 0.05s after the start point.')
      return
    }
    setBusy(true)
    setOutError(null)
    setResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))
      const sampleRate = decoded.sampleRate
      const sliced = sliceChannels(decoded.channels, start * sampleRate, end * sampleRate)
      const blob = encodeWav(sliced, sampleRate)
      setResult({ blob, duration: sliced[0]?.length ? sliced[0].length / sampleRate : 0 })
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not trim that audio.')
    } finally {
      setBusy(false)
    }
  }

  const kept = Math.max(0, end - start)

  return (
    <ToolShell
      inputTitle="Source audio"
      outputTitle="Trimmed audio"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="trim-start">
                Start (seconds)
              </label>
              <input
                id="trim-start"
                className="input w-32"
                type="number"
                min={0}
                max={duration}
                step={0.1}
                value={Number(start.toFixed(2))}
                onChange={(e) => {
                  const next = Math.max(0, Number(e.target.value) || 0)
                  setStart(Math.min(next, Math.max(0, end - 0.05)))
                }}
              />
            </div>
            <div>
              <label className="label" htmlFor="trim-end">
                End (seconds)
              </label>
              <input
                id="trim-end"
                className="input w-32"
                type="number"
                min={0}
                max={duration}
                step={0.1}
                value={Number(end.toFixed(2))}
                onChange={(e) => {
                  const next = Number(e.target.value) || 0
                  setEnd(Math.max(next, Math.min(duration, start + 0.05)))
                }}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setStart(0)} disabled={!duration}>
                To start
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setEnd(duration)} disabled={!duration}>
                To end
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setStart(0)
                  setEnd(duration)
                }}
                disabled={!duration}
              >
                Whole file
              </Button>
            </div>
          </div>
          {duration > 0 && (
            <div className="relative h-10 w-full border-2 border-ink bg-white">
              <div
                className="absolute top-0 h-full bg-accent-coral"
                style={{
                  left: `${(start / duration) * 100}%`,
                  width: `${Math.max(0, ((end - start) / duration) * 100)}%`,
                }}
              />
              <div
                className="absolute top-0 h-full w-1 bg-ink"
                style={{ left: `${(start / duration) * 100}%` }}
              />
              <div
                className="absolute top-0 h-full w-1 bg-ink"
                style={{ left: `${(end / duration) * 100}%` }}
              />
            </div>
          )}
          {duration > 0 && (
            <div className="flex flex-wrap justify-between text-xs font-mono text-ink-600">
              <span>0:00</span>
              <span>start {formatPrecise(start)}</span>
              <span>end {formatPrecise(end)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          )}
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Pick the range you want to keep"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void trim()} disabled={!decoded || busy || loading}>
              {busy ? 'Trimming…' : 'Trim audio'}
            </Button>
            {file && (
              <Button variant="ghost" onClick={reset} disabled={busy}>
                Reset
              </Button>
            )}
          </div>
          {loading && <p className="text-sm text-ink-600">Decoding the file…</p>}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {outError && <ErrorState message={outError} />}
          {decoded && (
            <StatRow>
              <StatBox label="Source length" value={formatDuration(duration)} tone="yellow" />
              <StatBox label="Keep from" value={formatPrecise(start)} tone="blue" />
              <StatBox label="Keep to" value={formatPrecise(end)} tone="coral" />
              <StatBox label="Kept length" value={formatPrecise(kept)} tone="mint" />
            </StatRow>
          )}
          {result && (
            <>
              <StatRow>
                <StatBox label="Output length" value={formatPrecise(result.duration)} tone="yellow" />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="blue" />
                <StatBox label="Format" value="WAV (16-bit PCM)" tone="coral" />
              </StatRow>
              <Button
                variant="primary"
                onClick={() =>
                  result && downloadBlob(result.blob, withExtension(file?.name ?? 'audio', 'wav'))
                }
              >
                Download .wav
              </Button>
              <p className="text-sm text-ink-600">
                The cut runs from {formatPrecise(start)} to {formatPrecise(end)}, so it should be{' '}
                {formatPrecise(kept)} long. The exported file measured {formatPrecise(result.duration)}.
                The samples are copied straight out of the decoded audio, so nothing is re-timed or
                re-compressed beyond the 16-bit WAV writing.
              </p>
            </>
          )}
          {!error && !outError && !result && !loading && (
            <p className="text-sm text-ink-400">
              Choose an audio file, set the start and end points, then press Trim audio.
            </p>
          )}
        </>
      }
    />
  )
}
