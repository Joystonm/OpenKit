import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  applyFade,
  encodeWav,
  playChannels,
  repeatChannels,
  sliceChannels,
  useAudioFile,
  useObjectUrl,
} from './audio-runtime'
import { formatDuration, formatPrecise } from './lib'

/**
 * Audio Loop Builder — trims a section out of a file and turns it into a
 * loop with fades.
 *
 * The clip is taken from the decoded samples, the fades are applied to the
 * whole result (so a repeated loop fades in once at the start and out once at
 * the end), and the export is a real 16-bit PCM WAV file.
 */
export default function AudioLoopBuilderTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const url = useObjectUrl(file)

  const [start, setStart] = useState('0')
  const [length, setLength] = useState('4')
  const [fadeIn, setFadeIn] = useState('50')
  const [fadeOut, setFadeOut] = useState('150')
  const [loopCount, setLoopCount] = useState('2')
  const [playing, setPlaying] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const stopRef = useRef<(() => void) | null>(null)

  // Stop any preview when the component goes away.
  useEffect(
    () => () => {
      stopRef.current?.()
      stopRef.current = null
    },
    [],
  )

  const startSeconds = Math.max(0, Number(start) || 0)
  const lengthSeconds = Math.max(0.05, Number(length) || 0)
  const fadeInSeconds = Math.max(0, Number(fadeIn) || 0) / 1000
  const fadeOutSeconds = Math.max(0, Number(fadeOut) || 0) / 1000
  const count = Math.min(50, Math.max(1, Math.floor(Number(loopCount) || 1)))

  const duration = decoded?.duration ?? 0
  const sampleRate = decoded?.sampleRate ?? 44100

  /** The clipped and faded audio, ready to play or export. */
  const result = useMemo(() => {
    if (!decoded) return null
    const startFrame = Math.min(
      decoded.channels[0]?.length ?? 0,
      Math.round(startSeconds * decoded.sampleRate),
    )
    const endFrame = Math.min(
      decoded.channels[0]?.length ?? 0,
      Math.round((startSeconds + lengthSeconds) * decoded.sampleRate),
    )
    if (endFrame <= startFrame) return null
    const clipped = sliceChannels(decoded.channels, startFrame, endFrame)
    const repeated = repeatChannels(clipped, count)
    const faded = applyFade(
      repeated,
      Math.round(fadeInSeconds * decoded.sampleRate),
      Math.round(fadeOutSeconds * decoded.sampleRate),
    )
    return {
      channels: faded,
      sampleRate: decoded.sampleRate,
      frames: faded[0]?.length ?? 0,
    }
  }, [count, decoded, fadeInSeconds, fadeOutSeconds, lengthSeconds, startSeconds])

  const stopPreview = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
    setPlaying(false)
  }, [])

  const preview = useCallback(() => {
    if (!result) return
    stopRef.current?.()
    const handle = playChannels(result.channels, result.sampleRate)
    stopRef.current = handle.stop
    setPlaying(true)
    window.setTimeout(() => {
      stopRef.current = null
      setPlaying(false)
    }, result.frames / result.sampleRate * 1000 + 120)
  }, [result])

  const exportWav = useCallback(() => {
    if (!result || !file) return
    const blob = encodeWav(result.channels, result.sampleRate)
    downloadBlob(blob, withExtension(file.name, 'wav'))
    setNote(`Exported ${withExtension(file.name, 'wav')} — ${formatBytes(blob.size)}.`)
  }, [file, result])

  const outputSeconds = result ? result.frames / result.sampleRate : 0
  const warnings: string[] = []
  if (decoded && startSeconds + lengthSeconds > duration + 0.001) {
    warnings.push(
      `The selected region runs past the end of the file (${formatDuration(duration)} long), so it was trimmed to the available audio.`,
    )
  }
  if (fadeInSeconds + fadeOutSeconds > lengthSeconds) {
    warnings.push('The fades are longer than the loop itself, so they overlap each other.')
  }
  if (result) {
    const outputBytes = result.frames * result.channels.length * 2
    if (outputBytes > 100 * 1024 * 1024) {
      warnings.push(
        'The result is larger than 100 MB. A 16-bit WAV of this length may be slow to save.',
      )
    }
  }

  return (
    <ToolShell
      inputTitle="Audio file"
      outputTitle="Loop"
      inputAccent="yellow"
      outputAccent="coral"
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*,.mp3,.wav,.m4a,.flac,.ogg"
            label="Drop an audio file here"
            hint="Decoded locally with the Web Audio API"
          />
          {url && (
            <audio
              src={url}
              controls
              aria-label={`Audio file to loop${file ? `: ${file.name}` : ''}`}
              className="w-full border-2 border-ink bg-white"
            >
              Your browser cannot play this audio file.
            </audio>
          )}
          {loading && <p className="text-sm text-ink-600">Decoding the file…</p>}

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="loop-start">
                Loop start (s)
              </label>
              <input
                id="loop-start"
                className="input w-28"
                type="number"
                min={0}
                step={0.01}
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="loop-length">
                Loop length (s)
              </label>
              <input
                id="loop-length"
                className="input w-28"
                type="number"
                min={0.05}
                step={0.01}
                value={length}
                onChange={(e) => setLength(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="loop-count">
                Repeat count
              </label>
              <input
                id="loop-count"
                className="input w-24"
                type="number"
                min={1}
                max={50}
                step={1}
                value={loopCount}
                onChange={(e) => setLoopCount(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="loop-fade-in">
                Fade in (ms)
              </label>
              <input
                id="loop-fade-in"
                className="input w-28"
                type="number"
                min={0}
                step={10}
                value={fadeIn}
                onChange={(e) => setFadeIn(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="loop-fade-out">
                Fade out (ms)
              </label>
              <input
                id="loop-fade-out"
                className="input w-28"
                type="number"
                min={0}
                step={10}
                value={fadeOut}
                onChange={(e) => setFadeOut(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={preview} disabled={!result || playing}>
              {playing ? 'Playing…' : 'Preview loop'}
            </Button>
            <Button variant="ghost" onClick={stopPreview} disabled={!playing}>
              Stop
            </Button>
            <Button variant="dark" onClick={exportWav} disabled={!result}>
              Export WAV
            </Button>
            {file && (
              <Button variant="ghost" onClick={reset}>
                Reset
              </Button>
            )}
          </div>
        </>
      }
      output={
        <div aria-live="polite" className="flex flex-col gap-3">
          {error && <ErrorState message={error} />}
          {result ? (
            <>
              <StatRow>
                <StatBox
                  label="Loop length"
                  value={formatPrecise(lengthSeconds)}
                  tone="yellow"
                  hint={`from ${formatPrecise(startSeconds)}`}
                />
                <StatBox
                  label="Repeats"
                  value={String(count)}
                  tone="blue"
                  hint={`${count} copy${count === 1 ? '' : 'ies'}`}
                />
                <StatBox
                  label="Output length"
                  value={formatPrecise(outputSeconds)}
                  tone="coral"
                />
                <StatBox
                  label="Export size"
                  value={formatBytes(result.frames * result.channels.length * 2)}
                  tone="mint"
                  hint="16-bit PCM WAV"
                />
              </StatRow>
              <StatRow>
                <StatBox
                  label="Sample rate"
                  value={`${sampleRate.toLocaleString()} Hz`}
                  tone="yellow"
                />
                <StatBox
                  label="Channels"
                  value={String(result.channels.length)}
                  tone="blue"
                />
                <StatBox
                  label="Fade in"
                  value={`${Math.round(fadeInSeconds * 1000)} ms`}
                  tone="coral"
                />
                <StatBox
                  label="Fade out"
                  value={`${Math.round(fadeOutSeconds * 1000)} ms`}
                  tone="mint"
                />
              </StatRow>
              {warnings.map((warning) => (
                <p key={warning} className="text-sm text-ink-600">
                  {warning}
                </p>
              ))}
              {note && <p className="text-sm text-ink-600">{note}</p>}
              <p className="text-sm text-ink-600">
                The fades are applied across the whole repeated result, so the export fades in
                once at the start and out once at the end. Each exported file is uncompressed
                16-bit PCM, which is larger than the file you loaded.
              </p>
            </>
          ) : (
            !error && (
              <p className="text-sm text-ink-400">
                Load an audio file to trim a loop out of it.
              </p>
            )
          )}
        </div>
      }
    />
  )
}
