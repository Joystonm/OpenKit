import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  encodeWav,
  formatDuration,
  peakOf,
  rmsOf,
  toDb,
  formatDb,
  useAudioFile,
  useObjectUrl,
} from './shared'

/**
 * Audio to WAV — re-encodes any decodable audio file as 16-bit PCM WAVE.
 *
 * The RIFF/WAVE header is written by hand so the result opens in any player.
 */
export default function AudioToWavTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [result, setResult] = useState<{ blob: Blob; duration: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const url = useObjectUrl(file)

  const convert = async () => {
    if (!decoded || !file) return
    setBusy(true)
    setOutError(null)
    setResult(null)
    try {
      // Give the browser a frame to paint the "working" state before the
      // synchronous encode blocks the thread.
      await new Promise((resolve) => window.setTimeout(resolve, 0))
      const blob = encodeWav(decoded.channels, decoded.sampleRate)
      setResult({ blob, duration: decoded.duration })
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not encode that file as WAV.')
    } finally {
      setBusy(false)
    }
  }

  const ratio = result && file && file.size > 0 ? result.blob.size / file.size : null

  return (
    <ToolShell
      inputTitle="Source audio"
      outputTitle="WAV file"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              select(files[0] ?? null)
              setResult(null)
              setOutError(null)
            }}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Converted to 16-bit PCM WAVE"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => void convert()}
              disabled={!decoded || busy || loading}
            >
              {busy ? 'Converting…' : 'Convert to WAV'}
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
          {!error && !outError && decoded && file && (
            <StatRow>
              <StatBox label="Source size" value={formatBytes(file.size)} tone="yellow" />
              <StatBox label="Source type" value={file.type || 'unknown'} tone="blue" />
              <StatBox label="Duration" value={formatDuration(decoded.duration)} tone="coral" />
              <StatBox label="Sample rate" value={`${decoded.sampleRate.toLocaleString()} Hz`} tone="mint" />
            </StatRow>
          )}
          {result && (
            <>
              <StatRow>
                <StatBox label="WAV size" value={formatBytes(result.blob.size)} tone="yellow" />
                <StatBox
                  label="Size change"
                  value={ratio !== null ? `${ratio.toFixed(1)}× the source` : '—'}
                  tone="blue"
                />
                <StatBox label="Format" value="WAV (16-bit PCM)" tone="coral" />
                <StatBox label="Duration" value={formatDuration(result.duration)} tone="mint" />
              </StatRow>
              <Button
                variant="primary"
                onClick={() => result && downloadBlob(result.blob, withExtension(file?.name ?? 'audio', 'wav'))}
              >
                Download .wav
              </Button>
              <div className="border-2 border-ink bg-accent-yellow px-3 py-2 text-sm">
                <p>
                  <span className="font-display font-bold">Why the file got bigger. </span>
                  {ratio !== null && ratio > 1 ? (
                    <>
                      The WAV is {ratio.toFixed(1)}× the size of the source because an uncompressed
                      16-bit PCM file stores every sample, while a compressed format stores only
                      what it can reconstruct. That is the honest trade-off: WAV is lossless and
                      opens everywhere, but it takes far more disk space.
                    </>
                  ) : (
                    <>
                      The WAV came out at about the same size as the source, which happens when the
                      source was already uncompressed PCM.
                    </>
                  )}
                </p>
                <p className="mt-2">
                  The browser has no MP3 encoder, so this tool does not offer one. WAV is the only
                  lossless format it can write, and it is the honest choice rather than pretending
                  an MP3 was produced.
                </p>
              </div>
              {decoded && (
                <p className="text-sm text-ink-600">
                  The audio is unchanged apart from being re-encoded: peak {formatDb(toDb(peakOf(decoded.channels)))},
                  RMS {formatDb(toDb(rmsOf(decoded.channels)))}. Decoding resamples the audio to the
                  browser&rsquo;s rate of {decoded.sampleRate.toLocaleString()} Hz, so that is the rate
                  written into the WAV header.
                </p>
              )}
            </>
          )}
          {!error && !outError && !result && !loading && (
            <p className="text-sm text-ink-400">
              Choose an audio file and press Convert to WAV. MP3, AAC/M4A, OGG, FLAC and WAV inputs
              are all readable — if your browser can decode it, this tool can convert it.
            </p>
          )}
        </>
      }
    />
  )
}
