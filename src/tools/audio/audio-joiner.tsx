import { useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  conformChannels,
  decodeAudioFile,
  encodeWav,
  formatDuration,
  type DecodedAudio,
} from './shared'

interface Clip {
  file: File
  url: string
  decoded: DecodedAudio
}

/**
 * Audio Joiner — concatenates several audio files into one.
 *
 * Clips can be separated by a gap of silence, or overlapped with an
 * equal-power crossfade so the join does not click.
 */
export default function AudioJoinerTool(_props: ToolComponentProps) {
  const [clips, setClips] = useState<Clip[]>([])
  const [crossfade, setCrossfade] = useState(0)
  const [gap, setGap] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; duration: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const clipsRef = useRef<Clip[]>([])
  clipsRef.current = clips

  useEffect(() => {
    return () => {
      for (const clip of clipsRef.current) URL.revokeObjectURL(clip.url)
    }
  }, [])

  const addFiles = async (files: File[]) => {
    setError(null)
    const added: Clip[] = []
    for (const file of files) {
      try {
        const decoded = await decodeAudioFile(file)
        added.push({ file, url: URL.createObjectURL(file), decoded })
      } catch (e) {
        setError(
          e instanceof Error
            ? `"${file.name}" could not be decoded: ${e.message}`
            : `"${file.name}" could not be decoded by this browser.`,
        )
      }
    }
    if (added.length > 0) setClips((previous) => [...previous, ...added])
  }

  const removeClip = (index: number) => {
    setClips((previous) => {
      const target = previous[index]
      if (target) URL.revokeObjectURL(target.url)
      return previous.filter((_, i) => i !== index)
    })
    setResult(null)
  }

  const moveClip = (index: number, direction: -1 | 1) => {
    setClips((previous) => {
      const next = [...previous]
      const target = index + direction
      if (target < 0 || target >= next.length) return previous
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
    setResult(null)
  }

  const join = async () => {
    if (clips.length < 2) {
      setError('Add at least two audio files to join.')
      return
    }
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))
      const sampleRate = clips[0].decoded.sampleRate
      const channelCount = Math.max(...clips.map((clip) => clip.decoded.channelCount))

      let accumulated: Float32Array[] = conformChannels(
        clips[0].decoded.channels,
        channelCount,
      ).map((channel) => channel.slice())

      for (let i = 1; i < clips.length; i += 1) {
        setStatus(`Joining clip ${i + 1} of ${clips.length}…`)
        const incoming = conformChannels(clips[i].decoded.channels, channelCount)

        if (crossfade > 0) {
          const overlap = Math.min(
            Math.round(crossfade * sampleRate),
            accumulated[0]?.length ?? 0,
            incoming[0]?.length ?? 0,
          )
          if (overlap > 0) {
            const tailStart = (accumulated[0]?.length ?? 0) - overlap
            for (let c = 0; c < channelCount; c += 1) {
              const acc = accumulated[c]
              const inc = incoming[c]
              for (let s = 0; s < overlap; s += 1) {
                // Equal-power crossfade: the sum of the two squares stays
                // constant, so the join neither dips nor boosts.
                const t = (s + 0.5) / overlap
                const a = acc[tailStart + s]
                const b = inc[s]
                acc[tailStart + s] = a * Math.cos((t * Math.PI) / 2) + b * Math.sin((t * Math.PI) / 2)
              }
            }
            accumulated = accumulated.map((acc, c) => {
              const incomingChannel = incoming[c] ?? incoming[0]
              const tail = incomingChannel ? incomingChannel.slice(overlap) : new Float32Array(0)
              const merged = new Float32Array(acc.length + tail.length)
              merged.set(acc, 0)
              // The blended region already occupies the last `overlap` samples
              // of `acc`, so the incoming tail starts right after them.
              merged.set(tail, acc.length)
              return merged
            })
          } else {
            accumulated = appendAll(accumulated, incoming)
          }
        } else {
          accumulated = appendAll(accumulated, incoming)
        }

        if (crossfade === 0 && gap > 0) {
          const silence = new Float32Array(Math.round(gap * sampleRate))
          accumulated = accumulated.map((channel) => {
            const merged = new Float32Array(channel.length + silence.length)
            merged.set(channel, 0)
            return merged
          })
        }
      }

      setStatus('Writing the WAV file…')
      const blob = encodeWav(accumulated, sampleRate)
      const duration = accumulated[0]?.length ? accumulated[0].length / sampleRate : 0
      setResult({ blob, duration })
      setStatus(`Joined ${clips.length} files.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join those audio files.')
      setStatus('')
    } finally {
      setBusy(false)
    }
  }

  const resetAll = () => {
    setClips((previous) => {
      for (const clip of previous) URL.revokeObjectURL(clip.url)
      return []
    })
    setResult(null)
    setError(null)
    setStatus('')
    setCrossfade(0)
    setGap(0)
  }

  const totalDuration = clips.reduce((sum, clip) => sum + clip.decoded.duration, 0)
  const channelMismatch = new Set(clips.map((clip) => clip.decoded.channelCount)).size > 1

  return (
    <ToolShell
      inputTitle="Audio files"
      outputTitle="Joined audio"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="join-crossfade">
                Crossfade ({crossfade.toFixed(2)}s)
              </label>
              <input
                id="join-crossfade"
                className="w-40 accent-ink"
                type="range"
                min={0}
                max={5}
                step={0.05}
                value={crossfade}
                onChange={(e) => setCrossfade(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="join-gap">
                Silence gap ({gap.toFixed(2)}s)
              </label>
              <input
                id="join-gap"
                className="w-40 accent-ink"
                type="range"
                min={0}
                max={5}
                step={0.05}
                value={gap}
                onChange={(e) => setGap(Number(e.target.value))}
              />
            </div>
          </div>
          <p className="text-sm text-ink-600">
            A crossfade overlaps the end of one clip with the start of the next and blends them, so
            the join does not click. A gap inserts silence instead. The two cannot be used together
            — the gap is skipped whenever a crossfade is applied.
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void addFiles(files)}
            accept="audio/*"
            multiple
            label="Drop audio files here"
            hint="They are joined in the order you add them"
          />
          {clips.length > 0 && (
            <ol className="flex flex-col gap-2">
              {clips.map((clip, index) => (
                <li
                  key={clip.url}
                  className="flex flex-wrap items-center gap-2 border-2 border-ink bg-white px-3 py-2"
                >
                  <span className="font-display font-bold">{index + 1}.</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{clip.file.name}</span>
                  <span className="font-mono text-xs text-ink-600">
                    {formatDuration(clip.decoded.duration)} ·{' '}
                    {clip.decoded.channelCount === 1 ? 'mono' : 'stereo+'}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => moveClip(index, -1)}
                    disabled={busy || index === 0}
                    aria-label={`Move ${clip.file.name} earlier`}
                  >
                    ↑
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => moveClip(index, 1)}
                    disabled={busy || index === clips.length - 1}
                    aria-label={`Move ${clip.file.name} later`}
                  >
                    ↓
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => removeClip(index)}
                    disabled={busy}
                    aria-label={`Remove ${clip.file.name}`}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => void join()}
              disabled={busy || clips.length < 2}
            >
              {busy ? 'Joining…' : 'Join files'}
            </Button>
            {clips.length > 0 && (
              <Button variant="ghost" onClick={resetAll} disabled={busy}>
                Reset
              </Button>
            )}
          </div>
          {busy && <p className="text-sm text-ink-600">{status}</p>}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          <StatRow>
            <StatBox label="Files" value={clips.length} tone="yellow" />
            <StatBox label="Combined length" value={formatDuration(totalDuration)} tone="blue" />
            <StatBox
              label="Channels"
              value={clips.length ? `${Math.max(...clips.map((c) => c.decoded.channelCount))} (output)` : '—'}
              tone="coral"
            />
            <StatBox
              label="Format"
              value="WAV (16-bit PCM)"
              tone="mint"
            />
          </StatRow>
          {result ? (
            <>
              <StatRow>
                <StatBox label="Output length" value={formatDuration(result.duration)} tone="yellow" />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="blue" />
              </StatRow>
              <Button variant="primary" onClick={() => result && downloadBlob(result.blob, 'joined-audio.wav')}>
                Download .wav
              </Button>
              <p className="text-sm text-ink-600">
                The joined file runs {formatDuration(result.duration)} against a combined source of{' '}
                {formatDuration(totalDuration)}
                {crossfade > 0
                  ? `, with ${crossfade.toFixed(2)}s of crossfade between clips.`
                  : gap > 0
                    ? `, with ${gap.toFixed(2)}s of silence between clips.`
                    : ', butt-joined with no overlap or gap.'}
                {channelMismatch
                  ? ' The files had different channel counts, so they were converted to a common layout.'
                  : ''}
              </p>
            </>
          ) : (
            !error && (
              <p className="text-sm text-ink-400">
                {clips.length >= 2
                  ? 'Press Join files to combine them into a single WAV.'
                  : 'Add two or more audio files to join them.'}
              </p>
            )
          )}
        </>
      }
    />
  )
}

/** Concatenate two equal-channel groups end to end. */
function appendAll(a: Float32Array[], b: Float32Array[]): Float32Array[] {
  return a.map((channel, c) => {
    const other = b[c] ?? b[0]
    const merged = new Float32Array(channel.length + (other?.length ?? 0))
    merged.set(channel, 0)
    if (other) merged.set(other, channel.length)
    return merged
  })
}
