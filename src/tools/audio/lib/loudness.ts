import { applyBiquad, type Biquad } from './dsp'

/**
 * Loudness measurement to ITU-R BS.1770-4 (EBU R128).
 *
 * The signal is K-weighted with the two filters the recommendation defines, cut
 * into overlapping blocks, gated and turned into LUFS. The loudness range is
 * measured the way EBU Tech 3342 describes it.
 */

/** The result of a loudness measurement. */
export interface LoudnessReport {
  /** Integrated loudness in LUFS. */
  integrated: number
  /** The loudest 400 ms window, in LUFS. */
  momentaryMax: number
  /** The loudest 3 second window, in LUFS. */
  shortTermMax: number
  /** Loudness range in LU, or 0 when the file is too short to measure it. */
  range: number
  /** The highest sample value in dBFS. */
  samplePeakDb: number
  /** The highest value after 4× oversampling, in dBTP. */
  truePeakDb: number
  /** The relative gate the integrated value was measured under, in LUFS. */
  gateThreshold: number
  /** True when the file is shorter than one 400 ms block. */
  tooShort: boolean
  /** Every 400 ms window, in LUFS. */
  momentary: number[]
  /** Every 3 second window, in LUFS. */
  shortTerm: number[]
}

/** The offset that turns a mean square into LUFS. */
const OFFSET = -0.691

/** Block length for the momentary measurement, in seconds. */
const BLOCK_SECONDS = 0.4

/** Hop between momentary blocks, in seconds. */
const HOP_SECONDS = 0.1

/** Length of a short-term block, in seconds. */
const SHORT_TERM_SECONDS = 3

/** Hop between short-term blocks, in seconds. */
const SHORT_TERM_HOP_SECONDS = 1

/** The absolute gate from the recommendation, in LUFS. */
const ABSOLUTE_GATE = -70

/**
 * The K-weighting pre-filter, a high shelf at 1681.97 Hz.
 *
 * The coefficients come from the bilinear transform of the analog prototype in
 * the recommendation, so they are correct at any sample rate.
 */
function preFilter(sampleRate: number): Biquad {
  const db = 3.999843853973347
  const frequency = 1681.974450955533
  const q = 0.7071752369554196
  const k = Math.tan((Math.PI * frequency) / sampleRate)
  const vh = Math.pow(10, db / 20)
  const vb = Math.pow(vh, 0.4996667741545416)
  const a0 = 1 + k / q + k * k
  return {
    b0: (vh + (vb * k) / q + k * k) / a0,
    b1: (2 * (k * k - vh)) / a0,
    b2: (vh - (vb * k) / q + k * k) / a0,
    a1: (2 * (k * k - 1)) / a0,
    a2: (1 - k / q + k * k) / a0,
  }
}

/**
 * The RLB high-pass at 38.14 Hz.
 *
 * It is the second stage of the K-weighting chain.
 */
function rlbFilter(sampleRate: number): Biquad {
  const frequency = 38.13547087602444
  const q = 0.5003270373238773
  const k = Math.tan((Math.PI * frequency) / sampleRate)
  const a0 = 1 + k / q + k * k
  return {
    b0: 1 / a0,
    b1: -2 / a0,
    b2: 1 / a0,
    a1: (2 * (k * k - 1)) / a0,
    a2: (1 - k / q + k * k) / a0,
  }
}

/** Apply the K-weighting chain to one channel. */
function kWeight(channel: Float32Array, sampleRate: number): Float32Array {
  const shelf = preFilter(sampleRate)
  const highPass = rlbFilter(sampleRate)
  return applyBiquad(applyBiquad(channel, shelf), highPass)
}

/** Turn a mean square into LUFS. */
function toLufs(meanSquare: number): number {
  if (meanSquare <= 0) return -Infinity
  return OFFSET + 10 * Math.log10(meanSquare)
}

/**
 * The mean square of every block of a weighted signal.
 *
 * The blocks are `blockSeconds` long and start every `hopSeconds`.
 */
function blockEnergies(
  weighted: Float32Array[],
  sampleRate: number,
  blockSeconds: number,
  hopSeconds: number,
): number[] {
  const length = weighted[0]?.length ?? 0
  const blockSize = Math.max(1, Math.round(blockSeconds * sampleRate))
  const hop = Math.max(1, Math.round(hopSeconds * sampleRate))
  if (length < blockSize) return []

  const energies: number[] = []
  for (let start = 0; start + blockSize <= length; start += hop) {
    let total = 0
    for (const channel of weighted) {
      let sum = 0
      for (let i = 0; i < blockSize; i += 1) {
        const value = channel[start + i]
        sum += value * value
      }
      total += sum / blockSize
    }
    energies.push(total)
  }
  return energies
}

/** The outcome of applying the two gates. */
interface Gated {
  value: number
  threshold: number
  used: number
}

/**
 * Apply the absolute and relative gates to a list of block energies.
 *
 * `relativeOffset` is the number of decibels below the ungated mean that the
 * relative gate sits — 10 LU for the integrated loudness, 20 LU for the
 * loudness range.
 */
function gate(energies: number[], relativeOffset: number): Gated {
  const loudnesses = energies.map((energy) => toLufs(energy))
  const aboveAbsolute = energies.filter((_, index) => loudnesses[index] > ABSOLUTE_GATE)
  if (aboveAbsolute.length === 0) {
    return { value: -Infinity, threshold: ABSOLUTE_GATE, used: 0 }
  }

  const meanEnergy =
    aboveAbsolute.reduce((total, energy) => total + energy, 0) / aboveAbsolute.length
  const threshold = toLufs(meanEnergy) - relativeOffset

  const kept = energies.filter((_, index) => loudnesses[index] > ABSOLUTE_GATE && loudnesses[index] > threshold)
  if (kept.length === 0) {
    return { value: -Infinity, threshold, used: 0 }
  }

  const finalMean = kept.reduce((total, energy) => total + energy, 0) / kept.length
  return { value: toLufs(finalMean), threshold, used: kept.length }
}

/** The power mean of a list of loudness values, in LUFS. */
function powerMean(loudnesses: number[]): number {
  const usable = loudnesses.filter((value) => Number.isFinite(value))
  if (usable.length === 0) return -Infinity
  let total = 0
  for (const value of usable) {
    total += Math.pow(10, (value - OFFSET) / 10)
  }
  return toLufs(total / usable.length)
}

/** A percentile of a list of values, with linear interpolation. */
function percentile(values: number[], fraction: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  if (sorted.length === 1) return sorted[0]
  const position = fraction * (sorted.length - 1)
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  if (lower === upper) return sorted[lower]
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower)
}

/** The Catmull-Rom value between two samples. */
function interpolate(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t
  const t3 = t2 * t
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  )
}

/** The highest sample value across every channel. */
function samplePeak(channels: Float32Array[]): number {
  let peak = 0
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      const value = Math.abs(channel[i])
      if (value > peak) peak = value
    }
  }
  return peak
}

/**
 * The highest value after 4× oversampling.
 *
 * This is an estimate: real true-peak meters use a specific FIR filter, while
 * this one interpolates between samples with a cubic curve, which finds the
 * peaks between the samples well but is not the same filter.
 */
function truePeak(channels: Float32Array[]): number {
  let peak = 0
  for (const channel of channels) {
    const length = channel.length
    if (length === 0) continue
    for (let i = 0; i < length - 1; i += 1) {
      const p0 = channel[Math.max(0, i - 1)]
      const p1 = channel[i]
      const p2 = channel[i + 1]
      const p3 = channel[Math.min(length - 1, i + 2)]
      for (let step = 1; step < 4; step += 1) {
        const value = Math.abs(interpolate(p0, p1, p2, p3, step / 4))
        if (value > peak) peak = value
      }
    }
  }
  return peak
}

/**
 * Measure the loudness of a set of channels.
 *
 * The measurement follows ITU-R BS.1770-4 and EBU Tech 3342. Only mono and
 * stereo are weighted the way the recommendation describes; anything else has
 * its channels summed with equal weight.
 */
export function measureLoudness(
  channels: Float32Array[],
  sampleRate: number,
): LoudnessReport {
  const weighted = channels.map((channel) => kWeight(channel, sampleRate))

  const momentary = blockEnergies(weighted, sampleRate, BLOCK_SECONDS, HOP_SECONDS)
  const integrated = gate(momentary, 10)

  const shortTermEnergies = blockEnergies(weighted, sampleRate, SHORT_TERM_SECONDS, SHORT_TERM_HOP_SECONDS)
  const shortTermLoudnesses = shortTermEnergies.map((energy) => toLufs(energy))
  const shortTermMax = shortTermLoudnesses.length
    ? Math.max(...shortTermLoudnesses)
    : -Infinity

  // The loudness range is the spread of the short-term values that survive
  // both gates, between the 10th and the 95th percentile.
  const aboveAbsolute = shortTermLoudnesses.filter((value) => value > ABSOLUTE_GATE)
  const relativeThreshold = powerMean(aboveAbsolute) - 20
  const kept = shortTermLoudnesses.filter(
    (value) => value > ABSOLUTE_GATE && value > relativeThreshold,
  )
  const range = kept.length >= 2 ? percentile(kept, 0.95) - percentile(kept, 0.1) : 0

  const momentaryMax = momentary.length ? Math.max(...momentary.map((energy) => toLufs(energy))) : -Infinity

  const peak = samplePeak(channels)
  const over = truePeak(channels)

  return {
    integrated: integrated.value,
    momentaryMax,
    shortTermMax,
    range,
    samplePeakDb: peak > 0 ? 20 * Math.log10(peak) : -Infinity,
    truePeakDb: over > 0 ? 20 * Math.log10(over) : -Infinity,
    gateThreshold: integrated.threshold,
    tooShort: momentary.length === 0,
    momentary: momentary.map((energy) => toLufs(energy)),
    shortTerm: shortTermLoudnesses,
  }
}

/**
 * Format a LUFS value for display.
 *
 * Negative infinity means there was no measurable signal.
 */
export function formatLufs(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return `${value.toFixed(1)} LUFS`
}

/**
 * Format a dBTP or dBFS value for display.
 */
export function formatDbTp(value: number): string {
  if (!Number.isFinite(value)) return '-inf dBTP'
  return `${value.toFixed(1)} dBTP`
}
