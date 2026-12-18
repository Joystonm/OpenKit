import { useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { encodeWav, formatDuration, playChannels, useAudioFile, useObjectUrl } from './shared'

/**
 * Audio Reverse — plays a recording backwards.
 *
 * The samples are reversed in place, so the result is the exact mirror of the
 * source: the last sample becomes the first.
 */
export default function AudioReverseTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [result, setResult] = useState<{ blob: Blob; duration: number; channels: Float32Array[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    setResult(null)
    setOutError(null)
  }, [file])

  useEffect(() => {
    return () => {
      stopRef.current?.()
      stopRef.current = null
    }
  }, [])

  const reverse = async () => {
    if (!decoded || !file) return
    setBusy(true)
    setOutError(null)
    setResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0))
      const channels = decoded.channels.map((channel) => {
        const output = new Float32Array(channel.length)
        for (let i = 0; i < channel.length; i += 1) {
          output[i] = channel[channel.length - 1 - i]
        }
        return output
      })
      setResult({
        blob: encodeWav(channels, decoded.sampleRate),
        duration: decoded.duration,
        channels,
      })
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not reverse that audio.')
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

  return (
    <ToolShell
      inputTitle="Source audio"
      outputTitle="Reversed audio"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Reversed sample by sample"
          />
          {url && (
            <audio src={url} controls className="w-full border-2 border-ink bg-white" preload="metadata">
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void reverse()} disabled={!decoded || busy || loading}>
              {busy ? 'Reversing…' : 'Reverse audio'}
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
          {decoded && (
            <StatRow>
              <StatBox label="Duration" value={formatDuration(decoded.duration)} tone="yellow" />
              <StatBox label="Sample rate" value={`${decoded.sampleRate.toLocaleString()} Hz`} tone="blue" />
              <StatBox label="Channels" value={decoded.channelCount === 1 ? 'Mono' : `${decoded.channelCount}`} tone="coral" />
              <StatBox label="Frames" value={(decoded.channels[0]?.length ?? 0).toLocaleString()} tone="mint" />
            </StatRow>
          )}
          {result && (
            <>
              <StatRow>
                <StatBox label="Output length" value={formatDuration(result.duration)} tone="yellow" />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="blue" />
                <StatBox label="Format" value="WAV (16-bit PCM)" tone="coral" />
              </StatRow>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={preview}>
                  {playing ? 'Playing…' : 'Preview reversed'}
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
                The samples were reversed in place, so the file is the same length as the source and
                plays backwards. The output is a 16-bit PCM WAV file.
              </p>
            </>
          )}
          {!error && !outError && !result && !loading && (
            <p className="text-sm text-ink-400">Choose an audio file and press Reverse audio.</p>
          )}
        </>
      }
    />
  )
}
