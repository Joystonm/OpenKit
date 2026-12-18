import { useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  encodeWav,
  formatDb,
  formatDuration,
  fromDb,
  peakOf,
  playChannels,
  rmsOf,
  toDb,
  useAudioFile,
  useObjectUrl,
} from './shared'

type Mode = 'peak' | 'rms'

interface Normalised {
  channels: Float32Array[]
  blob: Blob
  /** Gain applied, in dB. */
  gainDb: number
  beforePeakDb: number
  beforeRmsDb: number
  afterPeakDb: number
  afterRmsDb: number
  /** Number of samples that hit the limiter. */
  limited: number
}

/**
 * Audio Volume Normaliser — raises the level of a quiet recording.
 *
 * The gain is computed from the real peak or RMS of the decoded samples, and
 * a limiter clamps anything that would exceed full scale. When the limiter
 * has to work, the tool says so instead of hiding the distortion.
 */
export default function AudioVolumeNormaliserTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [mode, setMode] = useState<Mode>('peak')
  const [targetDb, setTargetDb] = useState(-1)
  const [result, setResult] = useState<Normalised | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    setResult(null)
    setOutError(null)
  }, [file, mode, targetDb])

  /**
   * Switch between peak and RMS normalisation.
   *
   * The two need very different targets — a peak of −1 dBFS is loud but
   * normal, while an RMS of −1 dBFS is far beyond what any recording can
   * carry — so the target is reset to a sensible value for each.
   */
  const changeMode = (next: Mode) => {
    setMode(next)
    setTargetDb(next === 'peak' ? -1 : -18)
  }

  useEffect(() => {
    return () => {
      stopRef.current?.()
      stopRef.current = null
    }
  }, [])

  const normalise = async () => {
    if (!decoded || !file) return
    setBusy(true)
    setOutError(null)
    setResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))

      const beforePeak = peakOf(decoded.channels)
      const beforeRms = rmsOf(decoded.channels)
      const reference = mode === 'peak' ? beforePeak : beforeRms

      if (reference <= 0) {
        setOutError(
          'This recording is completely silent, so there is no level to normalise. Nothing was changed.',
        )
        return
      }

      const requiredGainDb = targetDb - toDb(reference)
      const gain = fromDb(requiredGainDb)

      // Apply the gain, then let a limiter catch anything over full scale.
      let limited = 0
      const channels = decoded.channels.map((channel) => {
        const output = new Float32Array(channel.length)
        for (let i = 0; i < channel.length; i += 1) {
          const value = channel[i] * gain
          if (value > 1) {
            output[i] = 1
            limited += 1
          } else if (value < -1) {
            output[i] = -1
            limited += 1
          } else {
            output[i] = value
          }
        }
        return output
      })

      const afterPeak = peakOf(channels)
      const afterRms = rmsOf(channels)

      setResult({
        channels,
        blob: encodeWav(channels, decoded.sampleRate),
        gainDb: requiredGainDb,
        beforePeakDb: toDb(beforePeak),
        beforeRmsDb: toDb(beforeRms),
        afterPeakDb: toDb(afterPeak),
        afterRmsDb: toDb(afterRms),
        limited,
      })
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not normalise that audio.')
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
    setOutError(null)
  }

  return (
    <ToolShell
      inputTitle="Source audio"
      outputTitle="Normalised audio"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <span className="label" id="norm-mode-label">
                Normalise to
              </span>
              <div className="flex gap-2" role="group" aria-labelledby="norm-mode-label">
                <Button
                  size="sm"
                  variant={mode === 'peak' ? 'primary' : 'secondary'}
                  onClick={() => changeMode('peak')}
                  aria-pressed={mode === 'peak'}
                >
                  Peak level
                </Button>
                <Button
                  size="sm"
                  variant={mode === 'rms' ? 'primary' : 'secondary'}
                  onClick={() => changeMode('rms')}
                  aria-pressed={mode === 'rms'}
                >
                  Average level (RMS)
                </Button>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="norm-target">
                Target ({targetDb} dBFS)
              </label>
              <input
                id="norm-target"
                className="w-40 accent-ink"
                type="range"
                min={-24}
                max={0}
                step={0.5}
                value={targetDb}
                onChange={(e) => setTargetDb(Number(e.target.value))}
              />
            </div>
          </div>
          <p className="text-sm text-ink-600">
            The gain is measured from the decoded samples, not guessed. A limiter clamps anything
            that would exceed full scale, and the tool reports when it has to do that.
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Measured, then brought up to the target level"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => void normalise()}
              disabled={!decoded || busy || loading}
            >
              {busy ? 'Normalising…' : 'Normalise'}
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
          {decoded && !result && !outError && (
            <StatRow>
              <StatBox label="Duration" value={formatDuration(decoded.duration)} tone="yellow" />
              <StatBox label="Current peak" value={formatDb(toDb(peakOf(decoded.channels)))} tone="blue" />
              <StatBox label="Current RMS" value={formatDb(toDb(rmsOf(decoded.channels)))} tone="coral" />
              <StatBox label="Target" value={`${targetDb} dBFS`} tone="mint" />
            </StatRow>
          )}
          {result && (
            <>
              <StatRow>
                <StatBox label="Gain applied" value={`${result.gainDb >= 0 ? '+' : ''}${result.gainDb.toFixed(1)} dB`} tone="yellow" />
                <StatBox label="Before peak" value={formatDb(result.beforePeakDb)} tone="blue" />
                <StatBox label="After peak" value={formatDb(result.afterPeakDb)} tone="coral" />
                <StatBox label="Before RMS" value={formatDb(result.beforeRmsDb)} tone="mint" />
              </StatRow>
              <StatRow>
                <StatBox label="After RMS" value={formatDb(result.afterRmsDb)} tone="yellow" />
                <StatBox label="Limited samples" value={result.limited.toLocaleString()} tone="blue" />
                <StatBox label="Output size" value={formatBytes(result.blob.size)} tone="coral" />
                <StatBox label="Format" value="WAV (16-bit PCM)" tone="mint" />
              </StatRow>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={preview}>
                  {playing ? 'Playing…' : 'Preview normalised'}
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
              {result.limited > 0 ? (
                <p className="border-2 border-ink bg-accent-coral/40 px-3 py-2 text-sm">
                  <span className="font-display font-bold">The limiter had to work. </span>
                  {result.limited.toLocaleString()} samples exceeded full scale and were clamped, so
                  a small part of the waveform was flattened. The peak landed at{' '}
                  {formatDb(result.afterPeakDb)} rather than the {targetDb} dBFS you asked for.
                </p>
              ) : (
                <p className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm">
                  The gain of {result.gainDb >= 0 ? '+' : ''}
                  {result.gainDb.toFixed(1)} dB moved the{' '}
                  {mode === 'peak' ? 'peak' : 'average (RMS)'} level to exactly {targetDb} dBFS, and
                  nothing was clamped — the output peaks at {formatDb(result.afterPeakDb)}.
                </p>
              )}
              <p className="text-sm text-ink-600">
                The file is written as 16-bit PCM WAVE, so it is bigger than a compressed source but
                plays identically everywhere.
              </p>
            </>
          )}
          {!error && !outError && !result && !loading && (
            <p className="text-sm text-ink-400">
              Choose an audio file and press Normalise. Peak normalisation suits a recording with
              one quiet peak; RMS suits speech and music with a more even dynamic range.
            </p>
          )}
        </>
      }
    />
  )
}
