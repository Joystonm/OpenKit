import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, downloadText, formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { encodeWav, useAudioFile, useObjectUrl } from './shared'
import { detectTempo, formatBeatTime, type BeatResult } from './lib/beat'

/**
 * Audio BPM Detector — finds the tempo and the beats of a track.
 *
 * The onset envelope is built from the spectral flux of every frame. A beat
 * tracker then walks that envelope looking for the sequence of beats that best
 * fits each tempo in turn, and the tempo whose beats land on the onsets most
 * often is the answer. A click track can be exported to check the result
 * against the music.
 */

/** The frequency of the click in the exported click track. */
const CLICK_FREQUENCY = 1500

/** How long a single click lasts, in seconds. */
const CLICK_LENGTH = 0.05

export default function AudioBpmDetectorTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [result, setResult] = useState<BeatResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const [clickBlob, setClickBlob] = useState<Blob | null>(null)
  const [clickSize, setClickSize] = useState(0)
  const url = useObjectUrl(file)

  useEffect(() => {
    setResult(null)
    setOutError(null)
    setClickBlob(null)
    setClickSize(0)
  }, [file])

  const analyse = async () => {
    if (!decoded) return
    setBusy(true)
    setOutError(null)
    setResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))
      const found = detectTempo(decoded.channels, decoded.sampleRate)
      if (!found) {
        setOutError(
          'No steady pulse was found in this file. It may be too short, or it may not be a piece of music with a beat.',
        )
        return
      }
      setResult(found)
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not analyse that audio.')
    } finally {
      setBusy(false)
    }
  }

  /** Build a click track, either on its own or mixed under the music. */
  const buildClick = (withMusic: boolean) => {
    if (!decoded || !result) return
    const length = decoded.channels[0]?.length ?? 0
    const channels = decoded.channels.map((channel) => {
      const copy = withMusic ? channel.slice() : new Float32Array(length)
      return copy
    })

    const clickSamples = Math.max(1, Math.round(CLICK_LENGTH * decoded.sampleRate))

    for (const beat of result.beats) {
      const start = Math.round(beat * decoded.sampleRate)
      for (let i = 0; i < clickSamples; i += 1) {
        const index = start + i
        if (index < 0 || index >= length) break
        const envelope = Math.exp((-6 * i) / clickSamples)
        const sample = 0.55 * envelope * Math.sin((2 * Math.PI * CLICK_FREQUENCY * i) / decoded.sampleRate)
        for (const channel of channels) {
          channel[index] += sample
        }
      }
    }

    const blob = encodeWav(channels, decoded.sampleRate)
    setClickBlob(blob)
    setClickSize(blob.size)
  }

  const saveBeats = () => {
    if (!result || !file) return
    const rows = ['index,time_seconds']
    result.beats.forEach((beat, index) => rows.push(`${index + 1},${beat.toFixed(3)}`))
    downloadText(rows.join('\n'), `${file.name.replace(/\.[^.]+$/, '')}-beats.csv`, 'text/csv')
  }

  const beats = useMemo(() => result?.beats.slice(0, 200) ?? [], [result])

  return (
    <ToolShell
      inputTitle="Track to analyse"
      outputTitle="Tempo"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="The beat is found in your browser"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void analyse()} disabled={!decoded || busy || loading}>
              {busy ? 'Analysing…' : 'Detect the beat'}
            </Button>
            {file && (
              <Button variant="ghost" onClick={reset} disabled={busy}>
                Reset
              </Button>
            )}
          </div>
          {loading && <p className="text-sm text-ink-600">Decoding the file…</p>}
          {busy && (
            <p className="text-sm text-ink-600">
              Trying every tempo against the onsets of the track — long tracks take a moment.
            </p>
          )}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {outError && <ErrorState message={outError} />}
          {result && (
            <>
              <StatRow>
                <StatBox label="Tempo" value={`${result.bpm.toFixed(1)} BPM`} tone="yellow" />
                <StatBox label="Rounded" value={`${result.rounded} BPM`} tone="blue" />
                <StatBox
                  label="Beat fit"
                  value={`${Math.round(result.confidence * 100)}%`}
                  tone="coral"
                />
                <StatBox label="Beats found" value={result.beats.length} tone="mint" />
              </StatRow>

              {result.beats.length === 0 && (
                <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
                  A tempo of {result.bpm.toFixed(1)} BPM was found, but no individual beats stood
                  out clearly enough to list. The file may be very sparse or very quiet.
                </p>
              )}

              {result.beats.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => buildClick(true)}>
                    Build a click track over the music
                  </Button>
                  <Button variant="secondary" onClick={() => buildClick(false)}>
                    Build a click track on its own
                  </Button>
                  <Button variant="ghost" onClick={saveBeats}>
                    Save the beats as CSV
                  </Button>
                </div>
              )}

              {clickBlob && (
                <div className="border-2 border-ink bg-accent-mint p-3">
                  <p className="font-display text-[11px] font-bold uppercase tracking-widest">
                    Click track ready
                  </p>
                  <p className="mt-1 text-[12px] text-ink-600">
                    {formatBytes(clickSize)} of 16-bit PCM WAVE. Play it and check whether the
                    clicks land on the beat.
                  </p>
                  <div className="mt-2">
                    <Button
                      variant="dark"
                      onClick={() =>
                        downloadBlob(
                          clickBlob,
                          `${file?.name.replace(/\.[^.]+$/, '') ?? 'track'}-click.wav`,
                        )
                      }
                    >
                      Download the click track
                    </Button>
                  </div>
                </div>
              )}

              {beats.length > 0 && (
                <div className="border-2 border-ink bg-card p-3">
                  <p className="font-display text-[11px] font-bold uppercase tracking-widest">
                    The beats
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-1">
                    {beats.map((beat, index) => (
                      <li
                        key={index}
                        className="border border-ink bg-accent-yellow/40 px-1.5 py-0.5 font-mono text-[11px]"
                      >
                        {formatBeatTime(beat)}
                      </li>
                    ))}
                  </ul>
                  {result.beats.length > beats.length && (
                    <p className="mt-2 text-[12px] text-ink-600">
                      …and {result.beats.length - beats.length} more. The CSV has all of them.
                    </p>
                  )}
                </div>
              )}

              <p className="border-2 border-ink bg-accent-blue/20 px-3 py-2 text-[12px] leading-relaxed">
                The tempo comes from the beat sequence that best fits the onsets of the track,
                so it is the pulse the track actually has. Many pop songs sit near 120 BPM and
                are often counted as double time — if the number looks half of what you hear,
                check the click track against the drums before trusting it.
              </p>
            </>
          )}
          {!error && !outError && !result && !loading && !busy && (
            <p className="text-sm text-ink-400">
              Choose a track and press Detect the beat.
            </p>
          )}
        </>
      }
    />
  )
}
