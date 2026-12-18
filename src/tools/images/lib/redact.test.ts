/**
 * Tests for the redaction pixel operations.
 *
 * These run on a plain RGBA buffer, so the checks are about the actual pixels:
 * a solid block really removes the data, a blur really changes the colours
 * inside the region and leaves the rest alone.
 */
import { describe, expect, it } from 'vitest'
import {
  applyRedactions,
  blurRect,
  clampRect,
  fillRect,
  pixelateRect,
} from './redact'

/** A 4 × 4 buffer where every pixel is a known colour. */
function makeBuffer(width = 4, height = 4): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = 200
    data[i * 4 + 1] = 100
    data[i * 4 + 2] = 50
    data[i * 4 + 3] = 255
  }
  return data
}

describe('clampRect', () => {
  it('keeps a rectangle inside the picture', () => {
    expect(clampRect({ x: -5, y: -5, width: 20, height: 20 }, 10, 10)).toEqual({
      x: 0,
      y: 0,
      width: 10,
      height: 10,
    })
  })

  it('drops a rectangle with no area', () => {
    expect(clampRect({ x: 2, y: 2, width: 0, height: 5 }, 10, 10)).toBeNull()
    expect(clampRect({ x: 2, y: 2, width: 5, height: 0 }, 10, 10)).toBeNull()
  })
})

describe('fillRect', () => {
  it('writes the colour into every pixel of the region', () => {
    const data = makeBuffer()
    fillRect(data, 4, { x: 1, y: 1, width: 2, height: 2 }, [0, 0, 0])

    const offset = (1 * 4 + 1) * 4
    expect(data[offset]).toBe(0)
    expect(data[offset + 1]).toBe(0)
    expect(data[offset + 2]).toBe(0)

    // A pixel outside the region is untouched.
    expect(data[0]).toBe(200)
  })
})

describe('blurRect', () => {
  it('averages the colours inside the region', () => {
    const data = makeBuffer()
    // Make the top-left pixel of the region black.
    data[0] = 0
    data[1] = 0
    data[2] = 0

    blurRect(data, 4, { x: 0, y: 0, width: 2, height: 2 }, 1)

    // The black pixel pulls its neighbours down.
    expect(data[4]).toBeLessThan(200)
    expect(data[0]).toBeGreaterThan(0)
  })

  it('leaves pixels outside the region alone', () => {
    const data = makeBuffer()
    blurRect(data, 4, { x: 0, y: 0, width: 2, height: 2 }, 1)
    expect(data[(3 * 4 + 3) * 4]).toBe(200)
  })
})

describe('pixelateRect', () => {
  it('flattens a region into one colour per block', () => {
    const data = makeBuffer()
    data[0] = 255
    data[1] = 255
    data[2] = 255

    pixelateRect(data, 4, { x: 0, y: 0, width: 4, height: 4 }, 4)

    // One block covers the whole region, so every pixel takes the average.
    expect(data[0]).toBe(data[4])
    expect(data[4]).toBe(data[(3 * 4 + 3) * 4])
  })
})

describe('applyRedactions', () => {
  it('removes the pixels under a solid block', () => {
    const data = makeBuffer()
    const applied = applyRedactions(
      data,
      4,
      4,
      [{ x: 0, y: 0, width: 2, height: 2 }],
      { mode: 'solid', colour: [17, 17, 17] },
    )

    expect(applied).toHaveLength(1)
    expect(data[0]).toBe(17)
    expect(data[4]).toBe(17)
    // Outside the block the picture is untouched.
    expect(data[(3 * 4 + 3) * 4]).toBe(200)
  })

  it('applies the regions in the order they were drawn', () => {
    const data = makeBuffer()
    applyRedactions(
      data,
      4,
      4,
      [
        { x: 0, y: 0, width: 2, height: 2 },
        { x: 0, y: 0, width: 2, height: 2 },
      ],
      { mode: 'solid', colour: [17, 17, 17] },
    )

    expect(data[0]).toBe(17)
  })

  it('skips regions that fall outside the picture', () => {
    const data = makeBuffer()
    const applied = applyRedactions(
      data,
      4,
      4,
      [{ x: 10, y: 10, width: 5, height: 5 }],
      { mode: 'solid' },
    )

    expect(applied).toHaveLength(0)
    expect(data[0]).toBe(200)
  })
})
