import { useEffect, useState } from 'react'
import JSZip from 'jszip'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, safeFilename } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { encodeWav, formatDuration, sliceChannels, useAudioFile, useObjectUrl } from './shared'

type Mode = 'length' | 'count'

/**
 * Audio Splitter — cuts a long file into shorter ones.
 *
 * Either every N seconds, or into a fixed number of equal parts. The parts
 * are delivered as a ZIP of WAV files.
 */
export default function AudioSplitterTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [mode, setMode] = useState<Mode>('length')
  const [chunkSeconds, setChunkSeconds] = useState(30)
  const [partCount, setPartCount] = useState(4)
  const [result, setResult] = useState<{ blob: Blob; count: number; parts: string[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    setResult(null)
    setOutError(null)
  }, [file, mode, chunkSeconds, partCount])

  /** Work out the cut points for the current settings. */
  const plan = (): number[] => {
    if (!decoded) return []
    const total = decoded.duration
    if (mode === 'count') {
      const parts = Math.max(1, Math.min(200, Math.floor(partCount)))
      const size = total / parts
      return Array.from({ length: parts }, (_, i) => Math.min(total, (i + 1) * size))
    }
    const size = Math.max(1, chunkSeconds)
    const boundaries: number[] = []
    for (let t = size; t < total; t += size) boundaries.push(t)
    boundaries.push(total)
    return boundaries
  }

  const split = async () => {
    if (!decoded || !file) return
    setBusy(true)
    setOutError(null)
    setResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))
      const sampleRate = decoded.sampleRate
      const boundaries = plan()
      if (boundaries.length === 0) {
        setOutError('That file is too short to split.')
        return
      }

      const zip = new JSZip()
      const base = safeFilename(file.name.replace(/\.[^.]+$/, ''), 'audio')
      const names: string[] = []
      let previous = 0
      for (let i = 0; i < boundaries.length; i += 1) {
        const end = boundaries[i]
        const slice = sliceChannels(decoded.channels, previous * sampleRate, end * sampleRate)
        const name = `${base}-part-${String(i + 1).padStart(2, '0')}.wav`
        zip.file(name, encodeWav(slice, sampleRate))
        names.push(name)
        previous = end
      }

      const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' })
      setResult({ blob, count: names.length, parts: names })
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not split that audio file.')
    } finally {
      setBusy(false)
    }
  }

  const boundaries = plan()
  const expectedParts = boundaries.length

  return (
    <ToolShell
      inputTitle="Source audio"
      outputTitle="Split audio"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <span className="label" id="split-mode-label">
                Split by
              </span>
              <div className="flex gap-2" role="group" aria-labelledby="split-mode-label">
                <Button
                  size="sm"
                  variant={mode === 'length' ? 'primary' : 'secondary'}
                  onClick={() => setMode('length')}
                  aria-pressed={mode === 'length'}
                >
                  Fixed length
                </Button>
                <Button
                  size="sm"
                  variant={mode === 'count' ? 'primary' : 'secondary'}
                  onClick={() => setMode('count')}
                  aria-pressed={mode === 'count'}
                >
                  Number of parts
                </Button>
              </div>
            </div>
            {mode === 'length' ? (
              <div>
                <label className="label" htmlFor="split-length">
                  Length of each part ({chunkSeconds}s)
                </label>
                <input
                  id="split-length"
                  className="w-40 accent-ink"
                  type="range"
                  min={1}
                  max={300}
                  step={1}
                  value={chunkSeconds}
                  onChange={(e) => setChunkSeconds(Number(e.target.value))}
                />
              </div>
            ) : (
              <div>
                <label className="label" htmlFor="split-count">
                  Number of parts ({partCount})
                </label>
                <input
                  id="split-count"
                  className="w-40 accent-ink"
                  type="range"
                  min={2}
                  max={50}
                  step={1}
                  value={partCount}
                  onChange={(e) => setPartCount(Number(e.target.value))}
                />
              </div>
            )}
          </div>
          {decoded && (
            <p className="text-sm text-ink-600">
              This will produce {expectedParts} part{expectedParts === 1 ? '' : 's'} from a{' '}
              {formatDuration(decoded.duration)} file.
              {mode === 'count'
                ? ' The parts are equal in length; the last one absorbs any rounding remainder.'
                : ' The final part is whatever is left over.'}
            </p>
          )}
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Split into a ZIP of WAV files"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void split()} disabled={!decoded || busy || loading}>
              {busy ? 'Splitting…' : 'Split audio'}
            </Button>
            {file && (
              <Button variant="ghost" onClick={reset} disabled={busy}>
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
              <StatBox label="Parts" value={expectedParts} tone="blue" />
              <StatBox
                label="Part length"
                value={
                  mode === 'count' && expectedParts > 0
                    ? formatDuration(decoded.duration / expectedParts)
                    : `${chunkSeconds}s`
                }
                tone="coral"
              />
              <StatBox label="Format" value="WAV (16-bit PCM)" tone="mint" />
            </StatRow>
          )}
          {result && (
            <>
              <StatRow>
                <StatBox label="Files created" value={result.count} tone="yellow" />
                <StatBox label="ZIP size" value={formatBytes(result.blob.size)} tone="blue" />
                <StatBox label="Source size" value={file ? formatBytes(file.size) : '—'} tone="coral" />
                <StatBox label="Format" value="WAV (16-bit PCM)" tone="mint" />
              </StatRow>
              <Button
                variant="primary"
                onClick={() =>
                  result &&
                  downloadBlob(result.blob, `${safeFilename(file?.name.replace(/\.[^.]+$/, '') ?? 'audio', 'audio')}-split.zip`)
                }
              >
                Download .zip
              </Button>
              <div className="border-2 border-ink bg-card px-3 py-2 text-sm">
                <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                  In the archive
                </h3>
                <ul className="mt-2 max-h-40 overflow-y-auto font-mono text-xs text-ink-600">
                  {result.parts.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
              </div>
              <p className="text-sm text-ink-600">
                Each part is a real 16-bit PCM WAV file that plays on its own. They are stored
                uncompressed inside the ZIP, so the archive is about the same size as the original
                audio would be once written as WAV.
              </p>
            </>
          )}
          {!error && !outError && !result && !loading && (
            <p className="text-sm text-ink-400">
              Choose an audio file, choose how to split it, then press Split audio.
            </p>
          )}
        </>
      }
    />
  )
}
