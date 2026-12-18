import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  mixToMono,
  playChannels,
  toDb,
  useAudioFile,
  useObjectUrl,
} from './shared'

interface Removal {
  /** Start and end of each removed region, in seconds. */
  regions: { start: number; end: number }[]
  removedSeconds: number
  keptSeconds: number
}

/**
 * Audio Silence Remover — cuts quiet stretches out of a recording.
 *
 * Silence is found by measuring the peak level in 10ms windows, so the
 * detection is based on the real signal rather than on a guess.
 */
export default function AudioSilenceRemoverTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [thresholdDb, setThresholdDb] = useState(-50)
  const [minSilence, setMinSilence] = useState(0.5)
  const [padding, setPadding] = useState(0.05)
  const [result, setResult] = useState<{
    blob: Blob
    duration: number
    channels: Float32Array[]
  } | null>(null)
  const [removal, setRemoval] = useState<Removal | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    setResult(null)
    setRemoval(null)
    setOutError(null)
  }, [file, thresholdDb, minSilence, padding])

  useEffect(() => {
    return () => {
      stopRef.current?.()
      stopRef.current = null
    }
  }, [])

  /**
   * Find the silent stretches in the decoded audio.
   *
   * The signal is measured in 10ms windows; a run of windows quieter than the
   * threshold counts as silence once it is longer than the minimum duration.
   */
  const findSilence = useCallback((): Removal | null => {
    if (!decoded) return null
    const sampleRate = decoded.sampleRate
    const mono = mixToMono(decoded.channels)
    const length = mono.length
    const windowFrames = Math.max(1, Math.round(sampleRate * 0.01))
    const windowCount = Math.ceil(length / windowFrames)
    const silent = new Uint8Array(windowCount)

    for (let w = 0; w < windowCount; w += 1) {
      const start = w * windowFrames
      const end = Math.min(length, start + windowFrames)
      let peak = 0
      for (let i = start; i < end; i += 1) {
        const value = Math.abs(mono[i])
        if (value > peak) peak = value
      }
      silent[w] = toDb(peak) <= thresholdDb ? 1 : 0
    }

    const minWindows = Math.max(1, Math.round((minSilence * sampleRate) / windowFrames))
    const regions: { start: number; end: number }[] = []
    let runStart = -1
    for (let w = 0; w <= windowCount; w += 1) {
      const isSilent = w < windowCount && silent[w] === 1
      if (isSilent && runStart === -1) runStart = w
      if (!isSilent && runStart !== -1) {
        const runLength = w - runStart
        if (runLength >= minWindows) {
          regions.push({
            start: (runStart * windowFrames) / sampleRate,
            end: (w * windowFrames) / sampleRate,
          })
        }
        runStart = -1
      }
    }

    const removedSeconds = regions.reduce((sum, region) => sum + (region.end - region.start), 0)
    return {
      regions,
      removedSeconds,
      keptSeconds: Math.max(0, decoded.duration - removedSeconds),
    }
  }, [decoded, minSilence, thresholdDb])

  const remove = async () => {
    if (!decoded || !file) return
    setBusy(true)
    setOutError(null)
    setResult(null)
    setRemoval(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))
      const sampleRate = decoded.sampleRate
      const mono = mixToMono(decoded.channels)
      const length = mono.length
      const analysis = findSilence()
      if (!analysis) return

      if (analysis.regions.length === 0) {
        setOutError(
          `No stretch of silence longer than ${minSilence.toFixed(2)}s was found below ${thresholdDb} dBFS, so nothing was removed and the file was left alone.`,
        )
        return
      }

      // Mark every sample that should survive.
      const keep = new Uint8Array(length).fill(1)
      const paddingFrames = Math.round(padding * sampleRate)
      const removedRegions: { start: number; end: number }[] = []
      for (const region of analysis.regions) {
        const start = Math.max(0, Math.round(region.start * sampleRate) + paddingFrames)
        const end = Math.min(length, Math.round(region.end * sampleRate) - paddingFrames)
        if (end <= start) continue
        for (let i = start; i < end; i += 1) keep[i] = 0
        removedRegions.push({ start: start / sampleRate, end: end / sampleRate })
      }

      if (removedRegions.length === 0) {
        setOutError(
          'Every silent stretch found was shorter than the padding you set, so removing them would have removed nothing. Lower the padding and try again.',
        )
        return
      }

      const keptFrames = keep.reduce((sum, value) => sum + value, 0)
      if (keptFrames === 0) {
        setOutError(
          'The whole recording is below the threshold, so removing the silence would leave nothing behind. Raise the threshold or lower the minimum silence length.',
        )
        return
      }

      const channels = decoded.channels.map((channel) => {
        const output = new Float32Array(keptFrames)
        let cursor = 0
        for (let i = 0; i < channel.length; i += 1) {
          if (keep[i] === 1) {
            output[cursor] = channel[i]
            cursor += 1
          }
        }
        return output
      })

      const removedSeconds = removedRegions.reduce((sum, region) => sum + (region.end - region.start), 0)
      setRemoval({
        regions: removedRegions,
        removedSeconds,
        keptSeconds: keptFrames / sampleRate,
      })
      setResult({
        blob: encodeWav(channels, sampleRate),
        duration: keptFrames / sampleRate,
        channels,
      })
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not remove the silence from that audio.')
    } finally {
      setBusy(false)
    }
  }

  const preview = () => {
    if (!result || !decoded) return
    stopRef.current?.()
    const handle = playChannels(result.channels, decoded.sampleRate)
    stopRef.current = handle.stop
    setPlaying(true)
    window.setTimeout(() => setPlaying(false), handle.duration * 1000)
  }

  const stopPreview = () => {
    stopRef.current?.()
    stopRef.current = null
    setPlaying(false)
  }

  const resetAll = () => {
    stopPreview()
    reset()
    setResult(null)
    setRemoval(null)
    setOutError(null)
  }

  const analysis = useMemo(() => findSilence(), [findSilence])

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
              <label className="label" htmlFor="sil-threshold">
                Silence threshold ({thresholdDb} dBFS)
              </label>
              <input
                id="sil-threshold"
                className="w-40 accent-ink"
                type="range"
                min={-90}
                max={-10}
                step={1}
                value={thresholdDb}
                onChange={(e) => setThresholdDb(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="sil-min">
                Minimum silence ({minSilence.toFixed(2)}s)
              </label>
              <input
                id="sil-min"
                className="w-40 accent-ink"
                type="range"
                min={0.05}
                max={5}
                step={0.05}
                value={minSilence}
                onChange={(e) => setMinSilence(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="sil-padding">
                Edge padding ({padding.toFixed(2)}s)
              </label>
              <input
                id="sil-padding"
                className="w-40 accent-ink"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={padding}
                onChange={(e) => setPadding(Number(e.target.value))}
              />
            </div>
          </div>
          <p className="text-sm text-ink-600">
            Silence is detected by measuring the peak level of every 10ms window. Anything quieter
            than the threshold counts, as long as the run lasts at least the minimum duration. The
            padding keeps a little of the quiet at each edge of a cut so the join is not abrupt.
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Silent stretches are found and cut out"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void remove()} disabled={!decoded || busy || loading}>
              {busy ? 'Removing…' : 'Remove silence'}
            </Button>
            {file && (
              <Button variant="ghost" onClick={resetAll} disabled={busy}>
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
              <StatBox label="Source length" value={formatDuration(decoded.duration)} tone="yellow" />
              <StatBox
                label="Silent stretches"
                value={analysis ? analysis.regions.length : '—'}
                tone="blue"
              />
              <StatBox
                label="Time in silence"
                value={analysis ? formatPrecise(analysis.removedSeconds) : '—'}
                tone="coral"
              />
              <StatBox
                label="Kept"
                value={analysis ? formatPrecise(analysis.keptSeconds) : '—'}
                tone="mint"
              />
            </StatRow>
          )}
          {result && removal && (
            <>
              <StatRow>
                <StatBox label="Output length" value={formatDuration(result.duration)} tone="yellow" />
                <StatBox label="Removed" value={formatPrecise(removal.removedSeconds)} tone="blue" />
                <StatBox
                  label="Removed share"
                  value={`${Math.round((removal.removedSeconds / decoded!.duration) * 100)}%`}
                  tone="coral"
                />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="mint" />
              </StatRow>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={preview}>
                  {playing ? 'Playing…' : 'Preview result'}
                </Button>
                {playing && (
                  <Button variant="secondary" onClick={stopPreview}>
                    Stop
                  </Button>
                )}
                <Button
                  variant="dark"
                  onClick={() =>
                    result && downloadBlob(result.blob, withExtension(file?.name ?? 'audio', 'wav'))
                  }
                >
                  Download .wav
                </Button>
              </div>
              {removal.regions.length > 0 && (
                <div className="border-2 border-ink bg-card px-3 py-2 text-sm">
                  <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                    Removed stretches
                  </h3>
                  <ul className="mt-2 max-h-40 overflow-y-auto font-mono text-xs text-ink-600">
                    {removal.regions.map((region, index) => (
                      <li key={`${region.start}-${region.end}`}>
                        {index + 1}. {formatPrecise(region.start)} → {formatPrecise(region.end)} (
                        {formatPrecise(region.end - region.start)})
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-sm text-ink-600">
                {removal.regions.length} silent stretch{removal.regions.length === 1 ? '' : 'es'} were
                removed, taking {formatPrecise(removal.removedSeconds)} out of the recording. The
                samples themselves are untouched — only the quiet parts between them were dropped.
              </p>
            </>
          )}
          {!error && !outError && !result && !loading && (
            <p className="text-sm text-ink-400">
              Choose an audio file and press Remove silence. The detection is shown above before you
              commit to it.
            </p>
          )}
        </>
      }
    />
  )
}
