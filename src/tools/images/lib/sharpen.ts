/**
 * Convolution helpers used by the Image Sharpen tool.
 *
 * The sharpen filter is an unsharp mask: a blurred copy of the picture is
 * subtracted from the original and added back with a strength factor. Both
 * passes are pure maths on an RGBA buffer, so they can be tested without a
 * browser.
 */

/**
 * Separable box blur over an RGBA buffer.
 *
 * Alpha is copied untouched so the edges of the picture do not grow a halo.
 */
export function boxBlur(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length)
  if (radius < 1) return data.slice()

  const horizontal = new Float32Array(width * height * 3)
  const window = radius * 2 + 1

  // Horizontal pass.
  for (let y = 0; y < height; y += 1) {
    const row = y * width
    for (let c = 0; c < 3; c += 1) {
      let sum = 0
      for (let k = -radius; k <= radius; k += 1) {
        const x = Math.min(width - 1, Math.max(0, k))
        sum += data[(row + x) * 4 + c]
      }
      for (let x = 0; x < width; x += 1) {
        horizontal[(row + x) * 3 + c] = sum / window
        const leave = Math.min(width - 1, Math.max(0, x - radius))
        const enter = Math.min(width - 1, Math.max(0, x + radius + 1))
        sum += data[(row + enter) * 4 + c] - data[(row + leave) * 4 + c]
      }
    }
  }

  // Vertical pass.
  for (let x = 0; x < width; x += 1) {
    for (let c = 0; c < 3; c += 1) {
      let sum = 0
      for (let k = -radius; k <= radius; k += 1) {
        const y = Math.min(height - 1, Math.max(0, k))
        sum += horizontal[(y * width + x) * 3 + c]
      }
      for (let y = 0; y < height; y += 1) {
        const index = (y * width + x) * 4
        out[index + c] = sum / window
        const leave = Math.min(height - 1, Math.max(0, y - radius))
        const enter = Math.min(height - 1, Math.max(0, y + radius + 1))
        sum +=
          horizontal[(enter * width + x) * 3 + c] - horizontal[(leave * width + x) * 3 + c]
        out[index + 3] = data[index + 3]
      }
    }
  }

  return out
}

/** Unsharp-mask sharpening: original + amount × (original − blurred). */
export function sharpen(source: ImageData, amount: number, radius: number): ImageData {
  const { width, height, data } = source
  const blurred = boxBlur(data, width, height, radius)
  const output = new Uint8ClampedArray(data.length)
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c += 1) {
      const original = data[i + c]
      const value = original + amount * (original - blurred[i + c])
      output[i + c] = value < 0 ? 0 : value > 255 ? 255 : value
    }
    output[i + 3] = data[i + 3]
  }
  return new ImageData(output, width, height)
}
