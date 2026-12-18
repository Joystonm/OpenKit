import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { formatDuration, useObjectUrl } from './shared'
import { encodeWav, peakLevel, rmsLevel } from './lib/wav'

/**
 * Video to Audio — pulls the sound out of a video file.
 *
 * The browser's own decoder is used: the file is handed to the Web Audio API,
 * which demuxes the container and decodes the audio track. No video frame is
 * ever decoded and nothing is uploaded.
 */

/** What came out of the file. */
interface Extracted {
  channels: Float32Array[]
  sampleRate: number
  duration: number
  /** The number of audio channels the file had. */
  channelCount: number
}

export default function VideoToAudioTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [extracted, setExtracted] = useState<Extracted | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [start, setStart] = useState(0)
  const [end, setEnd] = useState(0)
  const url = useObjectUrl(file)
  const contextRef = useRef<AudioContext | null>(null)

  useEffect(() => {
    return () => {
      const context = contextRef.current
      contextRef.current = null
      if (context && context.state !== 'closed') void context.close().catch(() => undefined)
    }
  }, [])

  const extract = useCallback(async (chosen: File) => {
    setBusy(true)
    setError(null)
    setExtracted(null)
    try {
      const bytes = await chosen.arrayBuffer()
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) throw new Error('This browser cannot decode audio.')

      const context = contextRef.current ?? new Ctor()
      contextRef.current = context
      if (context.state === 'suspended') await context.resume().catch(() => undefined)

      let buffer: AudioBuffer
      try {
        buffer = await context.decodeAudioData(bytes)
      } catch {
        throw new Error(
          'This browser could not find an audio track in that file. It may have no sound, or it may use a codec the browser does not decode.',
        )
      }

      if (buffer.length === 0) {
        throw new Error('That file decoded to an empty audio track.')
      }

      const channels: Float32Array[] = []
      for (let c = 0; c < buffer.numberOfChannels; c += 1) {
        channels.push(buffer.getChannelData(c).slice())
      }

      setExtracted({
        channels,
        sampleRate: buffer.sampleRate,
        duration: buffer.duration,
        channelCount: buffer.numberOfChannels,
      })
      setStart(0)
      setEnd(buffer.duration)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the audio from that file.')
    } finally {
      setBusy(false)
    }
  }, [])

  const onFiles = useCallback(
    (files: File[]) => {
      const chosen = files[0] ?? null
      setFile(chosen)
      if (chosen) void extract(chosen)
      else {
        setExtracted(null)
        setError(null)
      }
    },
    [extract],
  )

  /** The part of the audio between the start and end points. */
  const trimmed = useMemo(() => {
    if (!extracted) return null
    const from = Math.max(0, Math.min(start, extracted.duration))
    const to = Math.max(from, Math.min(end, extracted.duration))
    const first = Math.floor(from * extracted.sampleRate)
    const last = Math.min(extracted.channels[0]?.length ?? 0, Math.ceil(to * extracted.sampleRate))
    if (last <= first) return null
    return extracted.channels.map((channel) => channel.slice(first, last))
  }, [end, extracted, start])

  const download = useCallback(() => {
    if (!trimmed || !extracted) return
    const blob = encodeWav(trimmed, extracted.sampleRate)
    downloadBlob(blob, withExtension(file?.name ?? 'audio', 'wav'))
  }, [extracted, file, trimmed])

  const peak = extracted ? peakLevel(extracted.channels) : 0
  const rms = extracted ? rmsLevel(extracted.channels) : 0
  const outLength = trimmed ? trimmed[0].length / (extracted?.sampleRate ?? 1) : 0

  return (
    <ToolShell
      inputTitle="Video file"
      outputTitle="Audio"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={onFiles}
            accept="video/*,.mp4,.mov,.webm,.mkv,.avi,.m4v"
            label="Drop a video file here"
            hint="Only the sound is decoded — the pictures are never touched"
          />
          {url && (
            <video
              src={url}
              controls
              playsInline
              className="max-h-[220px] w-full border-2 border-ink bg-black"
            />
          )}
          {busy && <p className="text-sm text-ink-600">Decoding the audio track…</p>}
        </>
      }
      settings={
        extracted ? (
          <div className="card flex flex-wrap items-end gap-4 p-4">
            <div>
              <label className="label" htmlFor="vta-start">
                Start (seconds)
              </label>
              <input
                id="vta-start"
                className="input w-28"
                type="number"
                min={0}
                max={extracted.duration}
                step={0.1}
                value={start}
                onChange={(e) => setStart(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="vta-end">
                End (seconds)
              </label>
              <input
                id="vta-end"
                className="input w-28"
                type="number"
                min={0}
                max={extracted.duration}
                step={0.1}
                value={end}
                onChange={(e) => setEnd(Number(e.target.value))}
              />
            </div>
            <Button variant="primary" onClick={download} disabled={busy || outLength <= 0}>
              Download the audio
            </Button>
          </div>
        ) : null
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {busy && <p className="text-sm text-ink-600">Decoding the audio track…</p>}
          {extracted && (
            <>
              <StatRow>
                <StatBox label="Audio length" value={formatDuration(extracted.duration)} tone="yellow" />
                <StatBox
                  label="Sample rate"
                  value={`${extracted.sampleRate.toLocaleString()} Hz`}
                  tone="blue"
                />
                <StatBox
                  label="Channels"
                  value={extracted.channelCount === 1 ? 'Mono' : `${extracted.channelCount} channels`}
                  tone="coral"
                />
                <StatBox label="File size" value={file ? formatBytes(file.size) : '—'} tone="mint" />
              </StatRow>
              <StatRow>
                <StatBox label="Exported length" value={formatDuration(outLength)} tone="yellow" />
                <StatBox
                  label="Peak"
                  value={peak > 0 ? `${(20 * Math.log10(peak)).toFixed(1)} dBFS` : '−∞ dBFS'}
                  tone="blue"
                />
                <StatBox
                  label="Average"
                  value={rms > 0 ? `${(20 * Math.log10(rms)).toFixed(1)} dBFS` : '−∞ dBFS'}
                  tone="coral"
                />
                <StatBox
                  label="Output"
                  value="16-bit PCM WAV"
                  tone="mint"
                  hint="lossless"
                />
              </StatRow>
              <p className="border-2 border-ink bg-accent-blue/20 px-3 py-2 text-[12px] leading-relaxed">
                The browser decoded the sound of the file and nothing else — the pictures are never
                read. The export is a lossless WAVE file, because browsers can decode audio but
                cannot encode it. A file with no sound, or one whose audio the browser does not
                support, is reported rather than silently producing an empty file.
              </p>
            </>
          )}
          {!extracted && !error && !busy && (
            <p className="text-sm text-ink-400">Choose a video file to take the sound out of it.</p>
          )}
        </>
      }
    />
  )
}
