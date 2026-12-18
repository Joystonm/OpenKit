import { describe, expect, it } from 'vitest'
import { DEFAULT_BRANDED_QR, brandedQrLayout } from './branded-qr'

describe('the branded QR layout', () => {
  it('leaves room for the frame and the quiet zone', () => {
    const layout = brandedQrLayout(DEFAULT_BRANDED_QR)
    // The code itself, plus the frame and the quiet space on both sides.
    expect(layout.width).toBeGreaterThan(DEFAULT_BRANDED_QR.qrSize)
    expect(layout.qrX).toBeGreaterThan(0)
    expect(layout.qrY).toBe(layout.qrX)
  })

  it('starts the code inside the frame', () => {
    const layout = brandedQrLayout({ ...DEFAULT_BRANDED_QR, frameWidth: 20 })
    expect(layout.qrX).toBeGreaterThanOrEqual(20)
  })

  it('adds a caption band when there is a caption', () => {
    const withLabel = brandedQrLayout({ ...DEFAULT_BRANDED_QR, label: 'Scan me' })
    const withoutLabel = brandedQrLayout({ ...DEFAULT_BRANDED_QR, label: '' })
    expect(withLabel.height).toBeGreaterThan(withoutLabel.height)
    expect(withLabel.labelHeight).toBeGreaterThan(0)
    expect(withoutLabel.labelHeight).toBe(0)
  })

  it('puts the caption below the code', () => {
    const layout = brandedQrLayout(DEFAULT_BRANDED_QR)
    expect(layout.labelY).toBeGreaterThan(layout.qrY)
    // The band ends at the inside edge of the bottom frame.
    expect(layout.labelY + layout.labelHeight).toBe(
      layout.height - DEFAULT_BRANDED_QR.frameWidth,
    )
  })

  it('grows with the size of the code', () => {
    const small = brandedQrLayout({ ...DEFAULT_BRANDED_QR, qrSize: 200 })
    const large = brandedQrLayout({ ...DEFAULT_BRANDED_QR, qrSize: 600 })
    expect(large.width).toBeGreaterThan(small.width)
    expect(large.height).toBeGreaterThan(small.height)
  })

  it('never uses a negative frame width', () => {
    const layout = brandedQrLayout({ ...DEFAULT_BRANDED_QR, frameWidth: -50 })
    expect(layout.width).toBeGreaterThan(0)
    expect(layout.qrX).toBeGreaterThanOrEqual(0)
  })

  it('keeps the code the same size in the finished picture', () => {
    const layout = brandedQrLayout(DEFAULT_BRANDED_QR)
    const right = layout.qrX + DEFAULT_BRANDED_QR.qrSize
    expect(layout.width - right).toBe(layout.qrX)
  })
})
