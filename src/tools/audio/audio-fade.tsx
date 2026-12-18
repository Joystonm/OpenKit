import { useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { encodeWav, formatDuration, playChannels, useAudioFile, useObjectUrl } from './shared'

type Curve = 'linear' | 'exponential'

/**
 * Audio Fade — fades the start and/or end of a recording.
 *
 * A linear fade ramps the amplitude in a straight line; an exponential fade
 * ramps it in decibels from −60 dB, which sounds more natural to human ears.
 */
export default function AudioFadeTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [curve, setCurve] = useState<Curve>('linear')
  const [fadeIn, setFadeIn] = useState(2)
  const [fadeOut, setFadeOut] = useState(2)
  const [result, setResult] = useState<{ blob: Blob; duration: number; channels: Float32Array[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    setResult(null)
    setOutError(null)
  }, [file, curve, fadeIn, fadeOut])

  useEffect(() => {
    return () => {
      stopRef.current?.()
      stopRef.current = null
    }
  }, [])

  const duration = decoded?.duration ?? 0

  /** Fade lengths that actually fit inside the file. */
  const effective = (): { inSeconds: number; outSeconds: number } => {
    const inSeconds = Math.min(Math.max(0, fadeIn), duration)
    const outSeconds = Math.min(Math.max(0, fadeOut), Math.max(0, duration - inSeconds))
    return { inSeconds, outSeconds }
  }

  const applyFade = async () => {
    if (!decoded || !file) return
    setBusy(true)
    setOutError(null)
    setResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))
      const sampleRate = decoded.sampleRate
      const { inSeconds, outSeconds } = effective()
      const inFrames = Math.round(inSeconds * sampleRate)
      const outFrames = Math.round(outSeconds * sampleRate)
      const length = decoded.channels[0]?.length ?? 0

      const channels = decoded.channels.map((channel) => {
        const output = new Float32Array(channel.length)
        for (let i = 0; i < channel.length; i += 1) {
          let gain = 1
          if (inFrames > 0 && i < inFrames) {
            const t = i / inFrames
            gain = curve === 'linear' ? t : Math.pow(10, (-60 * (1 - t)) / 20)
          }
          if (outFrames > 0 && i >= length - outFrames) {
            const t = (i - (length - outFrames)) / outFrames
            const outGain = curve === 'linear' ? 1 - t : Math.pow(10, (-60 * t) / 20)
            gain = Math.min(gain, outGain)
          }
          output[i] = channel[i] * gain
        }
        return output
      })

      setResult({
        blob: encodeWav(channels, sampleRate),
        duration: length / sampleRate,
        channels,
      })
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not apply that fade.')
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

  const fits = effective()

  return (
    <ToolShell
      inputTitle="Source audio"
      outputTitle="Faded audio"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <span className="label" id="fade-curve-label">
                Curve
              </span>
              <div className="flex gap-2" role="group" aria-labelledby="fade-curve-label">
                <Button
                  size="sm"
                  variant={curve === 'linear' ? 'primary' : 'secondary'}
                  onClick={() => setCurve('linear')}
                  aria-pressed={curve === 'linear'}
                >
                  Linear
                </Button>
                <Button
                  size="sm"
                  variant={curve === 'exponential' ? 'primary' : 'secondary'}
                  onClick={() => setCurve('exponential')}
                  aria-pressed={curve === 'exponential'}
                >
                  Exponential
                </Button>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="fade-in">
                Fade in ({fadeIn.toFixed(1)}s)
              </label>
              <input
                id="fade-in"
                className="w-40 accent-ink"
                type="range"
                min={0}
                max={30}
                step={0.5}
                value={fadeIn}
                onChange={(e) => setFadeIn(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="fade-out">
                Fade out ({fadeOut.toFixed(1)}s)
              </label>
              <input
                id="fade-out"
                className="w-40 accent-ink"
                type="range"
                min={0}
                max={30}
                step={0.5}
                value={fadeOut}
                onChange={(e) => setFadeOut(Number(e.target.value))}
              />
            </div>
          </div>
          <p className="text-sm text-ink-600">
            {curve === 'linear'
              ? 'A linear fade scales the amplitude in a straight line from silence to full level.'
              : 'An exponential fade scales the amplitude in decibels from −60 dB to full level, which follows how loudness is perceived.'}
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Faded in and out"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void applyFade()} disabled={!decoded || busy || loading}>
              {busy ? 'Applying…' : 'Apply fade'}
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
              <StatBox label="Duration" value={formatDuration(duration)} tone="yellow" />
              <StatBox label="Fade in" value={`${fits.inSeconds.toFixed(1)}s`} tone="blue" />
              <StatBox label="Fade out" value={`${fits.outSeconds.toFixed(1)}s`} tone="coral" />
              <StatBox label="Curve" value={curve === 'linear' ? 'Linear' : 'Exponential'} tone="mint" />
            </StatRow>
          )}
          {duration > 0 && fadeIn + fadeOut > duration && (
            <p className="border-2 border-ink bg-accent-yellow px-3 py-2 text-sm">
              The two fades would overlap in a {formatDuration(duration)} file, so the fade-out is
              shortened to {fits.outSeconds.toFixed(1)}s so the two never fight each other.
            </p>
          )}
          {result && (
            <>
              <StatRow>
                <StatBox label="Output length" value={formatDuration(result.duration)} tone="yellow" />
                <StatBox label="Fade in" value={`${fits.inSeconds.toFixed(1)}s`} tone="blue" />
                <StatBox label="Fade out" value={`${fits.outSeconds.toFixed(1)}s`} tone="coral" />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="mint" />
              </StatRow>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={preview}>
                  {playing ? 'Playing…' : 'Preview faded'}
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
                The fade is applied to the decoded samples, so the shape of the fade is exactly what
                the preview plays. The output is a 16-bit PCM WAV file at{' '}
                {decoded?.sampleRate.toLocaleString()} Hz.
              </p>
            </>
          )}
          {!error && !outError && !result && !loading && (
            <p className="text-sm text-ink-400">
              Choose an audio file, set the fade lengths, then press Apply fade.
            </p>
          )}
        </>
      }
    />
  )
}
