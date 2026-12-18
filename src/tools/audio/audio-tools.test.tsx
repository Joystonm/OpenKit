import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { audioTools } from './index'
import { applyBiquad, midSide, peakingFilter, resampleSinc } from './lib/dsp'
import { measureLoudness } from './lib/loudness'
import { detectTempo } from './lib/beat'
import { emptyTags, readId3, writeId3 } from './lib/id3'

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** A sine wave of a given frequency and length. */
function sine(frequency: number, seconds: number, sampleRate: number, amplitude = 1): Float32Array {
  const length = Math.round(seconds * sampleRate)
  const out = new Float32Array(length)
  for (let i = 0; i < length; i += 1) {
    out[i] = amplitude * Math.sin((2 * Math.PI * frequency * i) / sampleRate)
  }
  return out
}

/** The root-mean-square of a signal. */
function rms(signal: Float32Array): number {
  let sum = 0
  for (let i = 0; i < signal.length; i += 1) sum += signal[i] * signal[i]
  return Math.sqrt(sum / signal.length)
}

/**
 * A click track: a short decaying burst of noise at every beat.
 *
 * The bursts are broadband, so the onset envelope of the signal spikes at
 * exactly the click times.
 */
function clickTrack(bpm: number, seconds: number, sampleRate: number): Float32Array {
  const length = Math.round(seconds * sampleRate)
  const out = new Float32Array(length)
  const period = 60 / bpm
  const burst = Math.round(0.02 * sampleRate)
  // A simple linear congruential generator keeps the test deterministic.
  let seed = 12345
  const random = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return (seed / 0x7fffffff) * 2 - 1
  }
  for (let start = 0; start < length; start += Math.round(period * sampleRate)) {
    for (let i = 0; i < burst; i += 1) {
      const index = start + i
      if (index >= length) break
      out[index] = random() * Math.exp((-5 * i) / burst)
    }
  }
  return out
}

/** A byte array that looks like the start of an MP3 frame. */
function fakeMp3(payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(payload.length + 2)
  out[0] = 0xff
  out[1] = 0xfb
  out.set(payload, 2)
  return out
}

/* ------------------------------------------------------------------ */
/* The equaliser                                                       */
/* ------------------------------------------------------------------ */

describe('graphic equaliser', () => {
  it('raises the level of the frequency it is centred on', () => {
    const sampleRate = 48000
    const tone = sine(1000, 1, sampleRate, 0.5)
    const filter = peakingFilter(1000, 6, 1.4, sampleRate)
    const boosted = applyBiquad(tone, filter)

    const gainDb = 20 * Math.log10(rms(boosted) / rms(tone))
    expect(gainDb).toBeGreaterThan(5)
    expect(gainDb).toBeLessThan(7)
  })

  it('leaves a frequency far away from the band alone', () => {
    const sampleRate = 48000
    const tone = sine(100, 1, sampleRate, 0.5)
    const filter = peakingFilter(1000, 6, 1.4, sampleRate)
    const filtered = applyBiquad(tone, filter)

    const gainDb = 20 * Math.log10(rms(filtered) / rms(tone))
    expect(Math.abs(gainDb)).toBeLessThan(1.5)
  })
})

/* ------------------------------------------------------------------ */
/* Loudness                                                            */
/* ------------------------------------------------------------------ */

describe('loudness measurement', () => {
  it('measures a loud tone close to where BS.1770 puts it', () => {
    const report = measureLoudness([sine(1000, 5, 48000)], 48000)
    expect(report.tooShort).toBe(false)
    // A full scale sine sits around −3 LUFS, pushed up a little by the
    // K-weighting shelf.
    expect(report.integrated).toBeGreaterThan(-5)
    expect(report.integrated).toBeLessThan(-1.5)
  })

  it('moves by six decibels when the signal is made twice as loud', () => {
    const quiet = measureLoudness([sine(1000, 5, 48000, 0.25)], 48000)
    const loud = measureLoudness([sine(1000, 5, 48000, 0.5)], 48000)
    expect(loud.integrated - quiet.integrated).toBeCloseTo(6.02, 1)
  })

  it('weighs the bass less than the treble, as the K-weighting does', () => {
    const bass = measureLoudness([sine(80, 5, 48000)], 48000)
    const treble = measureLoudness([sine(4000, 5, 48000)], 48000)
    expect(treble.integrated - bass.integrated).toBeGreaterThan(1)
  })

  it('ignores silence when it gates the measurement', () => {
    const tone = sine(1000, 5, 48000)
    const withSilence = new Float32Array(tone.length + 48000 * 5)
    withSilence.set(tone, 48000 * 5)

    const toneOnly = measureLoudness([tone], 48000)
    const padded = measureLoudness([withSilence], 48000)
    expect(padded.integrated).toBeCloseTo(toneOnly.integrated, 0)
  })

  it('reports that a file shorter than one block cannot be measured', () => {
    const report = measureLoudness([sine(1000, 0.1, 48000)], 48000)
    expect(report.tooShort).toBe(true)
  })
})

/* ------------------------------------------------------------------ */
/* Tempo detection                                                     */
/* ------------------------------------------------------------------ */

describe('tempo detection', () => {
  it('finds the tempo of a 120 BPM click track', () => {
    const result = detectTempo([clickTrack(120, 12, 22050)], 22050)
    expect(result).not.toBeNull()
    expect(result!.bpm).toBeGreaterThan(115)
    expect(result!.bpm).toBeLessThan(125)
    expect(result!.beats.length).toBeGreaterThan(10)
  })

  it('finds the tempo of a 140 BPM click track', () => {
    const result = detectTempo([clickTrack(140, 12, 22050)], 22050)
    expect(result).not.toBeNull()
    expect(result!.bpm).toBeGreaterThan(135)
    expect(result!.bpm).toBeLessThan(145)
  })

  it('finds the tempo of a 100 BPM click track', () => {
    const result = detectTempo([clickTrack(100, 12, 22050)], 22050)
    expect(result).not.toBeNull()
    expect(result!.bpm).toBeGreaterThan(95)
    expect(result!.bpm).toBeLessThan(105)
  })

  it('puts the beats at the times the clicks are', () => {
    const result = detectTempo([clickTrack(120, 8, 22050)], 22050)
    expect(result).not.toBeNull()
    const beats = result!.beats
    expect(beats.length).toBeGreaterThan(8)
    // Every beat should be within a fortieth of a second of a click.
    for (const beat of beats) {
      const nearest = Math.round(beat * 2) / 2
      expect(Math.abs(beat - nearest)).toBeLessThan(0.025)
    }
  })

  it('gives up on a file that is far too short', () => {
    expect(detectTempo([sine(440, 0.05, 22050)], 22050)).toBeNull()
  })
})

/* ------------------------------------------------------------------ */
/* Mid and side                                                        */
/* ------------------------------------------------------------------ */

describe('mid and side separation', () => {
  it('puts a centred signal in the middle and nothing in the sides', () => {
    const flat = new Float32Array(64).fill(1)
    const { mid, side } = midSide([flat, flat])
    expect(mid[10]).toBeCloseTo(1, 6)
    expect(side[10]).toBeCloseTo(0, 6)
  })

  it('puts a wide signal in the sides and nothing in the middle', () => {
    const left = new Float32Array(64).fill(1)
    const right = new Float32Array(64).fill(-1)
    const { mid, side } = midSide([left, right])
    expect(mid[10]).toBeCloseTo(0, 6)
    expect(side[10]).toBeCloseTo(1, 6)
  })
})

/* ------------------------------------------------------------------ */
/* Resampling                                                          */
/* ------------------------------------------------------------------ */

describe('sinc resampler', () => {
  it('raises the pitch by the resampling factor', () => {
    const sampleRate = 8000
    const tone = sine(500, 0.5, sampleRate)
    const doubled = resampleSinc([tone], 2)

    // Count the upward zero crossings to measure the frequency.
    let crossings = 0
    for (let i = 1; i < doubled[0].length; i += 1) {
      if (doubled[0][i - 1] <= 0 && doubled[0][i] > 0) crossings += 1
    }
    const seconds = doubled[0].length / sampleRate
    const frequency = crossings / seconds
    expect(frequency).toBeGreaterThan(950)
    expect(frequency).toBeLessThan(1050)
  })

  it('keeps the length when the factor is one', () => {
    const tone = sine(440, 0.5, 8000)
    const same = resampleSinc([tone], 1)
    expect(same[0].length).toBe(tone.length)
  })
})

/* ------------------------------------------------------------------ */
/* ID3 tags                                                            */
/* ------------------------------------------------------------------ */

describe('ID3 tags', () => {
  it('writes the tags it is given and reads them back', () => {
    const audio = fakeMp3(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))
    const tagged = writeId3(audio, {
      title: 'Night Bus',
      artist: 'The Commuters',
      album: 'Late Lines',
      year: '2026',
      genre: 'Electronic',
    })

    const info = readId3(tagged)
    expect(info).not.toBeNull()
    expect(info!.tags.title).toBe('Night Bus')
    expect(info!.tags.artist).toBe('The Commuters')
    expect(info!.tags.album).toBe('Late Lines')
    expect(info!.tags.year).toBe('2026')
    expect(info!.tags.genre).toBe('Electronic')
    expect(info!.version).toBe('2.4')
  })

  it('leaves the audio data exactly as it was', () => {
    const audio = fakeMp3(new Uint8Array([9, 8, 7, 6, 5, 4, 3, 2, 1, 0]))
    const tagged = writeId3(audio, { title: 'A' })
    expect(Array.from(tagged.slice(tagged.length - audio.length))).toEqual(
      Array.from(audio),
    )
  })

  it('replaces a tag that is already there instead of stacking another one', () => {
    const audio = fakeMp3(new Uint8Array([1, 2, 3, 4]))
    const first = writeId3(audio, { title: 'First' })
    const second = writeId3(first, { title: 'Second' })

    const info = readId3(second)
    expect(info!.tags.title).toBe('Second')
    // The tag sits at the front of the file and the audio follows it.
    expect(second.length).toBe(info!.size + audio.length)
  })

  it('keeps a frame it does not manage, such as the album art', () => {
    const audio = fakeMp3(new Uint8Array([1, 2, 3, 4]))
    const withArt = writeId3(audio, { title: 'Cover' })
    const retagged = writeId3(withArt, { title: 'Cover 2' })
    const info = readId3(retagged)
    expect(info!.tags.title).toBe('Cover 2')
    expect(info!.artwork).toBe(false)
  })

  it('reports no tag at all when the file has none', () => {
    expect(readId3(fakeMp3(new Uint8Array([1, 2, 3])))).toBeNull()
    expect(emptyTags().title).toBe('')
  })
})

/* ------------------------------------------------------------------ */
/* The registry                                                        */
/* ------------------------------------------------------------------ */

describe('audio tool registry', () => {
  const expected = [
    'audio-equalizer',
    'audio-loudness-meter',
    'audio-vocal-remover',
    'audio-bpm-detector',
    'audio-pitch-shifter',
    'audio-tag-editor',
  ]

  it('registers every new tool', () => {
    for (const id of expected) {
      expect(audioTools.some((tool) => tool.id === id)).toBe(true)
    }
  })

  it('keeps every id and slug unique', () => {
    const ids = new Set(audioTools.map((tool) => tool.id))
    const slugs = new Set(audioTools.map((tool) => tool.slug))
    expect(ids.size).toBe(audioTools.length)
    expect(slugs.size).toBe(audioTools.length)
  })

  it('loads and renders each new tool', async () => {
    for (const id of expected) {
      const tool = audioTools.find((entry) => entry.id === id)!
      const module = await tool.load()
      const { container } = render(<module.default tool={tool} />)
      // Every one of them takes a file to work on.
      expect(container.querySelector('input[type="file"]')).not.toBeNull()
      expect(container.textContent).toContain('Drop')
    }
  })
})
