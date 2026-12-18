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
  peakOf,
  playChannels,
  timeStretchChannels,
  toDb,
  useAudioFile,
  useObjectUrl,
} from './shared'
import { resampleSinc } from './lib/dsp'

/**
 * Audio Pitch Shifter — moves the pitch without changing the length.
 *
 * The signal is resampled, which changes the pitch and the length together,
 * and then stretched back to its original length with an overlap-add method,
 * which restores the length and leaves the pitch where it was put.
 */

/** The semitone steps offered as buttons. */
const STEPS = [-12, -7, -5, -3, -2, -1, 0, 1, 2, 3, 5, 7, 12]

interface Shifted {
  channels: Float32Array[]
  blob: Blob
  duration: number
  beforePeakDb: number
  afterPeakDb: number
}

export default function AudioPitchShifterTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [semitones, setSemitones] = useState(0)
  const [result, setResult] = useState<Shifted | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    setResult(null)
    setOutError(null)
  }, [file, semitones])

  useEffect(() => {
    return () => {
      stopRef.current?.()
      stopRef.current = null
    }
  }, [])

  const ratio = Math.pow(2, semitones / 12)

  const shift = async () => {
    if (!decoded || !file) return
    setBusy(true)
    setOutError(null)
    setResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))

      // Resampling moves the pitch; stretching the result back to its original
      // length leaves the pitch where it was put.
      const resampled = resampleSinc(decoded.channels, ratio)
      const channels =
        Math.abs(ratio - 1) < 0.0001
          ? decoded.channels
          : timeStretchChannels(resampled, ratio)

      const duration = channels[0]?.length ? channels[0].length / decoded.sampleRate : 0
      setResult({
        channels,
        blob: encodeWav(channels, decoded.sampleRate),
        duration,
        beforePeakDb: toDb(peakOf(decoded.channels)),
        afterPeakDb: toDb(peakOf(channels)),
      })
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not shift the pitch of that audio.')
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
      outputTitle="Shifted audio"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="pitch-semitones">
                Shift ({semitones > 0 ? '+' : ''}
                {semitones} semitones)
              </label>
              <input
                id="pitch-semitones"
                type="range"
                className="w-64 accent-ink"
                min={-12}
                max={12}
                step={1}
                value={semitones}
                onChange={(event) => setSemitones(Number(event.target.value))}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {STEPS.map((step) => (
              <Button
                key={step}
                size="sm"
                variant={semitones === step ? 'primary' : 'secondary'}
                onClick={() => setSemitones(step)}
                aria-pressed={semitones === step}
              >
                {step > 0 ? `+${step}` : step}
              </Button>
            ))}
          </div>
          <p className="text-sm text-ink-600">
            The pitch is multiplied by {ratio.toFixed(3)}×, which is{' '}
            {semitones === 0
              ? 'no change at all'
              : `${semitones > 0 ? 'up' : 'down'} by ${Math.abs(semitones)} semitone${
                  Math.abs(semitones) === 1 ? '' : 's'
                }`}
            . The length of the recording stays where it was.
          </p>
          <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-[12px] leading-relaxed">
            This is a resample-and-stretch shifter, so the formants of a voice move with the
            pitch — it sounds like the recording was played on a different tape speed, not like a
            voice singing a different note. Small shifts of a few semitones are clean; large ones
            lose some brightness and can pick up a little smearing on sharp transients. A machine
            learning voice changer would do better, but that needs a server, and this does not.
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Pitch shifted and exported as WAV"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void shift()} disabled={!decoded || busy || loading}>
              {busy ? 'Working…' : 'Shift the pitch'}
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
              <StatBox label="Channels" value={decoded.channelCount} tone="blue" />
              <StatBox
                label="Source peak"
                value={formatDb(toDb(peakOf(decoded.channels)))}
                tone="coral"
              />
              <StatBox label="Shift" value={`${semitones > 0 ? '+' : ''}${semitones} st`} tone="mint" />
            </StatRow>
          )}
          {result && (
            <>
              <StatRow>
                <StatBox label="Output length" value={formatDuration(result.duration)} tone="yellow" />
                <StatBox
                  label="Source length"
                  value={formatDuration(decoded?.duration ?? 0)}
                  tone="blue"
                />
                <StatBox
                  label="Output peak"
                  value={formatDb(result.afterPeakDb)}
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
              {decoded && (
                <p className="text-sm text-ink-600">
                  The output measures {formatDuration(result.duration)} against the{' '}
                  {formatDuration(decoded.duration)} of the original
                  {Math.abs(result.duration - decoded.duration) > 0.2
                    ? ' — the stretch rounds to whole sample frames, so a small difference is normal.'
                    : ', so the length was kept.'}{' '}
                  The peak moved from {formatDb(result.beforePeakDb)} to{' '}
                  {formatDb(result.afterPeakDb)}.
                </p>
              )}
            </>
          )}
          {!error && !outError && !result && !loading && (
            <p className="text-sm text-ink-400">
              Choose an audio file, pick how far to move the pitch, then press Shift the pitch.
            </p>
          )}
        </>
      }
    />
  )
}
