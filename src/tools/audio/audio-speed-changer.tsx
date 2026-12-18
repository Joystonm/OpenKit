import { useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  encodeWav,
  formatDuration,
  playChannels,
  resampleChannels,
  timeStretchChannels,
  useAudioFile,
  useObjectUrl,
} from './shared'

type Method = 'resample' | 'stretch'

/**
 * Audio Speed Changer — changes the length of a recording.
 *
 * Two methods are offered. Resampling plays the samples faster or slower,
 * which also shifts the pitch — like a tape machine turned up or down.
 * Time-stretching keeps the pitch and changes only the length, which is what
 * a DJ deck does.
 */
export default function AudioSpeedChangerTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [method, setMethod] = useState<Method>('stretch')
  const [speed, setSpeed] = useState(1.5)
  const [result, setResult] = useState<{ blob: Blob; duration: number; channels: Float32Array[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    setResult(null)
    setOutError(null)
  }, [file, method, speed])

  useEffect(() => {
    return () => {
      stopRef.current?.()
      stopRef.current = null
    }
  }, [])

  const change = async () => {
    if (!decoded || !file) return
    if (!Number.isFinite(speed) || speed <= 0) {
      setOutError('The speed factor must be greater than zero.')
      return
    }
    setBusy(true)
    setOutError(null)
    setResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))
      const channels =
        method === 'resample'
          ? resampleChannels(decoded.channels, speed)
          : timeStretchChannels(decoded.channels, speed)
      const duration = channels[0]?.length ? channels[0].length / decoded.sampleRate : 0
      setResult({
        blob: encodeWav(channels, decoded.sampleRate),
        duration,
        channels,
      })
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not change the speed of that audio.')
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

  const expected = decoded ? decoded.duration / speed : 0

  return (
    <ToolShell
      inputTitle="Source audio"
      outputTitle="Changed audio"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <span className="label" id="speed-method-label">
                Method
              </span>
              <div className="flex gap-2" role="group" aria-labelledby="speed-method-label">
                <Button
                  size="sm"
                  variant={method === 'stretch' ? 'primary' : 'secondary'}
                  onClick={() => setMethod('stretch')}
                  aria-pressed={method === 'stretch'}
                >
                  Keep pitch
                </Button>
                <Button
                  size="sm"
                  variant={method === 'resample' ? 'primary' : 'secondary'}
                  onClick={() => setMethod('resample')}
                  aria-pressed={method === 'resample'}
                >
                  Change pitch
                </Button>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="aspeed-factor">
                Speed ({speed.toFixed(2)}×)
              </label>
              <input
                id="aspeed-factor"
                className="w-48 accent-ink"
                type="range"
                min={0.25}
                max={4}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((value) => (
                <Button
                  key={value}
                  size="sm"
                  variant={speed === value ? 'primary' : 'secondary'}
                  onClick={() => setSpeed(value)}
                  aria-pressed={speed === value}
                >
                  {value}×
                </Button>
              ))}
            </div>
          </div>
          <p className="text-sm text-ink-600">
            {method === 'resample'
              ? 'Resampling re-reads the samples at a different rate, so the audio gets faster or slower and the pitch moves with it. At 2× the pitch doubles; at 0.5× it drops an octave.'
              : 'Time-stretching overlaps the audio with itself and realigns it, so the length changes while the pitch stays where it was. This is the same effect as a DJ deck.'}
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Speed changed and exported as WAV"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void change()} disabled={!decoded || busy || loading}>
              {busy ? 'Working…' : 'Change speed'}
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
              <StatBox label="Source length" value={formatDuration(decoded.duration)} tone="yellow" />
              <StatBox label="Speed" value={`${speed.toFixed(2)}×`} tone="blue" />
              <StatBox label="Expected length" value={formatDuration(expected)} tone="coral" />
              <StatBox label="Method" value={method === 'resample' ? 'Resample' : 'Time-stretch'} tone="mint" />
            </StatRow>
          )}
          {result && (
            <>
              <StatRow>
                <StatBox label="Output length" value={formatDuration(result.duration)} tone="yellow" />
                <StatBox label="Expected length" value={formatDuration(expected)} tone="blue" />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="coral" />
                <StatBox label="Format" value="WAV (16-bit PCM)" tone="mint" />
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
              <p className="text-sm text-ink-600">
                The output measures {formatDuration(result.duration)} against the {formatDuration(expected)}{' '}
                expected at {speed.toFixed(2)}×
                {Math.abs(result.duration - expected) > 0.15
                  ? ' — the time-stretch rounds to whole sample frames, so a small difference is normal.'
                  : '.'}
                {method === 'resample'
                  ? ' The pitch was changed along with the speed.'
                  : ' The pitch was kept at its original value.'}
              </p>
              {method === 'stretch' && (
                <p className="border-2 border-ink bg-accent-yellow px-3 py-2 text-sm">
                  The time-stretch is computed in the browser with an overlap-add method, so very
                  long files take a moment to process. On speech and music it is clean, but on
                  material with sharp transients you may hear a little smearing.
                </p>
              )}
            </>
          )}
          {!error && !outError && !result && !loading && (
            <p className="text-sm text-ink-400">
              Choose an audio file, pick a speed, then press Change speed.
            </p>
          )}
        </>
      }
    />
  )
}
