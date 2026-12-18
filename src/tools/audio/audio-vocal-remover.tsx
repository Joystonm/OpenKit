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
  rmsOf,
  toDb,
  useAudioFile,
  useObjectUrl,
} from './shared'
import { midSide } from './lib/dsp'

/**
 * Audio Vocal Remover — takes the centre out of a stereo recording.
 *
 * This is the mid/side method that free plug-ins have always used: the middle
 * signal (the average of the two channels) and the side signal (the
 * difference) are separated, and the middle is subtracted out. Lead vocals
 * are usually in the middle, so they drop away while the rest stays.
 *
 * It is a phase method, not a machine-learning one. It cannot tell a vocal
 * from any other centred sound, and it cannot rescue a vocal that is panned
 * wide.
 */

type Mode = 'remove-centre' | 'keep-centre' | 'keep-sides'

const MODES: { value: Mode; label: string; hint: string }[] = [
  {
    value: 'remove-centre',
    label: 'Remove the centre',
    hint: 'Subtracts the middle signal from both channels. This is the setting that thins out a lead vocal.',
  },
  {
    value: 'keep-centre',
    label: 'Keep the centre only',
    hint: 'Keeps the middle signal and drops everything to the sides. Turns the track into a mono karaoke backing.',
  },
  {
    value: 'keep-sides',
    label: 'Keep the sides only',
    hint: 'Keeps only the difference between the channels. Useful for pulling the room ambience out of a mix.',
  },
]

interface Removed {
  channels: Float32Array[]
  blob: Blob
  duration: number
  beforeRmsDb: number
  afterRmsDb: number
}

export default function AudioVocalRemoverTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [mode, setMode] = useState<Mode>('remove-centre')
  const [strength, setStrength] = useState(1)
  const [result, setResult] = useState<Removed | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    setResult(null)
    setOutError(null)
  }, [file, mode, strength])

  useEffect(() => {
    return () => {
      stopRef.current?.()
      stopRef.current = null
    }
  }, [])

  const isStereo = (decoded?.channelCount ?? 0) >= 2

  const remove = async () => {
    if (!decoded || !file) return
    if (!isStereo) {
      setOutError(
        'This file is mono. There is only one channel, so there is no centre to separate from the sides — nothing was changed.',
      )
      return
    }
    setBusy(true)
    setOutError(null)
    setResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))

      const { mid, side } = midSide(decoded.channels)
      const length = mid.length
      let channels: Float32Array[]

      if (mode === 'remove-centre') {
        channels = [
          new Float32Array(length),
          new Float32Array(length),
        ]
        for (let i = 0; i < length; i += 1) {
          const centre = mid[i] * strength
          channels[0][i] = decoded.channels[0][i] - centre
          channels[1][i] = decoded.channels[1][i] - centre
        }
      } else if (mode === 'keep-centre') {
        channels = [mid.slice(), mid.slice()]
      } else {
        const inverted = new Float32Array(length)
        for (let i = 0; i < length; i += 1) inverted[i] = -side[i]
        channels = [side.slice(), inverted]
      }

      const duration = channels[0]?.length ? channels[0].length / decoded.sampleRate : 0
      setResult({
        channels,
        blob: encodeWav(channels, decoded.sampleRate),
        duration,
        beforeRmsDb: toDb(rmsOf(decoded.channels)),
        afterRmsDb: toDb(rmsOf(channels)),
      })
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not process that audio.')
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

  const active = MODES.find((entry) => entry.value === mode)

  return (
    <ToolShell
      inputTitle="Source audio"
      outputTitle="Separated audio"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Separation mode">
            {MODES.map((entry) => (
              <Button
                key={entry.value}
                size="sm"
                variant={mode === entry.value ? 'primary' : 'secondary'}
                onClick={() => setMode(entry.value)}
                aria-pressed={mode === entry.value}
              >
                {entry.label}
              </Button>
            ))}
          </div>
          {mode === 'remove-centre' && (
            <div>
              <label className="label" htmlFor="vocal-strength">
                How much centre to remove ({Math.round(strength * 100)}%)
              </label>
              <input
                id="vocal-strength"
                type="range"
                className="w-64 accent-ink"
                min={0}
                max={1}
                step={0.05}
                value={strength}
                onChange={(event) => setStrength(Number(event.target.value))}
              />
            </div>
          )}
          <p className="text-sm text-ink-600">{active?.hint}</p>
          <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-[12px] leading-relaxed">
            This is the phase-based mid/side method, not an artificial intelligence separator.
            It reduces whatever sits in the middle of the stereo image — usually the lead vocal,
            but also the bass, the snare and any other centred sound. Turning it up removes more
            centre but leaves more of a hole in the mix. No AI model runs here, so nothing is
            uploaded and the tool works offline.
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop a stereo audio file here"
            hint="Separated and exported as WAV"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          {decoded && !isStereo && (
            <p className="border-2 border-ink bg-accent-coral/40 px-3 py-2 text-sm">
              This file has one channel. The mid/side method needs a stereo recording, so there
              is nothing for this tool to separate.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => void remove()}
              disabled={!decoded || busy || loading || !isStereo}
            >
              {busy ? 'Working…' : 'Separate and download'}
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
                label="Original peak"
                value={formatDb(toDb(peakOf(decoded.channels)))}
                tone="coral"
              />
              <StatBox label="Original RMS" value={formatDb(toDb(rmsOf(decoded.channels)))} tone="mint" />
            </StatRow>
          )}
          {result && (
            <>
              <StatRow>
                <StatBox label="Output length" value={formatDuration(result.duration)} tone="yellow" />
                <StatBox label="Channels" value={result.channels.length} tone="blue" />
                <StatBox
                  label="Level change"
                  value={`${(result.afterRmsDb - result.beforeRmsDb).toFixed(1)} dB`}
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
              <p className="text-sm text-ink-600">
                Removing the centre always takes level with it — that is the sound of the
                subtraction, and a large drop is normal when the setting is turned up. The export
                is written as 16-bit PCM WAVE so it plays identically everywhere.
              </p>
            </>
          )}
          {!error && !outError && !result && !loading && (
            <p className="text-sm text-ink-400">
              Choose a stereo file, pick how much of the centre to remove, then press Separate.
            </p>
          )}
        </>
      }
    />
  )
}
