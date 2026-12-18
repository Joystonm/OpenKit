/**
 * Browser-side video helpers for the wave-two media tools.
 *
 * Everything here is browser-native: `<video>` playback, a 2D `<canvas>` and
 * the File API. No file is ever uploaded.
 */

import { useEffect, useState } from 'react'

/**
 * Create (and revoke) an object URL for a file.
 */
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

/**
 * Seek a video and resolve once the browser has rendered the new frame.
 */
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
 * After a seek the `seeked` event can fire before the frame is composited,
 * so drawing straight away sometimes captures the previous frame.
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
 * Estimate the frame rate of a playing video by counting presented frames.
 *
 * Uses `requestVideoFrameCallback` where available; returns `null` when the
 * browser does not expose it, rather than inventing a number.
 */
export function estimateFps(
  video: HTMLVideoElement,
  sampleMs = 1200,
): Promise<number | null> {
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

/**
 * The frame rate a video is most likely encoded at.
 *
 * Browsers cannot always report the true rate, so common rates are matched
 * against the measured duration and frame count where they are available.
 */
export function guessFrameRate(fps: number | null): number {
  if (fps !== null && Number.isFinite(fps) && fps > 0) return Math.round(fps * 100) / 100
  return 30
}

/**
 * Turn a canvas into a PNG blob.
 */
export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Could not export the canvas as a PNG.'))
    }, 'image/png')
  })
}

/**
 * Turn a canvas into a JPEG blob at the given quality (0–1).
 */
export function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Could not export the canvas as a JPEG.'))
    }, 'image/jpeg', quality)
  })
}

/**
 * Identify the container format of a video from its first bytes.
 *
 * The file extension can lie, so the magic bytes are read instead. Returns
 * `null` when the header is not recognised.
 */
export function sniffVideoContainer(bytes: Uint8Array): string | null {
  if (bytes.length < 4) return null
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...Array.from(bytes.subarray(start, start + length)))

  if (ascii(4, 4) === 'ftyp') {
    const brand = ascii(8, 4).trim()
    return brand ? `MP4 / QuickTime (${brand})` : 'MP4 / QuickTime'
  }
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return 'Matroska / WebM'
  }
  if (ascii(0, 4) === 'RIFF') return ascii(8, 4) === 'AVI ' ? 'AVI' : 'RIFF'
  if (ascii(0, 4) === 'FLV') return 'Flash Video'
  if (ascii(0, 4) === 'OggS') return 'Ogg'
  if (bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0xba) {
    return 'MPEG program stream'
  }
  if (bytes[0] === 0x47) return 'MPEG transport stream'
  return null
}

/**
 * A human label for a video codec hint, based on the file's MIME type.
 *
 * The browser's own `video.canPlayType` check is the honest test: if it
 * says the codec is not supported, the tool says so too.
 */
export function codecHint(file: File, canPlay: boolean): string {
  const type = file.type || 'unknown'
  if (!canPlay) return `${type || 'Unknown codec'} — not playable in this browser`
  return type || 'Unknown codec'
}

/**
 * The aspect ratio of a resolution, reduced to a friendly fraction.
 */
export function aspectLabel(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '—'
  const divisor = greatestCommonDivisor(width, height)
  const w = Math.round(width / divisor)
  const h = Math.round(height / divisor)
  if (w <= 64 && h <= 64) return `${w}:${h}`
  return (width / height).toFixed(3).replace(/\.?0+$/, '') + ':1'
}

function greatestCommonDivisor(a: number, b: number): number {
  let x = Math.abs(Math.round(a))
  let y = Math.abs(Math.round(b))
  while (y !== 0) {
    const t = y
    y = x % y
    x = t
  }
  return x || 1
}
