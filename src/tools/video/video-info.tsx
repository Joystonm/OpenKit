import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  estimateFps,
  formatDuration,
  sniffContainer,
  useObjectUrl,
} from './shared'

interface VideoFacts {
  duration: number
  width: number
  height: number
  container: string | null
  playability: string
  fps: number | null
}

/** Reduce a resolution to its simplest ratio, e.g. 1920×1080 → `16:9`. */
function aspectRatio(width: number, height: number): string {
  if (!width || !height) return '—'
  const divisor = greatestCommonDivisor(width, height)
  const w = width / divisor
  const h = height / divisor
  if (w > 40 || h > 40) return `${width}:${height}`
  return `${w}:${h}`
}

function greatestCommonDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestCommonDivisor(b, a % b)
}

/**
 * Video Info — reports everything the browser can tell us about a video file.
 *
 * The browser does not expose the codec string of a decoded file through any
 * standard API, so this tool reports the container format (read from the
 * file's magic bytes) and whether the browser can decode the type.
 */
export default function VideoInfoTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [facts, setFacts] = useState<VideoFacts | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const url = useObjectUrl(file)

  const analyse = useCallback(async (source: File, sourceUrl: string, element: HTMLVideoElement) => {
    setBusy(true)
    setError(null)
    try {
      const container = await sniffContainer(source)
      const probe = document.createElement('video')
      const playability = probe.canPlayType(source.type) || ''
      if (element.getAttribute('src') !== sourceUrl) {
        element.src = sourceUrl
        element.load()
      }
      await new Promise<void>((resolve) => {
        const done = () => resolve()
        if (element.readyState >= 1) {
          resolve()
          return
        }
        element.addEventListener('loadedmetadata', done, { once: true })
        element.addEventListener('error', done, { once: true })
        window.setTimeout(done, 6000)
      })
      const duration = Number.isFinite(element.duration) ? element.duration : 0
      const width = element.videoWidth
      const height = element.videoHeight

      // Measure the frame rate by playing a short muted stretch and counting
      // the frames the compositor presents.
      let fps: number | null = null
      if (duration > 0.2) {
        try {
          element.muted = true
          element.currentTime = 0
          await element.play()
          fps = await estimateFps(element, 1200)
          element.pause()
        } catch {
          fps = null
        }
      }

      setFacts({ duration, width, height, container, playability, fps })
    } catch (e) {
      setFacts(null)
      setError(e instanceof Error ? e.message : 'Could not read that video file.')
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    // Wait for the object URL to exist before probing — analysing with a stale
    // URL would load the wrong file into the preview element.
    if (!file || !url || !videoRef.current) {
      setFacts(null)
      return
    }
    void analyse(file, url, videoRef.current)
  }, [file, url, analyse])

  const reset = () => {
    setFile(null)
    setFacts(null)
    setError(null)
  }

  const canDecode = facts !== null && facts.width > 0

  return (
    <ToolShell
      inputTitle="Video file"
      outputTitle="Details"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => setFile(files[0] ?? null)}
            accept="video/*"
            label="Drop a video file here"
            hint="MP4, WebM, MOV, MKV or AVI — analysed locally"
          />
          {file && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={reset}>
                Reset
              </Button>
            </div>
          )}
          {url && (
            <video
              ref={videoRef}
              src={url}
              controls
              playsInline
              muted
              className="max-h-[300px] w-full border-2 border-ink bg-black"
            />
          )}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {!file && !error && (
            <p className="text-sm text-ink-400">
              Choose a video to see its duration, resolution, aspect ratio, frame rate and container.
            </p>
          )}
          {file && !facts && !error && (
            <p className="text-sm text-ink-400">{busy ? 'Reading the file…' : 'No details yet.'}</p>
          )}
          {file && facts && (
            <>
              <StatRow>
                <StatBox label="Duration" value={formatDuration(facts.duration)} tone="yellow" />
                <StatBox label="Resolution" value={`${facts.width}×${facts.height}`} tone="blue" />
                <StatBox label="Aspect ratio" value={aspectRatio(facts.width, facts.height)} tone="coral" />
                <StatBox
                  label="Frame rate"
                  value={facts.fps !== null ? `${facts.fps} fps` : 'Not reported'}
                  tone="mint"
                  hint={facts.fps !== null ? 'measured' : 'this browser does not expose it'}
                />
              </StatRow>
              <StatRow>
                <StatBox label="File name" value={file.name} />
                <StatBox label="File size" value={formatBytes(file.size)} />
                <StatBox label="MIME type" value={file.type || 'unknown'} />
                <StatBox label="Container" value={facts.container ?? 'Unknown'} />
              </StatRow>
              <div className="border-2 border-ink bg-white px-3 py-2 text-sm">
                <p>
                  <span className="font-display font-bold">Browser support: </span>
                  {facts.playability === 'probably'
                    ? 'this browser expects to play this type natively.'
                    : facts.playability === 'maybe'
                      ? 'this browser might play this type natively.'
                      : 'this browser does not report native support for this MIME type.'}
                </p>
                <p className="mt-2 text-ink-600">
                  {canDecode
                    ? 'The file decoded successfully here, so your browser can play it.'
                    : 'The file did not decode here. It may use a codec this browser does not support — try converting it to WebM on a machine with the right codecs, or install a codec pack.'}
                </p>
                <p className="mt-2 text-ink-600">
                  Browsers do not expose the exact codec string (for example <code>avc1</code> or{' '}
                  <code>vp09</code>) of a decoded file, so this tool reports the container format
                  instead. The frame rate is measured by playing the clip and counting the frames
                  the compositor presents.
                </p>
              </div>
            </>
          )}
        </>
      }
    />
  )
}
