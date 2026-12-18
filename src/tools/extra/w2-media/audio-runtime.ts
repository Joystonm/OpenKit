/**
 * Browser-side audio helpers for the wave-two media tools.
 *
 * Decoding uses the Web Audio API and every export path writes a real 16-bit
 * PCM RIFF/WAVE file. Nothing is ever uploaded.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

/** A decoded audio file split into raw channel data. */
export interface DecodedAudio {
  /** One Float32Array per channel, all the same length. */
  channels: Float32Array[]
  /** Sample rate of the decoded buffer. */
  sampleRate: number
  /** Duration in seconds. */
  duration: number
  /** Number of channels. */
  channelCount: number
}

let sharedContext: AudioContext | null = null

/** A single lazily-created AudioContext, reused across decodes. */
export function getAudioContext(): AudioContext {
  if (!sharedContext || sharedContext.state === 'closed') {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) throw new Error('This browser does not support the Web Audio API.')
    sharedContext = new Ctor()
  }
  return sharedContext
}

/**
 * Decode an audio file into raw channel data.
 *
 * `decodeAudioData` resamples to the AudioContext's rate, so the reported
 * sample rate is the decoded rate rather than necessarily the file's own.
 */
export async function decodeAudioFile(file: File): Promise<DecodedAudio> {
  const context = getAudioContext()
  const bytes = await file.arrayBuffer()
  let buffer: AudioBuffer
  try {
    buffer = await context.decodeAudioData(bytes.slice(0))
  } catch {
    throw new Error(
      'This browser could not decode the file. Its container or codec may not be supported (try WAV, MP3, M4A/AAC, OGG or FLAC).',
    )
  }
  const channels: Float32Array[] = []
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    channels.push(buffer.getChannelData(c).slice())
  }
  return {
    channels,
    sampleRate: buffer.sampleRate,
    duration: buffer.duration,
    channelCount: buffer.numberOfChannels,
  }
}

/**
 * Encode raw channels as a 16-bit PCM RIFF/WAVE file.
 *
 * The header is written byte-by-byte in little-endian order exactly as the
 * WAVE specification requires, so the result opens in any player.
 */
export function encodeWav(channels: Float32Array[], sampleRate: number): Blob {
  const channelCount = Math.max(1, channels.length)
  const frames = channels[0]?.length ?? 0
  const bytesPerSample = 2
  const blockAlign = channelCount * bytesPerSample
  const dataSize = frames * blockAlign
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)

  writeString(view, 0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeString(view, 8, 'WAVE')
  writeString(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channelCount, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeString(view, 36, 'data')
  view.setUint32(40, dataSize, true)

  let offset = 44
  for (let i = 0; i < frames; i += 1) {
    for (let c = 0; c < channelCount; c += 1) {
      const source = channels[c] ?? channels[0]
      const raw = source ? source[i] : 0
      const clamped = raw > 1 ? 1 : raw < -1 ? -1 : raw
      const value = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff)
      view.setInt16(offset, value, true)
      offset += 2
    }
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

function writeString(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i))
  }
}

/**
 * Copy a range of samples out of every channel.
 */
export function sliceChannels(
  channels: Float32Array[],
  startFrame: number,
  endFrame: number,
): Float32Array[] {
  const start = Math.max(0, Math.floor(startFrame))
  const end = Math.max(start, Math.floor(endFrame))
  return channels.map((channel) => channel.slice(start, end))
}

/**
 * Apply a linear fade to the start and end of a set of channels.
 *
 * The fade lengths are given in frames so they follow the sample rate.
 */
export function applyFade(
  channels: Float32Array[],
  fadeInFrames: number,
  fadeOutFrames: number,
): Float32Array[] {
  return channels.map((channel) => {
    const output = channel.slice()
    const length = output.length
    const fadeIn = Math.min(Math.max(0, Math.floor(fadeInFrames)), length)
    const fadeOut = Math.min(Math.max(0, Math.floor(fadeOutFrames)), length)

    for (let i = 0; i < fadeIn; i += 1) {
      output[i] *= i / fadeIn
    }
    for (let i = 0; i < fadeOut; i += 1) {
      const index = length - 1 - i
      if (index < 0) break
      output[index] *= i / fadeOut
    }
    return output
  })
}

/**
 * Repeat a set of channels end to end, keeping the channel count.
 */
export function repeatChannels(channels: Float32Array[], times: number): Float32Array[] {
  const count = Math.max(1, Math.floor(times))
  if (count === 1) return channels
  const total = (channels[0]?.length ?? 0) * count
  return channels.map((_channel, c) => {
    const merged = new Float32Array(total)
    let offset = 0
    for (let t = 0; t < count; t += 1) {
      const source = channels[c] ?? channels[0]
      if (source) merged.set(source, offset)
      offset += source?.length ?? 0
    }
    return merged
  })
}

/**
 * Play a set of channels through the shared AudioContext.
 *
 * Returns a stop function; playback is stopped when the tool unmounts.
 */
export function playChannels(
  channels: Float32Array[],
  sampleRate: number,
): { stop: () => void; duration: number } {
  const context = getAudioContext()
  const buffer = context.createBuffer(
    Math.max(1, channels.length),
    Math.max(1, channels[0]?.length ?? 1),
    sampleRate,
  )
  for (let c = 0; c < channels.length; c += 1) {
    buffer.getChannelData(c).set(channels[c])
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(context.destination)
  if (context.state === 'suspended') void context.resume()
  source.start()
  return {
    stop: () => {
      try {
        source.stop()
      } catch {
        // Already stopped.
      }
      source.disconnect()
    },
    duration: buffer.duration,
  }
}

/**
 * The audio file a tool is working on, plus its decoded samples.
 *
 * Decoding starts as soon as a file is chosen so the tools can show real
 * measurements rather than guesses.
 */
export interface AudioFileState {
  file: File | null
  decoded: DecodedAudio | null
  loading: boolean
  error: string | null
  /** Choose a file. Passing `null` clears the selection. */
  select: (file: File | null) => void
  /** Clear the selection, the decoded data and any error. */
  reset: () => void
}

/**
 * React state for the chosen audio file and its decoded samples.
 *
 * A newer file always wins: the decode is tagged, so a slow decode of an old
 * file cannot overwrite a newer one.
 */
export function useAudioFile(): AudioFileState {
  const [file, setFile] = useState<File | null>(null)
  const [decoded, setDecoded] = useState<DecodedAudio | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tokenRef = useRef(0)

  const select = useCallback((next: File | null) => {
    tokenRef.current += 1
    const token = tokenRef.current
    setFile(next)
    setDecoded(null)
    setError(null)
    if (!next) {
      setLoading(false)
      return
    }
    setLoading(true)
    decodeAudioFile(next)
      .then((result) => {
        if (token !== tokenRef.current) return
        setDecoded(result)
        setLoading(false)
      })
      .catch((e: unknown) => {
        if (token !== tokenRef.current) return
        setError(e instanceof Error ? e.message : 'Could not read that audio file.')
        setLoading(false)
      })
  }, [])

  const reset = useCallback(() => {
    tokenRef.current += 1
    setFile(null)
    setDecoded(null)
    setError(null)
    setLoading(false)
  }, [])

  return { file, decoded, loading, error, select, reset }
}

/**
 * An object URL for a file, revoked when the file changes or on unmount.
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
