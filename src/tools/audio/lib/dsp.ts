/**
 * Small digital signal processing helpers for the audio tools.
 *
 * Everything here is plain JavaScript running on decoded sample data, so the
 * results are exact and reproducible and nothing is sent anywhere.
 */

/** The coefficients of a second order IIR filter. */
export interface Biquad {
  b0: number
  b1: number
  b2: number
  a1: number
  a2: number
}

/** One band of a graphic equaliser. */
export interface EqBand {
  /** The centre frequency in hertz. */
  frequency: number
  /** The gain in decibels. */
  gain: number
}

/**
 * Filter one channel with a biquad section.
 *
 * Direct form I, so the state is kept for every sample.
 */
export function applyBiquad(channel: Float32Array, filter: Biquad): Float32Array {
  const output = new Float32Array(channel.length)
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0

  for (let i = 0; i < channel.length; i += 1) {
    const x = channel[i]
    const y =
      filter.b0 * x + filter.b1 * x1 + filter.b2 * x2 - filter.a1 * y1 - filter.a2 * y2
    output[i] = y
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
  }

  return output
}

/** A peaking (bell) filter, as in the RBJ audio cookbook. */
export function peakingFilter(
  frequency: number,
  gainDb: number,
  q: number,
  sampleRate: number,
): Biquad {
  const amplitude = Math.pow(10, gainDb / 40)
  const omega = (2 * Math.PI * frequency) / sampleRate
  const alpha = Math.sin(omega) / (2 * q)
  const cosine = Math.cos(omega)

  const b0 = 1 + alpha * amplitude
  const b1 = -2 * cosine
  const b2 = 1 - alpha * amplitude
  const a0 = 1 + alpha / amplitude
  const a1 = -2 * cosine
  const a2 = 1 - alpha / amplitude

  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 }
}

/** A low shelf filter, as in the RBJ audio cookbook. */
export function lowShelfFilter(
  frequency: number,
  gainDb: number,
  sampleRate: number,
): Biquad {
  const amplitude = Math.pow(10, gainDb / 40)
  const omega = (2 * Math.PI * frequency) / sampleRate
  const cosine = Math.cos(omega)
  const alpha = (Math.sin(omega) / 2) * Math.sqrt(2)
  const sqrt = 2 * Math.sqrt(amplitude)

  const b0 = amplitude * (amplitude + 1 - (amplitude - 1) * cosine + sqrt * alpha)
  const b1 = 2 * amplitude * (amplitude - 1 - (amplitude + 1) * cosine)
  const b2 = amplitude * (amplitude + 1 - (amplitude - 1) * cosine - sqrt * alpha)
  const a0 = amplitude + 1 + (amplitude - 1) * cosine + sqrt * alpha
  const a1 = -2 * (amplitude - 1 + (amplitude + 1) * cosine)
  const a2 = amplitude + 1 + (amplitude - 1) * cosine - sqrt * alpha

  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 }
}

/** A high shelf filter, as in the RBJ audio cookbook. */
export function highShelfFilter(
  frequency: number,
  gainDb: number,
  sampleRate: number,
): Biquad {
  const amplitude = Math.pow(10, gainDb / 40)
  const omega = (2 * Math.PI * frequency) / sampleRate
  const cosine = Math.cos(omega)
  const alpha = (Math.sin(omega) / 2) * Math.sqrt(2)
  const sqrt = 2 * Math.sqrt(amplitude)

  const b0 = amplitude * (amplitude + 1 + (amplitude - 1) * cosine + sqrt * alpha)
  const b1 = -2 * amplitude * (amplitude - 1 + (amplitude + 1) * cosine)
  const b2 = amplitude * (amplitude + 1 + (amplitude - 1) * cosine - sqrt * alpha)
  const a0 = amplitude + 1 - (amplitude - 1) * cosine + sqrt * alpha
  const a1 = 2 * (amplitude - 1 - (amplitude + 1) * cosine)
  const a2 = amplitude + 1 - (amplitude - 1) * cosine - sqrt * alpha

  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 }
}

/**
 * Run a set of equaliser bands over every channel.
 *
 * The lowest band is a low shelf, the highest is a high shelf and the ones
 * between are peaking filters.
 */
export function applyEqualizer(
  channels: Float32Array[],
  sampleRate: number,
  bands: EqBand[],
): Float32Array[] {
  const usable = bands.filter((band) => band.frequency < sampleRate / 2)
  if (usable.length === 0) return channels

  const filters = usable
    .slice()
    .sort((a, b) => a.frequency - b.frequency)
    .map((band, index, all) => {
      if (index === 0) return lowShelfFilter(band.frequency, band.gain, sampleRate)
      if (index === all.length - 1) {
        return highShelfFilter(band.frequency, band.gain, sampleRate)
      }
      return peakingFilter(band.frequency, band.gain, 1.4, sampleRate)
    })

  return channels.map((channel) => {
    let current = channel
    for (const filter of filters) {
      current = applyBiquad(current, filter)
    }
    return current
  })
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

/**
 * Scale every channel so the loudest sample sits at `target`.
 *
 * Samples that would go past ±1 are clipped.
 */
export function limitPeak(channels: Float32Array[], target: number): Float32Array[] {
  const peak = peakOf(channels)
  if (peak <= 0) return channels
  const gain = target / peak
  if (gain >= 1) return channels
  return channels.map((channel) => {
    const copy = new Float32Array(channel.length)
    for (let i = 0; i < channel.length; i += 1) {
      copy[i] = Math.max(-1, Math.min(1, channel[i] * gain))
    }
    return copy
  })
}

/** The mid (average) and side (difference) signals of a stereo pair. */
export function midSide(channels: Float32Array[]): { mid: Float32Array; side: Float32Array } {
  const left = channels[0] ?? new Float32Array(0)
  const right = channels[1] ?? channels[0] ?? new Float32Array(0)
  const length = left.length
  const mid = new Float32Array(length)
  const side = new Float32Array(length)
  for (let i = 0; i < length; i += 1) {
    mid[i] = (left[i] + right[i]) / 2
    side[i] = (left[i] - right[i]) / 2
  }
  return { mid, side }
}

/** The number of taps on each side of the interpolation kernel. */
const SINC_TAPS = 12

/** The Blackman window, used to stop the sinc kernel ringing. */
function blackman(position: number): number {
  return (
    0.42 +
    0.5 * Math.cos(Math.PI * position) +
    0.08 * Math.cos(2 * Math.PI * position)
  )
}

/**
 * Resample channels with a windowed sinc kernel.
 *
 * A `factor` of 2 plays the audio twice as fast with the pitch an octave
 * higher. Unlike plain linear interpolation this filters the signal first, so
 * speeding the audio up does not fold the high frequencies back down into the
 * audible range.
 */
export function resampleSinc(channels: Float32Array[], factor: number): Float32Array[] {
  const sourceLength = channels[0]?.length ?? 0
  if (sourceLength === 0 || !Number.isFinite(factor) || factor <= 0) return channels
  if (Math.abs(factor - 1) < 0.0001) return channels

  const targetLength = Math.max(1, Math.round(sourceLength / factor))
  // When the audio is being sped up the output has fewer samples, so the
  // kernel has to cut the top off before it folds back into the range.
  const cutoff = factor > 1 ? 1 / factor : 1

  return channels.map((channel) => {
    const output = new Float32Array(targetLength)
    for (let i = 0; i < targetLength; i += 1) {
      const centre = i * factor
      const base = Math.floor(centre)
      const fraction = centre - base

      let sum = 0
      let weight = 0
      for (let tap = -SINC_TAPS + 1; tap <= SINC_TAPS; tap += 1) {
        const index = base + tap
        const distance = tap - fraction
        const x = distance * cutoff
        const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)
        const window = blackman((distance + SINC_TAPS) / (2 * SINC_TAPS))
        const kernel = sinc * window
        sum += (channel[index] ?? 0) * kernel
        weight += kernel
      }
      output[i] = weight !== 0 ? sum / weight : 0
    }
    return output
  })
}
