import { useEffect, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  estimateBitrateKbps,
  formatDb,
  formatDuration,
  parseWavHeader,
  peakOf,
  rmsOf,
  sniffAudioContainer,
  toDb,
  useAudioFile,
  useObjectUrl,
} from './shared'

interface Details {
  container: string | null
  /** True when the file really is a RIFF/WAVE container. */
  isWav: boolean
  /** Sample rate and bit depth read from a WAV header, when present. */
  wavSampleRate: number | null
  wavBitDepth: number | null
  wavChannels: number | null
  /** True when the decoder resampled the file to the context rate. */
  resampled: boolean
}

/**
 * Audio Info — reports what is actually inside an audio file.
 *
 * Every number comes from either the file's own header or from the decoded
 * samples, never from an estimate presented as fact.
 */
export default function AudioInfoTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [details, setDetails] = useState<Details | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    let cancelled = false
    const inspect = async () => {
      if (!file) {
        setDetails(null)
        return
      }
      const container = await sniffAudioContainer(file)
      let wavSampleRate: number | null = null
      let wavBitDepth: number | null = null
      let wavChannels: number | null = null
      let isWav = false
      if (container && container.startsWith('WAV')) {
        try {
          const header = parseWavHeader(new Uint8Array(await file.arrayBuffer()))
          if (header) {
            isWav = true
            wavSampleRate = header.sampleRate
            wavBitDepth = header.bitDepth
            wavChannels = header.channels
          }
        } catch {
          // A truncated header is not fatal — the decoded data is still usable.
        }
      }
      if (cancelled) return
      setDetails({ container, isWav, wavSampleRate, wavBitDepth, wavChannels, resampled: false })
    }
    void inspect()
    return () => {
      cancelled = true
    }
  }, [file])

  // `decodeAudioData` resamples to the AudioContext rate, so a file whose
  // native rate differs is genuinely being converted.
  const resampled =
    details !== null && decoded !== null && details.wavSampleRate !== null
      ? details.wavSampleRate !== decoded.sampleRate
      : false

  const peak = decoded ? peakOf(decoded.channels) : 0
  const rms = decoded ? rmsOf(decoded.channels) : 0
  const bitrate = file && decoded ? estimateBitrateKbps(file.size, decoded.duration) : 0

  return (
    <ToolShell
      inputTitle="Audio file"
      outputTitle="File details"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Read locally — nothing is uploaded"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={reset} disabled={!file || loading}>
              Reset
            </Button>
          </div>
          {loading && <p className="text-sm text-ink-600">Decoding the file…</p>}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {!error && !decoded && !loading && (
            <p className="text-sm text-ink-400">Choose an audio file to inspect it.</p>
          )}
          {decoded && file && (
            <>
              <StatRow>
                <StatBox label="File name" value={file.name} tone="yellow" />
                <StatBox label="File size" value={formatBytes(file.size)} tone="blue" />
                <StatBox label="MIME type" value={file.type || 'unknown'} tone="coral" />
                <StatBox label="Container" value={details?.container ?? 'unknown'} tone="mint" />
              </StatRow>
              <StatRow>
                <StatBox label="Duration" value={formatDuration(decoded.duration)} tone="yellow" />
                <StatBox label="Sample rate" value={`${decoded.sampleRate.toLocaleString()} Hz`} tone="blue" />
                <StatBox label="Channels" value={decoded.channelCount === 1 ? 'Mono' : `${decoded.channelCount} (stereo+)`} tone="coral" />
                <StatBox label="Bitrate" value={`≈ ${bitrate.toLocaleString()} kbps`} tone="mint" />
              </StatRow>
              <StatRow>
                <StatBox label="Peak level" value={formatDb(toDb(peak))} tone="yellow" />
                <StatBox label="RMS level" value={formatDb(toDb(rms))} tone="blue" />
                <StatBox
                  label="Headroom"
                  value={peak > 0 ? formatDb(toDb(1 / peak)) : 'n/a'}
                  tone="coral"
                />
                <StatBox
                  label="Decoded frames"
                  value={(decoded.channels[0]?.length ?? 0).toLocaleString()}
                  tone="mint"
                />
              </StatRow>

              <div className="border-2 border-ink bg-card px-3 py-2 text-sm">
                <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                  What these numbers mean
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-600">
                  <li>
                    The duration, channel count and levels are measured from the decoded samples, so
                    they describe the audio the browser actually plays.
                  </li>
                  <li>
                    The sample rate is the rate the browser decoded the file to, which is{' '}
                    {details?.wavSampleRate !== null && details?.wavSampleRate !== undefined
                      ? `${details.wavSampleRate.toLocaleString()} Hz in the file itself`
                      : 'the rate of the browser’s audio device'}
                    . {resampled
                      ? 'The file was resampled during decoding, so it now runs at the browser’s rate.'
                      : ''}
                  </li>
                  <li>
                    The bitrate is the file size divided by the duration, which is exact for an
                    uncompressed WAV and an average for a compressed format.
                  </li>
                  {details?.isWav && details.wavBitDepth !== null && (
                    <li>
                      The file header says {details.wavBitDepth}-bit PCM at{' '}
                      {details.wavSampleRate?.toLocaleString()} Hz across {details.wavChannels}{' '}
                      channel{details.wavChannels === 1 ? '' : 's'}.
                    </li>
                  )}
                  <li>
                    The browser does not expose the exact codec name of a compressed file, so the
                    container above is read from the file&rsquo;s magic bytes instead.
                  </li>
                </ul>
              </div>

              <p className="text-sm text-ink-600">
                A peak of {formatDb(toDb(peak))} means the loudest sample reaches{' '}
                {(peak * 100).toFixed(1)}% of full scale.{' '}
                {peak > 0.999
                  ? 'This recording is already at or above full scale, so it may clip in some players.'
                  : `There is ${formatDb(toDb(1 / peak))} of room before it clips.`}
              </p>
            </>
          )}
        </>
      }
    />
  )
}
