import { computeSpectrum, mixToMono } from '../shared'

/**
 * Tempo and beat detection.
 *
 * The signal is turned into an onset strength envelope with a spectral flux
 * measure. A beat tracker then walks that envelope looking for the sequence of
 * beats that best fits a given tempo, and the tempo whose beat sequence lines
 * up with the onsets most often is the answer.
 *
 * The tracker is a dynamic program of the kind Ellis describes in "Beat
 * Tracking by Dynamic Programming": for every possible beat position it keeps
 * the best score it can reach from any earlier beat, and charges a penalty for
 * a step that is not the length it expected. That matters because a tempo
 * rarely lands on a whole number of frames, and a method that only compares
 * whole frames reports half the tempo about half the time.
 */

/** What the detector found. */
export interface BeatResult {
  /** The tempo in beats per minute. */
  bpm: number
  /** How cleanly the beats line up with the onsets, from 0 to 1. */
  confidence: number
  /** The times of the detected beats, in seconds. */
  beats: number[]
  /** The tempo rounded to the nearest whole number. */
  rounded: number
}

/** The frame size used for the spectrum, in samples. */
const FRAME_SIZE = 1024

/** The hop between frames, in samples. */
const HOP_SIZE = 256

/** The lowest tempo the detector looks for. */
const MIN_BPM = 60

/** The highest tempo the detector looks for. */
const MAX_BPM = 200

/** How much of a long file is analysed, in seconds. */
const ANALYSIS_SECONDS = 90

/**
 * How hard the tracker is pulled towards a perfectly even beat.
 *
 * The penalty for a step of the wrong length grows with the square of the
 * distance from the expected one, measured in octaves.
 */
const TIGHTNESS = 100

/**
 * How much the answer is pulled towards 120 BPM.
 *
 * A pulse that repeats every half second fits 120 BPM and 60 BPM equally well,
 * and so does one that repeats every quarter second. Most people tap along at
 * the faster of the two, so a tempo near 120 is preferred over one exactly
 * twice or half as fast. It is a tie-breaker, not a rule.
 */
const PRIOR_STRENGTH = 0.35

/** How many tempi the first, coarse pass tries. */
const COARSE_STEPS = 15

/** How many tempi the second, fine pass tries. */
const FINE_STEPS = 15

/**
 * The onset strength envelope.
 *
 * Every frame is compared with the one before it and only the rising parts of
 * the spectrum are counted, so the envelope spikes where a note starts.
 */
export function onsetEnvelope(mono: Float32Array): Float32Array {
  const frameCount = Math.max(0, Math.floor((mono.length - FRAME_SIZE) / HOP_SIZE) + 1)
  const envelope = new Float32Array(frameCount)
  if (frameCount === 0) return envelope

  let previous = computeSpectrum(mono, 0, FRAME_SIZE)
  for (let frame = 1; frame < frameCount; frame += 1) {
    const current = computeSpectrum(mono, frame * HOP_SIZE, FRAME_SIZE)
    let flux = 0
    for (let bin = 0; bin < current.length; bin += 1) {
      const difference = current[bin] - previous[bin]
      if (difference > 0) flux += difference
    }
    envelope[frame] = flux
    previous = current
  }

  return envelope
}

/**
 * Turn the raw flux into an onset strength between 0 and 1.
 *
 * The mean is taken out and anything that fell below it is dropped, because a
 * beat that lands on nothing is worth nothing to the tracker.
 */
function onsetStrength(envelope: Float32Array): Float32Array {
  const strength = new Float32Array(envelope.length)
  let mean = 0
  for (let i = 0; i < envelope.length; i += 1) mean += envelope[i]
  mean /= Math.max(1, envelope.length)

  let peak = 0
  for (let i = 0; i < envelope.length; i += 1) {
    const value = envelope[i] - mean
    strength[i] = value > 0 ? value : 0
    if (strength[i] > peak) peak = strength[i]
  }
  if (peak > 0) {
    for (let i = 0; i < strength.length; i += 1) strength[i] /= peak
  }
  return strength
}

/** The result of tracking the beats of one tempo. */
interface Track {
  /** How well the beat sequence fits the onsets. */
  score: number
  /** The frames the beats land on, in order. */
  frames: number[]
}

/**
 * Find the best sequence of beats for one tempo.
 *
 * Every frame keeps the best score it can reach from an earlier beat, and the
 * transition from one beat to the next is charged for the difference between
 * the step taken and the step expected.
 */
function trackBeats(strength: Float32Array, period: number): Track {
  const length = strength.length
  const score = new Float64Array(length)
  const backlink = new Int32Array(length).fill(-1)

  const search = Math.max(2, Math.round(period * 2))
  const minStep = Math.max(1, Math.round(period / 2))
  const firstBeat = Math.max(1, Math.round(period))

  // The penalty for a step of a given length, worked out once so the loop
  // below does not have to take a logarithm every time.
  const penalty = new Float64Array(search + 1)
  for (let step = 1; step <= search; step += 1) {
    const logRatio = Math.log(step / period)
    penalty[step] = -TIGHTNESS * logRatio * logRatio
  }

  for (let t = 0; t < length; t += 1) {
    if (t < firstBeat) {
      score[t] = strength[t]
      continue
    }

    let best = -Infinity
    let bestIndex = -1
    const from = Math.max(0, t - search)
    const to = t - minStep
    for (let u = from; u <= to; u += 1) {
      const candidate = score[u] + penalty[t - u]
      if (candidate > best) {
        best = candidate
        bestIndex = u
      }
    }

    if (bestIndex < 0) {
      score[t] = strength[t]
      continue
    }
    score[t] = strength[t] + best
    backlink[t] = bestIndex
  }

  // The chain that ends closest to the end of the file is the one to use.
  let end = -1
  let bestScore = -Infinity
  for (let t = Math.max(0, length - search); t < length; t += 1) {
    if (backlink[t] >= 0 && score[t] > bestScore) {
      bestScore = score[t]
      end = t
    }
  }
  if (end < 0) return { score: 0, frames: [] }

  const frames: number[] = []
  let t = end
  while (t >= 0) {
    frames.push(t)
    const previous = backlink[t]
    if (previous < 0) break
    t = previous
  }
  frames.reverse()

  return { score: score[end], frames }
}

/**
 * How much a tempo is preferred by the prior.
 *
 * The factor is one at 120 BPM and falls away as the tempo moves away from it,
 * in either direction.
 */
function priorFactor(bpm: number): number {
  const octaves = Math.log2(bpm / 120)
  return Math.max(0.05, 1 - PRIOR_STRENGTH * octaves * octaves)
}

/** One tempo that was tried. */
interface Candidate {
  bpm: number
  /** The score, after the prior has been applied. */
  score: number
  /** The frames the beats land on. */
  frames: number[]
}

/** Try one tempo and score it. */
function evaluate(strength: Float32Array, frameRate: number, bpm: number): Candidate {
  const period = (frameRate * 60) / bpm
  const track = trackBeats(strength, period)
  return { bpm, score: track.score * priorFactor(bpm), frames: track.frames }
}

/**
 * Find the tempo of a signal.
 *
 * Returns `null` when the signal is too short or has no clear pulse, rather
 * than making up a number.
 */
export function detectTempo(
  channels: Float32Array[],
  sampleRate: number,
): BeatResult | null {
  const mono = mixToMono(channels)
  const raw = onsetEnvelope(mono)
  if (raw.length < 16) return null

  const frameRate = sampleRate / HOP_SIZE
  const maxFrames = Math.min(raw.length, Math.ceil(ANALYSIS_SECONDS * frameRate))
  const strength = onsetStrength(raw.subarray(0, maxFrames))

  // A coarse pass over the whole range, then a fine pass around whatever the
  // coarse pass liked best.
  const coarseRatio = MAX_BPM / MIN_BPM
  let best: Candidate | null = null
  for (let step = 0; step < COARSE_STEPS; step += 1) {
    const bpm = MIN_BPM * Math.pow(coarseRatio, step / (COARSE_STEPS - 1))
    const candidate = evaluate(strength, frameRate, bpm)
    if (!best || candidate.score > best.score) best = candidate
  }
  if (!best) return null

  const spread = Math.pow(coarseRatio, 1 / (COARSE_STEPS - 1))
  let winner: Candidate | null = null
  for (let step = 0; step < FINE_STEPS; step += 1) {
    const factor = Math.pow(spread, step - (FINE_STEPS - 1) / 2)
    const bpm = Math.min(MAX_BPM, Math.max(MIN_BPM, best.bpm * factor))
    const candidate = evaluate(strength, frameRate, bpm)
    if (!winner || candidate.score > winner.score) winner = candidate
  }
  if (!winner || winner.frames.length === 0) return null

  // Round the tempo to the nearest whole number, and take the beat sequence
  // that matches it.
  const bpm = Math.round(winner.bpm * 10) / 10
  const beats = winner.frames.map((frame) => onsetTime(frame, sampleRate))

  // How cleanly the beats land on the onsets: the average strength of the
  // frames the beats are on, against the strength of a strong onset.
  let total = 0
  for (const frame of winner.frames) total += strength[frame]
  const average = winner.frames.length > 0 ? total / winner.frames.length : 0
  const reference = percentile(strength, 0.95)
  const confidence = reference > 0 ? Math.max(0, Math.min(1, average / reference)) : 0

  return { bpm, confidence, beats, rounded: Math.round(bpm) }
}

/** A value from a sorted list of numbers, given a fraction. */
function percentile(values: Float32Array, fraction: number): number {
  if (values.length === 0) return 0
  const sorted = Float32Array.from(values).sort()
  const index = Math.min(sorted.length - 1, Math.max(0, Math.round(fraction * (sorted.length - 1))))
  return sorted[index]
}

/**
 * The time of the onset that made a frame loud.
 *
 * A frame is a window of samples that slides forward by one hop at a time, so
 * the samples that are new in a frame — and therefore the onset that made it
 * loud — lie in a strip at the end of that window. The middle of the strip is
 * the best guess at where the onset really was.
 */
function onsetTime(frame: number, sampleRate: number): number {
  const start = frame * HOP_SIZE + FRAME_SIZE - HOP_SIZE
  const end = frame * HOP_SIZE + FRAME_SIZE
  return ((start + end) / 2) / sampleRate
}

/**
 * Format a beat time as `m:ss.mmm`.
 */
export function formatBeatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = (seconds - minutes * 60).toFixed(3).padStart(4, '0')
  return `${minutes}:${rest}`
}
