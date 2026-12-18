/**
 * Pure maths helpers for the wave-two media tools.
 *
 * Nothing in this file touches the DOM, the network or the file system: every
 * function is plain arithmetic, so the algorithms can be unit tested without a
 * browser. The components in this folder turn these results into UI.
 */

/* -------------------------------------------------------------------------- */
/*                                   Numbers                                  */
/* -------------------------------------------------------------------------- */

/** Clamp a number into an inclusive range. Non-numbers fall back to `min`. */
export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(Math.max(value, min), max)
}

/** dBFS for a linear amplitude. Digital silence is `-Infinity`. */
export function dbFromAmplitude(amplitude: number): number {
  if (!(amplitude > 0)) return -Infinity
  return 20 * Math.log10(amplitude)
}

/** Linear amplitude for a dBFS value. */
export function amplitudeFromDb(db: number): number {
  return Math.pow(10, db / 20)
}

/** Human duration, e.g. `3:04` or `1:02:03` past an hour. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Human duration with tenths of a second, e.g. `3:04.5`. */
export function formatPrecise(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.0'
  const m = Math.floor(seconds / 60)
  const s = (seconds % 60).toFixed(1).padStart(4, '0')
  return `${m}:${s}`
}

/* -------------------------------------------------------------------------- */
/*                                  Bitrate                                   */
/* -------------------------------------------------------------------------- */

/** A bitrate in kilobits per second. */
export interface BitrateResult {
  /** Average bitrate in kbps. */
  kbps: number
  /** The same figure in bits per second. */
  bps: number
  /** A human label such as `192 kbps` or `4.50 Mbps`. */
  label: string
  /** Size of a file of this bitrate lasting `durationSeconds`. */
  bytes: number
}

/** Format a bitrate in kbps for humans. */
export function formatBitrate(kbps: number): string {
  if (!Number.isFinite(kbps) || kbps <= 0) return '—'
  if (kbps >= 1000) return `${(kbps / 1000).toFixed(2)} Mbps`
  return `${Math.round(kbps)} kbps`
}

/**
 * Compute the average bitrate of a file from its size and duration.
 *
 * A zero or negative duration or size means the numbers cannot be trusted, so
 * the result is zero rather than `Infinity`.
 */
export function computeBitrate(bytes: number, durationSeconds: number): BitrateResult {
  if (!Number.isFinite(bytes) || !Number.isFinite(durationSeconds)) {
    return { kbps: 0, bps: 0, label: '—', bytes: 0 }
  }
  if (bytes <= 0 || durationSeconds <= 0) {
    return { kbps: 0, bps: 0, label: '—', bytes: 0 }
  }
  const bps = (bytes * 8) / durationSeconds
  const kbps = bps / 1000
  return {
    kbps,
    bps,
    label: formatBitrate(kbps),
    bytes,
  }
}

/** The file size, in bytes, needed to hold `kbps` for `durationSeconds`. */
export function computeFileSize(kbps: number, durationSeconds: number): number {
  if (!Number.isFinite(kbps) || !Number.isFinite(durationSeconds)) return 0
  if (kbps <= 0 || durationSeconds <= 0) return 0
  return Math.round((kbps * 1000 * durationSeconds) / 8)
}

/** Common sample rates, in Hz. */
export const SAMPLE_RATES = [8000, 11025, 16000, 22050, 32000, 44100, 48000, 96000] as const

/** Common bit depths, in bits per sample. */
export const BIT_DEPTHS = [8, 16, 24, 32] as const

/**
 * The raw bitrate of uncompressed PCM audio, in kbps.
 *
 * `sampleRate * bitDepth * channels` bits are stored every second.
 */
export function pcmBitrateKbps(
  sampleRate: number,
  bitDepth: number,
  channelCount: number,
): number {
  const bits = sampleRate * bitDepth * Math.max(1, channelCount)
  return bits / 1000
}

/** The size, in bytes, of uncompressed PCM audio of the given length. */
export function pcmSizeBytes(
  sampleRate: number,
  bitDepth: number,
  channelCount: number,
  durationSeconds: number,
): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 0
  const bytesPerSecond = sampleRate * (bitDepth / 8) * Math.max(1, channelCount)
  return Math.round(bytesPerSecond * durationSeconds)
}

/**
 * The nominal bitrate of a lossy audio format at a given sample rate.
 *
 * The usual target is "bits per sample" — 128 kbps at 44.1 kHz stereo means
 * 16 bits per sample per channel.
 */
export function lossyBitrateKbps(
  sampleRate: number,
  channelCount: number,
  bitsPerSample: number,
): number {
  return (sampleRate * Math.max(1, channelCount) * bitsPerSample) / 1000
}

/**
 * Rate-control modes understood by the bitrate calculators.
 *
 * `cbr` is a constant bitrate, `vbr` spends more bits on hard passages, and
 * `abr` sits in between with a stated average.
 */
export type RateControl = 'cbr' | 'vbr' | 'abr'

/** A human explanation of how a rate-control mode behaves. */
export const RATE_CONTROL_NOTES: Record<RateControl, string> = {
  cbr: 'Constant bitrate — every second uses the same number of bits, so the file size is exactly predictable.',
  vbr: 'Variable bitrate — simple passages use fewer bits and complex passages use more, so the average is only an estimate.',
  abr: 'Average bitrate — the encoder targets an average but may vary above and below it.',
}

/**
 * The peak-to-average ratio a variable bitrate encoder is assumed to use.
 *
 * VBR encoders typically spend up to 1.4x the average on the hardest
 * passages. This is used to report a worst-case bitrate alongside the
 * average so the numbers are not misleading.
 */
export const VBR_PEAK_FACTOR = 1.4

/**
 * The bitrate of a VBR stream at its worst moment, given the average.
 */
export function vbrPeakKbps(averageKbps: number): number {
  return averageKbps * VBR_PEAK_FACTOR
}

/**
 * A rough quality label for an audio bitrate.
 *
 * The bands follow what listeners and encoders generally agree on for stereo
 * MP3/AAC material.
 */
export function audioQualityLabel(kbps: number): string {
  if (!Number.isFinite(kbps) || kbps <= 0) return 'Unknown'
  if (kbps < 64) return 'Very low'
  if (kbps < 96) return 'Low'
  if (kbps < 128) return 'Fair'
  if (kbps < 192) return 'Good'
  if (kbps < 256) return 'High'
  if (kbps < 320) return 'Very high'
  return 'Near-lossless'
}

/**
 * A rough quality label for a video bitrate at a given resolution.
 *
 * Video needs far more bits than audio, so the bands scale with the pixel
 * count rather than being absolute.
 */
export function videoQualityLabel(
  kbps: number,
  width: number,
  height: number,
): string {
  if (!Number.isFinite(kbps) || kbps <= 0) return 'Unknown'
  if (width <= 0 || height <= 0) return 'Unknown'
  const pixels = width * height
  // Bits per pixel per frame is the standard way to judge video quality.
  const bitsPerPixel = kbps * 1000 / pixels / 30
  if (bitsPerPixel >= 0.12) return 'Excellent'
  if (bitsPerPixel >= 0.08) return 'Good'
  if (bitsPerPixel >= 0.05) return 'Acceptable'
  if (bitsPerPixel >= 0.03) return 'Low'
  return 'Very low'
}

/**
 * The number of frames in a video of `durationSeconds` at `fps`.
 */
export function frameCount(durationSeconds: number, fps: number): number {
  if (!Number.isFinite(durationSeconds) || !Number.isFinite(fps)) return 0
  if (durationSeconds <= 0 || fps <= 0) return 0
  return Math.round(durationSeconds * fps)
}

/* -------------------------------------------------------------------------- */
/*                              Loudness & silence                            */
/* -------------------------------------------------------------------------- */

/** A measured level of an audio signal. */
export interface LevelReading {
  /** RMS amplitude, linear (0…1). */
  rms: number
  /** RMS level in dBFS. */
  rmsDb: number
  /** Highest absolute sample value, linear. */
  peak: number
  /** Highest absolute sample value in dBFS. */
  peakDb: number
}

/**
 * The RMS and peak levels of a set of channels.
 *
 * Every sample of every channel contributes to the RMS, so a stereo file is
 * measured across both sides.
 */
export function measureLevels(channels: Float32Array[]): LevelReading {
  let sum = 0
  let count = 0
  let peak = 0
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      const value = channel[i]
      sum += value * value
      count += 1
      const absolute = Math.abs(value)
      if (absolute > peak) peak = absolute
    }
  }
  const rms = count === 0 ? 0 : Math.sqrt(sum / count)
  return {
    rms,
    rmsDb: dbFromAmplitude(rms),
    peak,
    peakDb: dbFromAmplitude(peak),
  }
}

/**
 * The approximate integrated loudness of a signal, in LUFS.
 *
 * This is a simplified EBU R128 / ITU-R BS.1770 measurement: the signal is
 * K-weighted with a shelving filter and a high-pass, split into 400 ms
 * blocks with 75 % overlap, and gated at -70 LUFS with a further -10 LU
 * relative gate. It is an approximation of the reference measurement, not a
 * certified one.
 */
export function integratedLufs(channels: Float32Array[], sampleRate: number): number {
  if (channels.length === 0 || sampleRate <= 0) return -Infinity
  const blockSize = Math.round(0.4 * sampleRate)
  const step = Math.round(0.1 * sampleRate)
  if (blockSize <= 0) return -Infinity

  const weighted = channels.map((channel) => kWeight(channel, sampleRate))

  const blockLoudness: number[] = []
  for (let start = 0; start + blockSize <= weighted[0].length; start += step) {
    let sum = 0
    for (const channel of weighted) {
      let blockSum = 0
      for (let i = start; i < start + blockSize; i += 1) {
        blockSum += channel[i] * channel[i]
      }
      sum += blockSum / blockSize
    }
    if (sum <= 0) continue
    blockLoudness.push(-0.691 + 10 * Math.log10(sum))
  }

  if (blockLoudness.length === 0) return -Infinity

  // Absolute gate at -70 LUFS.
  const absoluteGated = blockLoudness.filter((value) => value > -70)
  if (absoluteGated.length === 0) return -Infinity

  // Relative gate: 10 LU below the absolute-gated mean.
  const absoluteMean =
    absoluteGated.reduce((sum, value) => sum + 10 ** (value / 10), 0) / absoluteGated.length
  const relativeThreshold = -0.691 + 10 * Math.log10(absoluteMean) - 10

  const relativeGated = absoluteGated.filter((value) => value > relativeThreshold)
  const gated = relativeGated.length > 0 ? relativeGated : absoluteGated
  const mean = gated.reduce((sum, value) => sum + 10 ** (value / 10), 0) / gated.length
  return -0.691 + 10 * Math.log10(mean)
}

/**
 * Apply the BS.1770 K-weighting to a channel.
 *
 * Stage one is a 4 dB high-shelf at 1681 Hz; stage two is a high-pass at
 * 38 Hz. Both are one-pole-ish biquads, implemented directly.
 */
function kWeight(channel: Float32Array, sampleRate: number): Float32Array {
  const shelf = biquadHighShelf(sampleRate, 1681.974, 3.999)
  const highPass = biquadHighPass(sampleRate, 38.135, 0.5)
  return biquad(highPass, biquad(shelf, channel))
}

/** Coefficients of a biquad filter. */
export interface BiquadCoefficients {
  b0: number
  b1: number
  b2: number
  a1: number
  a2: number
}

/** The coefficients of the BS.1770 high-shelf filter. */
export function biquadHighShelf(
  sampleRate: number,
  frequency: number,
  gainDb: number,
): BiquadCoefficients {
  const A = Math.pow(10, gainDb / 40)
  const omega = (2 * Math.PI * frequency) / sampleRate
  const cos = Math.cos(omega)
  const sin = Math.sin(omega)
  const alpha = sin / 2 * Math.sqrt(2)
  const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha
  const a0 = A + 1 - (A - 1) * cos + twoSqrtAAlpha
  return {
    b0: (A * (A + 1 + (A - 1) * cos + twoSqrtAAlpha)) / a0,
    b1: (-2 * A * (A - 1 + (A + 1) * cos)) / a0,
    b2: (A * (A + 1 + (A - 1) * cos - twoSqrtAAlpha)) / a0,
    a1: (2 * ((A - 1) - (A + 1) * cos)) / a0,
    a2: (A + 1 - (A - 1) * cos - twoSqrtAAlpha) / a0,
  }
}

/** The coefficients of the BS.1770 RLB high-pass filter. */
export function biquadHighPass(
  sampleRate: number,
  frequency: number,
  q: number,
): BiquadCoefficients {
  const omega = (2 * Math.PI * frequency) / sampleRate
  const cos = Math.cos(omega)
  const sin = Math.sin(omega)
  const alpha = sin / (2 * q)
  const a0 = 1 + alpha
  return {
    b0: (1 + cos) / 2 / a0,
    b1: (-(1 + cos)) / a0,
    b2: (1 + cos) / 2 / a0,
    a1: (-2 * cos) / a0,
    a2: (1 - alpha) / a0,
  }
}

/** Run a signal through a biquad filter. */
export function biquad(
  coefficients: BiquadCoefficients,
  input: Float32Array,
): Float32Array {
  const output = new Float32Array(input.length)
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  for (let i = 0; i < input.length; i += 1) {
    const x0 = input[i]
    const y0 =
      coefficients.b0 * x0 +
      coefficients.b1 * x1 +
      coefficients.b2 * x2 -
      coefficients.a1 * y1 -
      coefficients.a2 * y2
    x2 = x1
    x1 = x0
    y2 = y1
    y1 = y0
    output[i] = y0
  }
  return output
}

/** A stretch of silence inside an audio file. */
export interface SilenceRegion {
  /** Start of the silent stretch, in seconds. */
  start: number
  /** End of the silent stretch, in seconds. */
  end: number
  /** Length of the silent stretch, in seconds. */
  duration: number
}

/**
 * Find the silent stretches in a mono signal.
 *
 * The signal is measured in windows of `windowSeconds`; a window whose peak
 * is at or below `thresholdDb` counts as silent. Runs of silent windows
 * shorter than `minSilenceSeconds` are ignored.
 */
export function findSilence(
  samples: Float32Array,
  sampleRate: number,
  thresholdDb: number,
  minSilenceSeconds: number,
  windowSeconds = 0.01,
): SilenceRegion[] {
  if (sampleRate <= 0 || samples.length === 0) return []
  const windowFrames = Math.max(1, Math.round(windowSeconds * sampleRate))
  const windowCount = Math.ceil(samples.length / windowFrames)
  const minWindows = Math.max(1, Math.round(minSilenceSeconds / windowSeconds))

  const regions: SilenceRegion[] = []
  let runStart = -1
  for (let w = 0; w <= windowCount; w += 1) {
    let silent = false
    if (w < windowCount) {
      const start = w * windowFrames
      const end = Math.min(samples.length, start + windowFrames)
      let peak = 0
      for (let i = start; i < end; i += 1) {
        const value = Math.abs(samples[i])
        if (value > peak) peak = value
      }
      silent = dbFromAmplitude(peak) <= thresholdDb
    }
    if (silent && runStart === -1) runStart = w
    if (!silent && runStart !== -1) {
      if (w - runStart >= minWindows) {
        const start = runStart * windowSeconds
        const end = Math.min(samples.length / sampleRate, w * windowSeconds)
        regions.push({ start, end, duration: end - start })
      }
      runStart = -1
    }
  }
  return regions
}

/**
 * Decide whether a peak amplitude counts as silence at a given threshold.
 *
 * Exposed separately so the rule can be tested without decoding audio.
 */
export function isSilentPeak(peak: number, thresholdDb: number): boolean {
  return dbFromAmplitude(peak) <= thresholdDb
}

/** The total length of a set of silence regions, in seconds. */
export function totalSilence(regions: SilenceRegion[]): number {
  return regions.reduce((sum, region) => sum + region.duration, 0)
}


/**
 * Mix a set of channels down to one.
 *
 * The channels are averaged rather than summed, so a stereo file and a mono
 * file of the same material produce the same levels.
 */
export function mixToMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0)
  const length = channels[0]?.length ?? 0
  const output = new Float32Array(length)
  if (channels.length === 1) {
    output.set(channels[0] ?? new Float32Array(0))
    return output
  }
  for (const channel of channels) {
    for (let i = 0; i < length; i += 1) {
      output[i] += channel[i] ?? 0
    }
  }
  for (let i = 0; i < length; i += 1) {
    output[i] /= channels.length
  }
  return output
}
