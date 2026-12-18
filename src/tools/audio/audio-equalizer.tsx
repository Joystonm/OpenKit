import { useEffect, useMemo, useRef, useState } from 'react'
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
  toDb,
  useAudioFile,
  useObjectUrl,
} from './shared'
import { applyEqualizer, limitPeak, type EqBand } from './lib/dsp'

/**
 * Audio Equalizer — a seven band graphic equaliser.
 *
 * Each band is a real biquad filter that is applied to the decoded samples, so
 * what you hear is what is written into the file.
 */

/** The centre frequencies of the bands, in hertz. */
const FREQUENCIES = [60, 150, 400, 1000, 2400, 6000, 12000]

/** The labels shown next to the sliders. */
const LABELS = ['60 Hz', '150 Hz', '400 Hz', '1 kHz', '2.4 kHz', '6 kHz', '12 kHz']

/** A named set of band gains. */
const PRESETS: { name: string; gains: number[] }[] = [
  { name: 'Flat', gains: [0, 0, 0, 0, 0, 0, 0] },
  { name: 'Rock', gains: [5, 4, -2, -3, 2, 5, 6] },
  { name: 'Pop', gains: [-2, 3, 4, 2, 0, -2, -2] },
  { name: 'Jazz', gains: [4, 3, 1, 2, -2, -2, 1] },
  { name: 'Classical', gains: [3, 3, -2, -2, -1, 2, 4] },
  { name: 'Bass boost', gains: [8, 6, 3, 0, 0, 0, 0] },
  { name: 'Treble boost', gains: [0, 0, 0, 0, 2, 5, 8] },
  { name: 'Vocal', gains: [-3, -2, 2, 5, 4, 1, -1] },
]

/** The widest a band may be moved, in decibels. */
const MAX_GAIN = 12

interface Equalised {
  channels: Float32Array[]
  blob: Blob
  duration: number
  beforePeakDb: number
  afterPeakDb: number
  clipped: boolean
}

export default function AudioEqualizerTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [gains, setGains] = useState<number[]>([0, 0, 0, 0, 0, 0, 0])
  const [outputGain, setOutputGain] = useState(0)
  const [protect, setProtect] = useState(true)
  const [result, setResult] = useState<Equalised | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    setResult(null)
    setOutError(null)
  }, [file, gains, outputGain, protect])

  useEffect(() => {
    return () => {
      stopRef.current?.()
      stopRef.current = null
    }
  }, [])

  const bands = useMemo<EqBand[]>(
    () => FREQUENCIES.map((frequency, index) => ({ frequency, gain: gains[index] ?? 0 })),
    [gains],
  )

  const setGain = (index: number, value: number) => {
    setGains((current) => current.map((gain, i) => (i === index ? value : gain)))
  }

  const apply = async () => {
    if (!decoded || !file) return
    setBusy(true)
    setOutError(null)
    setResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))
      const beforePeak = peakOf(decoded.channels)
      let channels = applyEqualizer(decoded.channels, decoded.sampleRate, bands)

      if (outputGain !== 0) {
        const factor = Math.pow(10, outputGain / 20)
        channels = channels.map((channel) => {
          const copy = new Float32Array(channel.length)
          for (let i = 0; i < channel.length; i += 1) copy[i] = channel[i] * factor
          return copy
        })
      }

      const afterGainPeak = peakOf(channels)
      const clipped = afterGainPeak > 1
      if (protect && clipped) {
        channels = limitPeak(channels, 0.99)
      }

      const duration = channels[0]?.length ? channels[0].length / decoded.sampleRate : 0
      setResult({
        channels,
        blob: encodeWav(channels, decoded.sampleRate),
        duration,
        beforePeakDb: toDb(beforePeak),
        afterPeakDb: toDb(peakOf(channels)),
        clipped,
      })
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not equalise that audio.')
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

  const preset = PRESETS.find((entry) => entry.name === 'Flat')

  return (
    <ToolShell
      inputTitle="Source audio"
      outputTitle="Equalised audio"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-4 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="label">Presets</span>
            {PRESETS.map((entry) => (
              <Button
                key={entry.name}
                size="sm"
                variant={
                  entry.gains.every((gain, index) => gain === (gains[index] ?? 0))
                    ? 'primary'
                    : 'secondary'
                }
                onClick={() => setGains(entry.gains)}
                aria-pressed={entry.gains.every((gain, index) => gain === (gains[index] ?? 0))}
              >
                {entry.name}
              </Button>
            ))}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setGains(preset ? preset.gains : [0, 0, 0, 0, 0, 0, 0])}
            >
              Reset to flat
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {FREQUENCIES.map((frequency, index) => (
              <div key={frequency} className="min-w-0 border-2 border-ink bg-card p-2">
                <label className="label" htmlFor={`eq-band-${index}`}>
                  {LABELS[index]}
                </label>
                <input
                  id={`eq-band-${index}`}
                  type="range"
                  className="w-full accent-ink"
                  min={-MAX_GAIN}
                  max={MAX_GAIN}
                  step={0.5}
                  value={gains[index] ?? 0}
                  onChange={(event) => setGain(index, Number(event.target.value))}
                />
                <div className="text-center font-mono text-[12px]">
                  {gains[index] && gains[index] > 0 ? '+' : ''}
                  {(gains[index] ?? 0).toFixed(1)} dB
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="label" htmlFor="eq-output">
                Output level ({outputGain >= 0 ? '+' : ''}
                {outputGain.toFixed(1)} dB)
              </label>
              <input
                id="eq-output"
                type="range"
                className="w-48 accent-ink"
                min={-12}
                max={12}
                step={0.5}
                value={outputGain}
                onChange={(event) => setOutputGain(Number(event.target.value))}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#171717]"
                checked={protect}
                onChange={(event) => setProtect(event.target.checked)}
              />
              Protect against clipping
            </label>
          </div>

          <p className="text-sm text-ink-600">
            The lowest band is a low shelf and the highest is a high shelf; the five in between
            are bell filters. The whole chain is applied to the samples before the file is written,
            so the result is a real equalised recording rather than a setting that only exists in
            the player.
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Equalised and exported as WAV"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void apply()} disabled={!decoded || busy || loading}>
              {busy ? 'Working…' : 'Apply equaliser'}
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
              <StatBox label="Bands moved" value={gains.filter((g) => g !== 0).length} tone="mint" />
            </StatRow>
          )}
          {result && (
            <>
              <StatRow>
                <StatBox label="Output length" value={formatDuration(result.duration)} tone="yellow" />
                <StatBox
                  label="Source peak"
                  value={formatDb(result.beforePeakDb)}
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
              {result.clipped && (
                <p className="border-2 border-ink bg-accent-coral/40 px-3 py-2 text-sm">
                  <span className="font-display font-bold">Boosting pushed the signal past full scale. </span>
                  {protect
                    ? 'The output was scaled back so that nothing clips, which costs a little level.'
                    : 'Nothing was scaled back, so the loudest samples are flat-topped in the file.'}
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
              Choose an audio file, move the bands, then press Apply equaliser.
            </p>
          )}
        </>
      }
    />
  )
}
