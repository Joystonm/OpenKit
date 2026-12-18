import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { describeMime, pickWebmMime } from './shared'

/**
 * Screen Recorder — records the screen, or a window, or a browser tab.
 *
 * The browser's own screen capture is used and the frames are recorded with
 * `MediaRecorder`, so nothing is sent anywhere. A camera can be mixed in as a
 * picture in the corner, which is what makes the recording look like a
 * presentation rather than a bare screen grab.
 */

type Corner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'

const CORNERS: { value: Corner; label: string }[] = [
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'top-right', label: 'Top right' },
  { value: 'top-left', label: 'Top left' },
]

/** How wide the camera picture is, as a share of the frame. */
const CAMERA_WIDTH = 22

export default function ScreenRecorderTool(_props: ToolComponentProps) {
  const [sharing, setSharing] = useState(false)
  const [recording, setRecording] = useState(false)
  const [useCamera, setUseCamera] = useState(false)
  const [corner, setCorner] = useState<Corner>('bottom-right')
  const [elapsed, setElapsed] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; mime: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cameraBlocked, setCameraBlocked] = useState(false)

  const screenVideoRef = useRef<HTMLVideoElement>(null)
  const cameraVideoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const cameraRef = useRef<MediaStream | null>(null)
  const frameRef = useRef<number | null>(null)

  const mime = pickWebmMime('vp9')

  /** Draw the screen, and the camera if it is on, into the canvas. */
  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const screen = screenVideoRef.current
    if (!canvas || !screen) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    if (canvas.width !== screen.videoWidth) canvas.width = screen.videoWidth || 1280
    if (canvas.height !== screen.videoHeight) canvas.height = screen.videoHeight || 720

    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(screen, 0, 0, canvas.width, canvas.height)

    const camera = cameraVideoRef.current
    if (camera && camera.videoWidth > 0) {
      const width = Math.round((canvas.width * CAMERA_WIDTH) / 100)
      const height = Math.round((width * camera.videoHeight) / camera.videoWidth)
      const margin = Math.round(canvas.width * 0.02)
      let x = canvas.width - width - margin
      let y = canvas.height - height - margin
      if (corner === 'bottom-left') x = margin
      if (corner === 'top-right') y = margin
      if (corner === 'top-left') {
        x = margin
        y = margin
      }
      ctx.save()
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(x - 4, y - 4, width + 8, height + 8)
      ctx.drawImage(camera, x, y, width, height)
      ctx.restore()
    }
  }, [corner])

  /** Keep the preview live while something is being shared. */
  useEffect(() => {
    if (!sharing) return
    const tick = () => {
      draw()
      frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
  }, [draw, sharing])

  /** Count the seconds while the recorder is running. */
  useEffect(() => {
    if (!recording) return
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [recording])

  const stopTracks = useCallback(() => {
    for (const track of streamRef.current?.getTracks() ?? []) track.stop()
    for (const track of cameraRef.current?.getTracks() ?? []) track.stop()
    streamRef.current = null
    cameraRef.current = null
  }, [])

  useEffect(() => stopTracks, [stopTracks])

  const start = useCallback(async () => {
    setError(null)
    setResult(null)
    setCameraBlocked(false)

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      setError('This browser cannot capture the screen. Chrome, Edge and Firefox can.')
      return
    }
    if (!mime) {
      setError('This browser cannot record WebM video, so nothing can be recorded here.')
      return
    }

    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      })
      streamRef.current = screen

      let camera: MediaStream | null = null
      if (useCamera) {
        try {
          camera = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 360 },
            audio: false,
          })
          cameraRef.current = camera
        } catch {
          camera = null
          setCameraBlocked(true)
        }
      }

      const screenVideo = screenVideoRef.current
      if (screenVideo) {
        screenVideo.srcObject = screen
        await screenVideo.play().catch(() => undefined)
      }
      const cameraVideo = cameraVideoRef.current
      if (cameraVideo && camera) {
        cameraVideo.srcObject = camera
        await cameraVideo.play().catch(() => undefined)
      }

      // The canvas carries the picture that is recorded, so what the preview
      // shows is exactly what the file contains.
      const canvas = canvasRef.current
      if (!canvas) throw new Error('Could not create the recording surface.')
      const track = screen.getVideoTracks()[0]
      const settings = track?.getSettings?.()
      canvas.width = settings?.width ?? screenVideo?.videoWidth ?? 1280
      canvas.height = settings?.height ?? screenVideo?.videoHeight ?? 720

      const stream = canvas.captureStream(30)
      for (const audio of screen.getAudioTracks()) stream.addTrack(audio)

      const recorder = new MediaRecorder(stream, { mimeType: mime })
      recorderRef.current = recorder
      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mime })
        setResult({ blob, mime })
        setRecording(false)
        for (const item of stream.getTracks()) {
          if (!screen.getTracks().includes(item)) item.stop()
        }
      }
      recorder.start(500)
      setElapsed(0)
      setSharing(true)
      setRecording(true)
    } catch (e) {
      const message =
        e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'AbortError')
          ? 'Screen capture was cancelled, so nothing was recorded.'
          : e instanceof Error
            ? e.message
            : 'Could not start the screen capture.'
      setError(message)
      stopTracks()
      setSharing(false)
    }
  }, [mime, stopTracks, useCamera])

  const stop = useCallback(() => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    recorderRef.current = null
    stopTracks()
    setSharing(false)
  }, [stopTracks])

  const reset = useCallback(() => {
    stop()
    setResult(null)
    setError(null)
    setElapsed(0)
  }, [stop])

  return (
    <ToolShell
      inputTitle="Screen"
      outputTitle="Recording"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex items-center gap-2 pb-1">
              <input
                id="sr-camera"
                type="checkbox"
                checked={useCamera}
                onChange={(e) => setUseCamera(e.target.checked)}
                disabled={sharing}
              />
              <label className="label mb-0" htmlFor="sr-camera">
                Put my camera in the corner
              </label>
            </div>
            {useCamera && (
              <div>
                <label className="label" htmlFor="sr-corner">
                  Camera position
                </label>
                <select
                  id="sr-corner"
                  className="select w-44"
                  value={corner}
                  onChange={(e) => setCorner(e.target.value as Corner)}
                  disabled={sharing}
                >
                  {CORNERS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <p className="text-[12px] text-ink-600">
            The browser asks which screen, window or tab to share. Tick “share audio” in that
            picker if you want the sound of the tab as well. The camera is optional and stays on
            this machine — nothing is uploaded.
          </p>
        </div>
      }
      input={
        <>
          <div className="flex flex-wrap gap-2">
            {!sharing ? (
              <Button variant="primary" onClick={() => void start()} disabled={!mime}>
                Start recording
              </Button>
            ) : (
              <Button variant="primary" onClick={stop}>
                Stop recording
              </Button>
            )}
            {result && (
              <Button variant="ghost" onClick={reset}>
                Start again
              </Button>
            )}
          </div>
          {sharing && (
            <div className="border-2 border-ink bg-accent-coral/30 px-3 py-2">
              <p className="font-mono text-lg font-bold">
                {formatClock(elapsed)}
              </p>
              <p className="text-[12px] text-ink-600">
                Recording. The browser shows a “stop sharing” bar as well — use either.
              </p>
            </div>
          )}
          <canvas
            ref={canvasRef}
            className={`w-full border-2 border-ink bg-black ${sharing ? '' : 'hidden'}`}
          />
          <video ref={screenVideoRef} className="hidden" muted playsInline />
          <video ref={cameraVideoRef} className="hidden" muted playsInline />
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {cameraBlocked && (
            <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
              The camera was not allowed, so the recording has no picture in the corner. The screen
              is still being recorded.
            </p>
          )}
          {result ? (
            <>
              <StatRow>
                <StatBox
                  label="Length"
                  value={formatClock(elapsed)}
                  tone="yellow"
                  hint="as recorded"
                />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="blue" />
                <StatBox label="Format" value={describeMime(result.mime)} tone="coral" />
              </StatRow>
              <Button
                variant="primary"
                onClick={() =>
                  result && downloadBlob(result.blob, `screen-recording-${stamp()}.webm`)
                }
              >
                Download the recording
              </Button>
              <p className="text-sm text-ink-600">
                The recording was made in your browser with MediaRecorder and never left this
                machine. It is a WebM ({describeMime(result.mime)}) file.
              </p>
            </>
          ) : (
            !error && (
              <p className="text-sm text-ink-400">
                Press Start recording, share a screen, and press Stop when you are done.
              </p>
            )
          )}
        </>
      }
    />
  )
}

/** Format a number of seconds as `m:ss`. */
function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

/** A short timestamp for the file name. */
function stamp(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
}
