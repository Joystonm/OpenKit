import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { videoTools } from './index'
import { buildFilterString, DEFAULT_ADJUSTMENTS, FILTER_PRESETS } from './lib/filters'
import { encodeWav, peakLevel, rmsLevel } from './lib/wav'

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Read a blob into bytes, working around the jsdom Blob that has no arrayBuffer. */
async function blobToBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') return new Uint8Array(await blob.arrayBuffer())
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.onerror = () => reject(new Error('could not read blob'))
    reader.readAsArrayBuffer(blob)
  })
}

/* ------------------------------------------------------------------ */
/* Filters                                                             */
/* ------------------------------------------------------------------ */

describe('video filters', () => {
  it('leaves a picture alone when nothing is adjusted', () => {
    const filter = buildFilterString(DEFAULT_ADJUSTMENTS)
    expect(filter).toContain('brightness(1)')
    expect(filter).toContain('contrast(1)')
    expect(filter).toContain('saturate(1)')
    expect(filter).not.toContain('grayscale')
    expect(filter).not.toContain('sepia')
    expect(filter).not.toContain('blur')
  })

  it('only adds the colour changes that are switched on', () => {
    const filter = buildFilterString({ ...DEFAULT_ADJUSTMENTS, grayscale: 1, sepia: 0.5 })
    expect(filter).toContain('grayscale(1)')
    expect(filter).toContain('sepia(0.5)')
    expect(filter).not.toContain('invert')
  })

  it('puts the blur last so it acts on the finished picture', () => {
    const filter = buildFilterString({ ...DEFAULT_ADJUSTMENTS, blur: 2.5, grayscale: 1 })
    expect(filter.endsWith('blur(2.5px)')).toBe(true)
  })

  it('gives every preset a name and a full set of adjustments', () => {
    expect(FILTER_PRESETS.length).toBeGreaterThan(3)
    for (const preset of FILTER_PRESETS) {
      expect(preset.name.length).toBeGreaterThan(0)
      expect(typeof preset.adjustments.brightness).toBe('number')
      expect(typeof preset.adjustments.blur).toBe('number')
    }
  })

  it('gives every preset a unique id', () => {
    const ids = new Set(FILTER_PRESETS.map((preset) => preset.id))
    expect(ids.size).toBe(FILTER_PRESETS.length)
  })
})

/* ------------------------------------------------------------------ */
/* The WAVE writer                                                     */
/* ------------------------------------------------------------------ */

describe('wave writer', () => {
  it('writes a RIFF header with the right sizes', async () => {
    const channel = new Float32Array([0, 0.5, -0.5, 1])
    const blob = encodeWav([channel], 8000)
    const bytes = await blobToBytes(blob)

    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('RIFF')
    expect(String.fromCharCode(...bytes.slice(8, 12))).toBe('WAVE')
    expect(String.fromCharCode(...bytes.slice(36, 40))).toBe('data')

    const view = new DataView(bytes.buffer)
    // 44 byte header plus four 16-bit samples.
    expect(view.getUint32(40, true)).toBe(8)
    expect(view.getUint32(4, true)).toBe(44)
    expect(view.getUint16(22, true)).toBe(1)
    expect(view.getUint32(24, true)).toBe(8000)
  })

  it('writes the samples as 16-bit numbers', async () => {
    const channel = new Float32Array([0, 0.5, -0.5])
    const blob = encodeWav([channel], 8000)
    const bytes = await blobToBytes(blob)
    const view = new DataView(bytes.buffer)

    expect(view.getInt16(44, true)).toBe(0)
    expect(view.getInt16(46, true)).toBe(Math.round(0.5 * 0x7fff))
    expect(view.getInt16(48, true)).toBe(Math.round(-0.5 * 0x8000))
  })

  it('keeps a sample that is out of range inside the range', async () => {
    const channel = new Float32Array([2, -2])
    const blob = encodeWav([channel], 8000)
    const bytes = await blobToBytes(blob)
    const view = new DataView(bytes.buffer)

    expect(view.getInt16(44, true)).toBe(0x7fff)
    expect(view.getInt16(46, true)).toBe(-0x8000)
  })

  it('measures the peak and the average of a signal', () => {
    const channel = new Float32Array([1, -1, 0.5, -0.5])
    expect(peakLevel([channel])).toBe(1)
    expect(rmsLevel([channel])).toBeCloseTo(Math.sqrt(0.625), 6)
    expect(rmsLevel([new Float32Array(4)])).toBe(0)
  })
})

/* ------------------------------------------------------------------ */
/* The registry                                                        */
/* ------------------------------------------------------------------ */

describe('video tool registry', () => {
  const expected = ['screen-recorder', 'video-to-audio', 'video-filters']

  it('registers every new tool', () => {
    for (const id of expected) {
      expect(videoTools.some((tool) => tool.id === id)).toBe(true)
    }
  })

  it('keeps every id and slug unique', () => {
    const ids = new Set(videoTools.map((tool) => tool.id))
    const slugs = new Set(videoTools.map((tool) => tool.slug))
    expect(ids.size).toBe(videoTools.length)
    expect(slugs.size).toBe(videoTools.length)
  })

  it('loads and renders each new tool', async () => {
    for (const id of expected) {
      const tool = videoTools.find((entry) => entry.id === id)!
      const module = await tool.load()
      const { container } = render(<module.default tool={tool} />)
      expect(container.textContent).not.toHaveLength(0)
    }
  })

  it('takes a file for the tools that work on one', async () => {
    for (const id of ['video-to-audio', 'video-filters']) {
      const tool = videoTools.find((entry) => entry.id === id)!
      const module = await tool.load()
      const { container } = render(<module.default tool={tool} />)
      expect(container.querySelector('input[type="file"]')).not.toBeNull()
    }
  })

  it('offers a button that starts the capture in the screen recorder', async () => {
    const tool = videoTools.find((entry) => entry.id === 'screen-recorder')!
    const module = await tool.load()
    render(<module.default tool={tool} />)
    expect(screen.getByRole('button', { name: /start recording/i })).toBeTruthy()
  })
})
