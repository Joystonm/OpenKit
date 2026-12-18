import { useEffect, useState } from 'react'

/**
 * Shared browser-side helpers for the OpenKit video tools.
 *
 * Everything in this module is browser-native: `<video>` playback, a 2D
 * `<canvas>` and `MediaRecorder`. No file is ever uploaded.
 */

/** How a source frame is mapped onto the output canvas. */
export type DrawMode = 'stretch' | 'fit' | 'fill'

const VP9 = 'video/webm;codecs=vp9'
const VP8 = 'video/webm;codecs=vp8'

/**
 * Pick the best WebM MIME type this browser can record.
 *
 * Returns `null` when the browser cannot record WebM at all — callers must
 * surface that honestly instead of pretending a conversion happened.
 */
export function pickWebmMime(prefer: 'vp9' | 'vp8' = 'vp9'): string | null {
  if (typeof MediaRecorder === 'undefined') return null
  const order = prefer === 'vp9' ? [VP9, VP8, 'video/webm'] : [VP8, VP9, 'video/webm']
  for (const mime of order) {
    if (MediaRecorder.isTypeSupported(mime)) return mime
  }
  return null
}

/** Human label for the MIME type actually used, e.g. `WebM (VP9)`. */
export function describeMime(mime: string): string {
  if (mime.includes('vp9')) return 'WebM (VP9)'
  if (mime.includes('vp8')) return 'WebM (VP8)'
  return 'WebM'
}

/** Create (and revoke) an object URL for a file. */
export function useObjectUrl(file: File | null): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!file) {
      setUrl(null)
      return
    }
    const next = URL.createObjectURL(file)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [file])
  return url
}

/** Metadata read straight from a media element. */
export interface VideoMeta {
  duration: number
  width: number
  height: number
}

/**
 * Load a video URL into a detached `<video>` element and wait for metadata.
 *
 * Rejects with a human message when the browser has no decoder for the file.
 */
export function loadVideoElement(url: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true

    const cleanup = () => {
      video.removeEventListener('loadedmetadata', onLoaded)
      video.removeEventListener('error', onError)
    }
    const onLoaded = () => {
      cleanup()
      resolve(video)
    }
    const onError = () => {
      cleanup()
      reject(
        new Error(
          'This browser could not decode the video. The file may use a codec it does not support (for example HEVC in an MP4 container).',
        ),
      )
    }

    video.addEventListener('loadedmetadata', onLoaded)
    video.addEventListener('error', onError)
    video.src = url
    video.load()
  })
}

/** Read duration and dimensions without attaching the element to the page. */
export async function probeVideo(url: string): Promise<VideoMeta> {
  const video = await loadVideoElement(url)
  const meta: VideoMeta = {
    duration: Number.isFinite(video.duration) ? video.duration : 0,
    width: video.videoWidth,
    height: video.videoHeight,
  }
  video.removeAttribute('src')
  video.load()
  return meta
}

/** Seek a video and resolve once the browser has rendered the new frame. */
export function seekVideo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    const max = Number.isFinite(video.duration) ? video.duration : time
    const target = Math.max(0, Math.min(time, Math.max(0, max - 0.001)))
    if (Math.abs(video.currentTime - target) < 0.005 && video.readyState >= 2) {
      resolve()
      return
    }
    let done = false
    const finish = () => {
      if (done) return
      done = true
      video.removeEventListener('seeked', finish)
      window.clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(finish, 3000)
    video.addEventListener('seeked', finish)
    try {
      video.currentTime = target
    } catch {
      finish()
    }
  })
}

/**
 * Wait for the browser to actually paint a new frame.
 *
 * After a seek the `seeked` event can fire before the frame is composited, so
 * drawing straight away sometimes captures the previous frame.
 */
export function awaitNextFrame(video: HTMLVideoElement): Promise<void> {
  const element = video as unknown as {
    requestVideoFrameCallback?: (cb: () => void) => number
  }
  if (typeof element.requestVideoFrameCallback === 'function') {
    return new Promise((resolve) => {
      element.requestVideoFrameCallback?.(() => resolve())
      window.setTimeout(resolve, 500)
    })
  }
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}

/**
 * Draw the current video frame onto a canvas.
 *
 * `fit` letterboxes, `fill` crops to cover, `stretch` ignores the aspect.
 */
export function drawVideoToCanvas(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  width: number,
  height: number,
  mode: DrawMode,
): void {
  ctx.save()
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, width, height)

  const vw = video.videoWidth
  const vh = video.videoHeight
  if (vw > 0 && vh > 0) {
    let dw = width
    let dh = height
    let dx = 0
    let dy = 0
    if (mode === 'fit' || mode === 'fill') {
      const scale = mode === 'fit' ? Math.min(width / vw, height / vh) : Math.max(width / vw, height / vh)
      dw = vw * scale
      dh = vh * scale
      dx = (width - dw) / 2
      dy = (height - dh) / 2
    }
    ctx.drawImage(video, dx, dy, dw, dh)
  }
  ctx.restore()
}

/**
 * Identify the container format from the first bytes of a file.
 *
 * The file extension can lie, so this reads the magic bytes instead. Returns
 * `null` when the header is not recognised.
 */
export async function sniffContainer(file: File): Promise<string | null> {
  const head = await file.slice(0, 16).arrayBuffer()
  const bytes = new Uint8Array(head)
  if (bytes.length < 4) return null
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...Array.from(bytes.slice(start, start + length)))
  const tag = ascii(0, 4)

  if (tag === 'RIFF') return ascii(8, 4) === 'AVI ' ? 'AVI' : 'RIFF'
  if (tag === 'ftyp') return 'MP4 / QuickTime (ISO base media)'
  if (tag === 'OggS') return 'Ogg'
  if (tag === 'FORM') return ascii(8, 4) === 'AIFF' ? 'AIFF' : 'IFF'
  if (tag === 'fLaC') return 'FLAC'
  if (tag === 'ID3') return 'MP3 (ID3v2)'
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return 'Matroska / WebM'
  }
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return 'MP3'
  if (tag === 'FLV') return 'Flash Video'
  return null
}

/** An audio track tapped from a media element, plus its cleanup. */
export interface AudioTap {
  track: MediaStreamTrack | null
  /** True when the browser refused to expose the element's audio. */
  silent: boolean
  close: () => void
}

const audioTaps = new WeakMap<HTMLVideoElement, AudioTap>()

/**
 * A single AudioContext is shared by every video tool.
 *
 * Chrome allows only one `MediaElementAudioSourceNode` per media element, and
 * re-creating the node in a different context throws, so the context must
 * outlive individual tools.
 */
let sharedVideoAudioContext: AudioContext | null = null

function getVideoAudioContext(): AudioContext | null {
  if (sharedVideoAudioContext && sharedVideoAudioContext.state !== 'closed') {
    return sharedVideoAudioContext
  }
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    sharedVideoAudioContext = new Ctor()
  } catch {
    sharedVideoAudioContext = null
  }
  return sharedVideoAudioContext
}

/**
 * Tap the audio of a `<video>` element so it can be muxed into a recording.
 *
 * The Web Audio route (`createMediaElementSource` → `MediaStreamDestination`)
 * is preferred because it keeps working when the element is muted. When that
 * is unavailable the element's own `captureStream()` is used instead.
 */
export async function createAudioTap(video: HTMLVideoElement): Promise<AudioTap> {
  const cached = audioTaps.get(video)
  if (cached) return cached

  const context = getVideoAudioContext()
  if (context) {
    try {
      const source = context.createMediaElementSource(video)
      const destination = context.createMediaStreamDestination()
      source.connect(destination)
      if (context.state === 'suspended') await context.resume()
      const track = destination.stream.getAudioTracks()[0] ?? null
      const tap: AudioTap = {
        track,
        silent: track === null,
        close: () => {
          try {
            source.disconnect()
          } catch {
            // Already disconnected.
          }
        },
      }
      audioTaps.set(video, tap)
      return tap
    } catch {
      // Fall through to the element captureStream() route.
    }
  }

  const element = video as unknown as {
    captureStream?: () => MediaStream
    mozCaptureStream?: () => MediaStream
  }
  const capture = element.captureStream ?? element.mozCaptureStream
  if (typeof capture === 'function') {
    try {
      const tracks = capture.call(video).getAudioTracks()
      const track = tracks[0] ?? null
      const tap: AudioTap = {
        track,
        silent: track === null,
        close: () => {
          for (const t of tracks) t.stop()
        },
      }
      audioTaps.set(video, tap)
      return tap
    } catch {
      // Fall through to the silent result.
    }
  }

  const tap: AudioTap = { track: null, silent: true, close: () => undefined }
  audioTaps.set(video, tap)
  return tap
}

export interface RecordOptions {
  /** The element that is played back and drawn to the canvas. */
  video: HTMLVideoElement
  canvas: HTMLCanvasElement
  width: number
  height: number
  fps: number
  /** Target video bitrate in bits per second. */
  bitrate: number
  mimeType: string
  /** Source-time to start from (seconds). */
  startTime?: number
  /** Source-time to stop at (seconds). `null` plays to the end. */
  endTime?: number | null
  /** Playback rate applied to the source element. */
  playbackRate?: number
  /** Audio track to mux into the recording. */
  audioTrack?: MediaStreamTrack | null
  drawMode?: DrawMode
  /** A CSS filter string applied to every frame, e.g. `brightness(1.2)`. */
  filter?: string
  /** Extra drawing on top of each frame (watermark, overlay). */
  overlay?: (ctx: CanvasRenderingContext2D, video: HTMLVideoElement) => void
  /** Progress callback: source-time fraction and wall-clock seconds. */
  onProgress?: (fraction: number, elapsed: number) => void
  /** Polled between frames so the caller can abort. */
  cancelled?: () => boolean
}

/**
 * Re-encode a video by drawing its frames onto a canvas and recording the
 * canvas with `MediaRecorder`.
 *
 * The recording runs in real time — the source has to actually play.
 */
export async function recordVideo(options: RecordOptions): Promise<Blob> {
  const {
    video,
    canvas,
    width,
    height,
    fps,
    bitrate,
    mimeType,
    startTime = 0,
    endTime = null,
    playbackRate = 1,
    audioTrack = null,
    drawMode = 'stretch',
  } = options

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not create a 2D canvas context.')

  canvas.width = width
  canvas.height = height

  const stream = canvas.captureStream(Math.max(1, Math.min(60, Math.round(fps))))
  if (audioTrack) {
    try {
      stream.addTrack(audioTrack)
    } catch {
      // The browser refused the track — the output will be silent.
    }
  }

  let recorder: MediaRecorder
  try {
    recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: Math.max(50_000, Math.round(bitrate)),
    })
  } catch {
    for (const track of stream.getTracks()) track.stop()
    throw new Error('This browser could not start a MediaRecorder for the selected format.')
  }

  const chunks: BlobPart[] = []
  let failure: Error | null = null

  const finished = new Promise<void>((resolve) => {
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data)
    }
    recorder.onstop = () => resolve()
    recorder.onerror = () => {
      failure = new Error('The browser stopped the recorder unexpectedly.')
      resolve()
    }
  })

  const rate = playbackRate || 1
  const sourceDuration = Number.isFinite(video.duration) ? video.duration : 0
  const start = Math.max(0, Math.min(startTime, sourceDuration))
  const stop = endTime === null ? sourceDuration : Math.max(start, Math.min(endTime, sourceDuration))
  const expectedWallSeconds = Math.max(0.2, (stop - start) / rate)

  await seekVideo(video, start)

  video.playbackRate = playbackRate
  video.muted = false
  video.volume = 1

  recorder.start(250)

  try {
    await video.play()
  } catch {
    try {
      recorder.stop()
    } catch {
      // Already stopped.
    }
    await finished
    for (const track of stream.getTracks()) track.stop()
    throw new Error(
      'The browser blocked playback of this file. Click the preview video once to start it, then try again.',
    )
  }

  const startedAt = performance.now()
  let lastReport = 0

  await new Promise<void>((resolve) => {
    const tick = () => {
      ctx.filter = options.filter && options.filter !== 'none' ? options.filter : 'none'
      drawVideoToCanvas(ctx, video, width, height, drawMode)
      ctx.filter = 'none'
      options.overlay?.(ctx, video)

      const now = performance.now()
      const elapsed = (now - startedAt) / 1000
      if (now - lastReport > 120) {
        lastReport = now
        const span = stop - start
        const fraction = span > 0 ? Math.min(1, Math.max(0, (video.currentTime - start) / span)) : 1
        options.onProgress?.(fraction, elapsed)
      }

      const reachedEnd = video.ended || (endTime !== null && video.currentTime >= endTime - 0.02)
      const timedOut = elapsed > expectedWallSeconds + 8
      if (reachedEnd || timedOut || options.cancelled?.()) {
        resolve()
        return
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })

  try {
    recorder.stop()
  } catch {
    // The recorder may already be inactive if the browser aborted it.
  }
  await finished

  video.pause()
  video.playbackRate = 1
  for (const track of stream.getTracks()) {
    if (track !== audioTrack) track.stop()
  }

  if (failure) throw failure
  if (chunks.length === 0) {
    throw new Error('The recorder produced no data. The browser may have refused to encode this file.')
  }

  return new Blob(chunks, { type: mimeType })
}

/**
 * Measure the duration of a recorded blob by loading it into a video element.
 *
 * Files produced by `MediaRecorder` often leave the duration out of the WebM
 * header, which makes the browser report `Infinity`. Seeking past the end of
 * the clip forces the browser to work the real length out.
 */
export function measureVideoDuration(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob)
    const video = document.createElement('video')
    video.preload = 'metadata'
    let settled = false

    const finish = (value: number) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      URL.revokeObjectURL(url)
      video.removeAttribute('src')
      video.load()
      resolve(value)
    }

    const timer = window.setTimeout(() => {
      finish(Number.isFinite(video.duration) ? video.duration : 0)
    }, 8000)

    const report = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) finish(video.duration)
    }

    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        finish(video.duration)
        return
      }
      // The header carries no duration. Seeking to an impossible time makes
      // the browser clamp the seek to the real end and report the length.
      video.addEventListener('timeupdate', report)
      video.addEventListener('seeked', report)
      try {
        video.currentTime = 1e101
      } catch {
        finish(0)
      }
    }
    video.onerror = () => finish(0)
    video.src = url
  })
}

/**
 * Estimate the frame rate of a playing video by counting presented frames.
 *
 * Uses `requestVideoFrameCallback` where available; returns `null` when the
 * browser does not expose it (rather than inventing a number).
 */
export function estimateFps(video: HTMLVideoElement, sampleMs = 1200): Promise<number | null> {
  return new Promise((resolve) => {
    const element = video as unknown as {
      requestVideoFrameCallback?: (
        cb: (now: number, metadata: { mediaTime: number; presentedFrames: number }) => void,
      ) => number
    }
    if (typeof element.requestVideoFrameCallback !== 'function') {
      resolve(null)
      return
    }
    let first: { mediaTime: number; presentedFrames: number } | null = null
    let last: { mediaTime: number; presentedFrames: number } | null = null
    const start = performance.now()

    const onFrame = (
      _now: number,
      metadata: { mediaTime: number; presentedFrames: number },
    ) => {
      if (!first) first = metadata
      last = metadata
      const elapsed = performance.now() - start
      if (elapsed >= sampleMs) {
        if (first && last) {
          const mediaSpan = last.mediaTime - first.mediaTime
          const frameSpan = last.presentedFrames - first.presentedFrames
          resolve(mediaSpan > 0.05 && frameSpan > 0 ? Math.round(frameSpan / mediaSpan) : null)
        } else {
          resolve(null)
        }
        return
      }
      element.requestVideoFrameCallback?.(onFrame)
    }
    element.requestVideoFrameCallback?.(onFrame)
  })
}

/** Format seconds as `m:ss` (or `h:mm:ss` past an hour). */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Format a *measured* duration.
 *
 * A recorded blob can come back with a length of zero when the browser
 * refuses to report one, which is not the same as a zero-length video — so
 * this says so rather than printing `0:00`.
 */
export function formatMeasured(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Not reported'
  return formatDuration(seconds)
}

/** The same, but with tenths of a second. */
export function formatMeasuredPrecise(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'not reported'
  return formatPrecise(seconds)
}

/** Format seconds as `m:ss.d` (tenths). */
export function formatPrecise(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.0'
  const m = Math.floor(seconds / 60)
  const s = (seconds % 60).toFixed(1).padStart(4, '0')
  return `${m}:${s}`
}

/** Turn a canvas into a PNG blob. */
export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Could not export the canvas as a PNG.'))
    }, 'image/png')
  })
}

/** Turn a canvas into a JPEG blob at the given quality (0–1). */
export function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Could not export the canvas as a JPEG.'))
    }, 'image/jpeg', quality)
  })
}
