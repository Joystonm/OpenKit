import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Shared Web Audio helpers for the OpenKit audio tools.
 *
 * Decoding uses `AudioContext.decodeAudioData`, and every export path writes
 * a real 16-bit RIFF/WAVE file that any player can open.
 */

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
  /** The underlying buffer, kept for playback. */
  buffer: AudioBuffer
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

/** Close the shared AudioContext (used when a tool unmounts). */
export async function closeAudioContext(): Promise<void> {
  if (sharedContext && sharedContext.state !== 'closed') {
    await sharedContext.close()
  }
  sharedContext = null
}

/**
 * Decode an audio file into raw channel data.
 *
 * `decodeAudioData` resamples to the browser's AudioContext rate, so the
 * reported sample rate is the decoded rate, not necessarily the file's native
 * rate.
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
    buffer,
  }
}

/** Write an ASCII string into a DataView at a byte offset. */
function writeString(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i))
  }
}

/**
 * Encode raw channels as a 16-bit PCM RIFF/WAVE file.
 *
 * The header is written byte-by-byte (little-endian) exactly as the WAVE
 * specification requires, so the result opens in any player.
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
  view.setUint32(16, 16, true) // PCM fmt chunk size
  view.setUint16(20, 1, true) // format tag: 1 = integer PCM
  view.setUint16(22, channelCount, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true) // byte rate
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true) // bits per sample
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

/** Native header information read straight out of a WAV file. */
export interface WavHeader {
  sampleRate: number
  channels: number
  bitDepth: number
  duration: number
}

/**
 * Parse a WAV file's `fmt ` and `data` chunks.
 *
 * Returns `null` when the file is not a RIFF/WAVE container.
 */
export function parseWavHeader(bytes: Uint8Array): WavHeader | null {
  if (bytes.length < 44) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const tag = (offset: number) =>
    String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3),
    )
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null

  let offset = 12
  let sampleRate = 0
  let channels = 0
  let bitDepth = 16
  let dataSize = 0
  let byteRate = 0

  while (offset + 8 <= view.byteLength) {
    const chunkId = tag(offset)
    const chunkSize = view.getUint32(offset + 4, true)
    const body = offset + 8
    if (chunkId === 'fmt ' && body + 16 <= view.byteLength) {
      channels = view.getUint16(body + 2, true)
      sampleRate = view.getUint32(body + 4, true)
      byteRate = view.getUint32(body + 8, true)
      bitDepth = view.getUint16(body + 14, true)
    } else if (chunkId === 'data') {
      dataSize = Math.min(chunkSize, view.byteLength - body)
      offset = body + dataSize + (dataSize % 2)
      continue
    }
    offset = body + chunkSize + (chunkSize % 2)
  }

  if (!sampleRate || !channels) return null
  const duration = byteRate > 0 ? dataSize / byteRate : 0
  return { sampleRate, channels, bitDepth, duration }
}

/** Convert a linear amplitude (0…1) to dBFS. */
export function toDb(linear: number): number {
  if (linear <= 0) return -Infinity
  return 20 * Math.log10(linear)
}

/** Convert dBFS to a linear amplitude factor. */
export function fromDb(db: number): number {
  return Math.pow(10, db / 20)
}

/** The highest absolute sample value across all channels. */
export function peakOf(channels: Float32Array[]): number {
  let peak = 0
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      const value = Math.abs(channel[i])
      if (value > peak) peak = value
    }
  }
  return peak
}

/** The root-mean-square level across all channels. */
export function rmsOf(channels: Float32Array[]): number {
  let sum = 0
  let count = 0
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      sum += channel[i] * channel[i]
      count += 1
    }
  }
  if (count === 0) return 0
  return Math.sqrt(sum / count)
}

/** Format a dBFS value for display (`-inf` when there is no signal). */
export function formatDb(db: number): string {
  if (!Number.isFinite(db)) return '-inf dBFS'
  return `${db.toFixed(1)} dBFS`
}

/** Copy a range of samples out of every channel. */
export function sliceChannels(
  channels: Float32Array[],
  startFrame: number,
  endFrame: number,
): Float32Array[] {
  const start = Math.max(0, Math.floor(startFrame))
  const end = Math.max(start, Math.floor(endFrame))
  return channels.map((channel) => channel.slice(start, end))
}

/** Concatenate channel groups end to end, keeping the channel count. */
export function concatChannelGroups(groups: Float32Array[][]): Float32Array[] {
  if (groups.length === 0) return []
  const channelCount = Math.max(...groups.map((group) => group.length))
  const total = groups.reduce((sum, group) => sum + (group[0]?.length ?? 0), 0)
  const result: Float32Array[] = []
  for (let c = 0; c < channelCount; c += 1) {
    const merged = new Float32Array(total)
    let offset = 0
    for (const group of groups) {
      const source = group[c] ?? group[0]
      if (!source) continue
      merged.set(source, offset)
      offset += source.length
    }
    result.push(merged)
  }
  return result
}

/**
 * Resample channels by linear interpolation.
 *
 * A `factor` of 2 plays the audio twice as fast (and half as long) with the
 * pitch shifted up by an octave.
 */
export function resampleChannels(channels: Float32Array[], factor: number): Float32Array[] {
  const sourceLength = channels[0]?.length ?? 0
  if (sourceLength === 0) return channels
  const targetLength = Math.max(1, Math.round(sourceLength / factor))
  return channels.map((channel) => {
    const output = new Float32Array(targetLength)
    for (let i = 0; i < targetLength; i += 1) {
      const position = i * factor
      const index = Math.floor(position)
      const fraction = position - index
      const a = channel[index] ?? 0
      const b = channel[index + 1] ?? a
      output[i] = a + (b - a) * fraction
    }
    return output
  })
}

/**
 * Time-stretch channels without changing the pitch (WSOLA).
 *
 * A `stretch` of 2 makes the audio twice as long while keeping its pitch.
 * The overlap-add window is Hann shaped and the frame alignment is refined
 * by cross-correlation so the result stays free of phasey artefacts.
 */
export function timeStretchChannels(channels: Float32Array[], stretch: number): Float32Array[] {
  const inputLength = channels[0]?.length ?? 0
  if (inputLength === 0 || Math.abs(stretch - 1) < 0.0001) return channels

  const frameSize = 1024
  const synthesisHop = frameSize >> 1
  const analysisHop = synthesisHop / stretch
  const outputLength = Math.max(frameSize, Math.round(inputLength * stretch))
  const frameCount = Math.max(1, Math.ceil((outputLength + frameSize) / synthesisHop))
  const searchRadius = 256
  const compareLength = 128

  // A mono mix is used to pick frame alignments so every channel stays in sync.
  const mono = mixToMono(channels)
  const window = new Float32Array(frameSize)
  for (let i = 0; i < frameSize; i += 1) {
    window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (frameSize - 1))
  }

  const output = channels.map(() => new Float32Array(outputLength))
  const previousPosition = { value: 0 }

  for (let frame = 0; frame < frameCount; frame += 1) {
    const outputPosition = frame * synthesisHop
    const idealPosition = Math.round(frame * analysisHop)
    let position = idealPosition

    if (frame > 0) {
      const reference = previousPosition.value + synthesisHop
      const low = Math.max(0, idealPosition - searchRadius)
      const high = Math.min(inputLength - frameSize, idealPosition + searchRadius)
      let bestScore = -Infinity
      // Coarse pass, then a fine pass around the winner.
      for (let step = 0; step <= 2; step += 1) {
        const stride = step === 0 ? 8 : 1
        const range = step === 0 ? high - low : 8
        for (let offset = -range; offset <= range; offset += stride) {
          const candidate = position + offset
          if (candidate < low || candidate > high) continue
          const score = correlate(mono, candidate, reference, compareLength)
          if (score > bestScore) {
            bestScore = score
            position = candidate
          }
        }
      }
    }

    previousPosition.value = position

    for (let c = 0; c < channels.length; c += 1) {
      const source = channels[c]
      const target = output[c]
      for (let i = 0; i < frameSize; i += 1) {
        const sample = source[position + i]
        if (sample === undefined) break
        target[outputPosition + i] += sample * window[i]
      }
    }
  }

  return output
}

/** Sum every channel into a single mono track. */
export function mixToMono(channels: Float32Array[]): Float32Array {
  const length = channels[0]?.length ?? 0
  if (channels.length <= 1) return channels[0]?.slice() ?? new Float32Array(0)
  const mono = new Float32Array(length)
  for (const channel of channels) {
    for (let i = 0; i < length; i += 1) mono[i] += channel[i]
  }
  for (let i = 0; i < length; i += 1) mono[i] /= channels.length
  return mono
}

/** Cross-correlation score between two regions of the same signal. */
function correlate(signal: Float32Array, a: number, b: number, length: number): number {
  let sum = 0
  for (let i = 0; i < length; i += 1) {
    const left = signal[a + i]
    const right = signal[b + i]
    if (left === undefined || right === undefined) break
    sum += left * right
  }
  return sum
}

/**
 * A Hann-windowed spectrum of one channel, computed with a radix-2 FFT.
 *
 * `fftSize` must be a power of two. The result holds `fftSize / 2` magnitudes
 * from the lowest frequency up to the Nyquist limit.
 */
export function computeSpectrum(
  channel: Float32Array,
  startFrame: number,
  fftSize: number,
): Float32Array {
  const size = nextPowerOfTwo(Math.max(16, Math.floor(fftSize)))
  const real = new Float64Array(size)
  const imaginary = new Float64Array(size)
  for (let i = 0; i < size; i += 1) {
    const value = channel[startFrame + i] ?? 0
    real[i] = value * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)))
  }
  fft(real, imaginary)
  const half = size / 2
  const spectrum = new Float32Array(half)
  for (let k = 0; k < half; k += 1) {
    spectrum[k] = Math.hypot(real[k], imaginary[k]) / size
  }
  return spectrum
}

/** The next power of two at or above a value. */
function nextPowerOfTwo(value: number): number {
  let size = 1
  while (size < value) size *= 2
  return size
}

/**
 * An in-place iterative radix-2 Cooley–Tukey FFT.
 *
 * The length of both arrays must be a power of two.
 */
function fft(real: Float64Array, imaginary: Float64Array): void {
  const n = real.length

  // Bit-reversal permutation.
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const tempReal = real[i]
      real[i] = real[j]
      real[j] = tempReal
      const tempImaginary = imaginary[i]
      imaginary[i] = imaginary[j]
      imaginary[j] = tempImaginary
    }
  }

  for (let length = 2; length <= n; length <<= 1) {
    const angle = (-2 * Math.PI) / length
    const stepReal = Math.cos(angle)
    const stepImaginary = Math.sin(angle)
    for (let start = 0; start < n; start += length) {
      let twiddleReal = 1
      let twiddleImaginary = 0
      const half = length >> 1
      for (let k = 0; k < half; k += 1) {
        const a = start + k
        const b = a + half
        const productReal = real[b] * twiddleReal - imaginary[b] * twiddleImaginary
        const productImaginary = real[b] * twiddleImaginary + imaginary[b] * twiddleReal
        real[b] = real[a] - productReal
        imaginary[b] = imaginary[a] - productImaginary
        real[a] += productReal
        imaginary[a] += productImaginary
        const nextReal = twiddleReal * stepReal - twiddleImaginary * stepImaginary
        twiddleImaginary = twiddleReal * stepImaginary + twiddleImaginary * stepReal
        twiddleReal = nextReal
      }
    }
  }
}

/** Human-friendly duration, e.g. `3:04`. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Human-friendly duration with tenths, e.g. `3:04.5`. */
export function formatPrecise(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.0'
  const m = Math.floor(seconds / 60)
  const s = (seconds % 60).toFixed(1).padStart(4, '0')
  return `${m}:${s}`
}

/**
 * The audio file a tool is working on, plus its decoded samples.
 *
 * Decoding happens as soon as a file is chosen so that every tool can show
 * real measurements (duration, channels, levels) instead of guesses.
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
 * A newer file always wins: the decode is tagged so a slow decode of an old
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
 *
 * Used for the inline `<audio>` preview.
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
 * An approximate bitrate in kbps.
 *
 * For WAV files the real bitrate comes from the header; for compressed
 * formats it is the file size divided by the decoded duration, so it is an
 * estimate of the source bitrate.
 */
export function estimateBitrateKbps(fileBytes: number, durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 0
  return Math.round((fileBytes * 8) / durationSeconds / 1000)
}

/**
 * Identify the container format from the first bytes of a file.
 *
 * The extension can lie, so the magic bytes are read instead. Returns `null`
 * when the header is not recognised.
 */
export async function sniffAudioContainer(file: File): Promise<string | null> {
  const head = await file.slice(0, 16).arrayBuffer()
  const bytes = new Uint8Array(head)
  if (bytes.length < 4) return null
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...Array.from(bytes.slice(start, start + length)))

  if (ascii(0, 4) === 'RIFF') return ascii(8, 4) === 'WAVE' ? 'WAV (RIFF)' : 'RIFF'
  if (ascii(0, 4) === 'FORM') return ascii(8, 4) === 'AIFF' ? 'AIFF' : 'IFF'
  if (ascii(0, 3) === 'ID3') return 'MP3 (ID3v2)'
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return 'MP3'
  if (ascii(0, 4) === 'OggS') return 'Ogg (Vorbis or Opus)'
  if (ascii(0, 4) === 'fLaC') return 'FLAC'
  if (ascii(4, 4) === 'ftyp') {
    const brand = ascii(8, 4).trim()
    return brand ? `MP4 / M4A (${brand})` : 'MP4 / M4A (AAC)'
  }
  if (ascii(4, 4) === 'M4A ') return 'M4A (AAC)'
  if (ascii(0, 5) === '#!AMR') return 'AMR'
  return null
}

/**
 * Copy channels into a new array with a different channel count.
 *
 * Mono is duplicated to fill stereo; stereo is mixed down to mono. This lets
 * clips with different layouts be joined into one file.
 */
export function conformChannels(channels: Float32Array[], count: number): Float32Array[] {
  const target = Math.max(1, Math.floor(count))
  if (channels.length === target) return channels
  if (channels.length === 0) {
    return Array.from({ length: target }, () => new Float32Array(0))
  }
  if (channels.length === 1) {
    return Array.from({ length: target }, () => channels[0])
  }
  const mono = mixToMono(channels)
  if (target === 1) return [mono]
  const result: Float32Array[] = []
  for (let c = 0; c < target; c += 1) {
    result.push(c < channels.length ? channels[c] : channels[channels.length - 1])
  }
  return result
}
