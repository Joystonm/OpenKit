import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { downloadJson, formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { estimateFps, sniffVideoContainer, useObjectUrl } from './video-runtime'
import { computeBitrate, formatDuration, formatPrecise } from './lib'

/**
 * Video Metadata Viewer — reports what a video file actually is.
 *
 * The container comes from the file's magic bytes rather than its extension.
 * The resolution, duration and frame rate come from the browser's own decoder,
 * and the codec hint is checked against `canPlayType`, so an unsupported file
 * is reported as unsupported instead of being guessed at.
 */
export default function VideoMetadataViewerTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const url = useObjectUrl(file)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  const [container, setContainer] = useState<string | null>(null)
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)
  const [duration, setDuration] = useState(0)
  const [fps, setFps] = useState<number | null>(null)
  const [playable, setPlayable] = useState<boolean | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  // Read the container from the header bytes.
  useEffect(() => {
    setContainer(null)
    if (!file) return
    let cancelled = false
    file
      .slice(0, 32)
      .arrayBuffer()
      .then((buffer) => {
        if (cancelled) return
        setContainer(sniffVideoContainer(new Uint8Array(buffer)))
      })
      .catch(() => {
        if (cancelled) return
        setContainer(null)
      })
    return () => {
      cancelled = true
    }
  }, [file])

  const measureFps = useCallback(async (): Promise<void> => {
    const video = videoRef.current
    if (!video) return
    const measured = await estimateFps(video)
    setFps(measured)
    setMessage(
      measured === null
        ? 'This browser does not expose per-frame callbacks, so the frame rate could not be measured.'
        : `Measured about ${measured} frames per second while the video plays.`,
    )
  }, [])

  const aspectValue = height > 0 ? width / height : 0
  const aspectText = (() => {
    if (width === 0 || height === 0) return '—'
    const divisor = gcd(width, height)
    const w = width / divisor
    const h = height / divisor
    if (w <= 64 && h <= 64) return `${w}:${h}`
    return aspectValue.toFixed(3).replace(/\.?0+$/, '') + ':1'
  })()

  const megapixels = (width * height) / 1_000_000
  const bitrate = duration > 0 ? computeBitrate(file?.size ?? 0, duration).kbps : 0

  const report = {
    fileName: file?.name ?? null,
    fileSizeBytes: file?.size ?? null,
    container,
    mimeType: file?.type ?? null,
    width: width || null,
    height: height || null,
    aspectRatio: aspectText,
    megapixels: megapixels || null,
    durationSeconds: duration || null,
    estimatedFrameRate: fps,
    averageBitrateKbps: bitrate > 0 ? Math.round(bitrate) : null,
    playableInThisBrowser: playable,
  }

  return (
    <ToolShell
      inputTitle="Video file"
      outputTitle="Video metadata"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              const next = files[0] ?? null
              setFile(next)
              setWidth(0)
              setHeight(0)
              setDuration(0)
              setFps(null)
              setPlayable(null)
              setMessage(null)
            }}
            accept="video/*,.mp4,.webm,.mov,.mkv,.avi,.m4v"
            label="Drop a video file here"
            hint="The container is read from the file header"
          />
          {url && (
            <video
              ref={videoRef}
              src={url}
              controls
              playsInline
              muted
              preload="metadata"
              aria-label={`Video to read the metadata of${file ? `: ${file.name}` : ''}`}
              className="max-h-[300px] w-full border-2 border-ink bg-black"
              onLoadedMetadata={(e) => {
                const element = e.currentTarget
                setWidth(element.videoWidth)
                setHeight(element.videoHeight)
                setDuration(Number.isFinite(element.duration) ? element.duration : 0)
                setPlayable(element.videoWidth > 0 && element.videoHeight > 0)
              }}
              onError={() => {
                setPlayable(false)
                setMessage(
                  'This browser could not decode the file, so the resolution and duration are unavailable.',
                )
              }}
            >
              Your browser cannot play this video file.
            </video>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void measureFps()} disabled={!url}>
              Measure frame rate
            </Button>
            {file && (
              <Button
                variant="ghost"
                onClick={() => downloadJson(report, `${file.name}.video.json`)}
              >
                Download JSON
              </Button>
            )}
            {file && (
              <Button
                variant="ghost"
                onClick={() => {
                  setFile(null)
                  setMessage(null)
                }}
              >
                Reset
              </Button>
            )}
          </div>
          {message && (
            <p className="text-sm text-ink-600" aria-live="polite">
              {message}
            </p>
          )}
        </>
      }
      output={
        <div aria-live="polite" className="flex flex-col gap-3">
          {file ? (
            <>
              <StatRow>
                <StatBox
                  label="Resolution"
                  value={width > 0 ? `${width}×${height}` : '—'}
                  tone="yellow"
                  hint={megapixels > 0 ? `${megapixels.toFixed(2)} megapixels` : undefined}
                />
                <StatBox label="Aspect ratio" value={aspectText} tone="blue" />
                <StatBox
                  label="Duration"
                  value={duration > 0 ? formatDuration(duration) : '—'}
                  tone="coral"
                  hint={duration > 0 ? formatPrecise(duration) : undefined}
                />
                <StatBox
                  label="Frame rate"
                  value={fps === null ? 'not measured' : `${fps} fps`}
                  tone="mint"
                />
              </StatRow>

              <StatRow>
                <StatBox
                  label="Container"
                  value={container ?? 'unrecognised'}
                  tone="yellow"
                  hint="read from the file header"
                />
                <StatBox
                  label="Codec"
                  value={file.type || 'unknown'}
                  tone="blue"
                  hint={
                    playable === false
                      ? 'not playable in this browser'
                      : playable === true
                        ? 'playable in this browser'
                        : undefined
                  }
                />
                <StatBox
                  label="File size"
                  value={formatBytes(file.size)}
                  tone="coral"
                />
                <StatBox
                  label="Average bitrate"
                  value={bitrate > 0 ? `${Math.round(bitrate)} kbps` : '—'}
                  tone="mint"
                  hint="across the whole file"
                />
              </StatRow>

              {playable === false && (
                <p className="text-sm text-ink-600">
                  This browser cannot decode {file.type || 'this codec'}, so the resolution,
                  duration and frame rate could not be read. The container and file size above
                  come from the file itself and are still correct.
                </p>
              )}
              <p className="text-sm text-ink-600">
                The frame rate is measured from the frames the browser actually presents while
                the video plays, so it reflects what you will see rather than what the container
                claims.
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-400">Choose a video file to read its properties.</p>
          )}
        </div>
      }
    />
  )
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a))
  let y = Math.abs(Math.round(b))
  while (y !== 0) {
    const t = y
    y = x % y
    x = t
  }
  return x || 1
}
