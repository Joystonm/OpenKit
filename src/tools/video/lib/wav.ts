/**
 * A minimal 16-bit PCM WAVE writer.
 *
 * The browser can decode audio but it cannot encode it, so every audio file
 * these tools produce is a lossless WAVE file. The header is written by hand
 * because it is only 44 bytes and doing it this way keeps the video tools
 * self-contained.
 */

/**
 * Encode a set of channels as a 16-bit PCM WAVE file.
 */
export function encodeWav(channels: Float32Array[], sampleRate: number): Blob {
  const count = Math.max(1, channels.length)
  const frames = channels[0]?.length ?? 0
  const bytesPerSample = 2
  const blockAlign = count * bytesPerSample
  const dataLength = frames * blockAlign
  const buffer = new ArrayBuffer(44 + dataLength)
  const view = new DataView(buffer)

  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i))
  }

  writeText(0, 'RIFF')
  view.setUint32(4, 36 + dataLength, true)
  writeText(8, 'WAVE')
  writeText(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, count, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeText(36, 'data')
  view.setUint32(40, dataLength, true)

  let offset = 44
  for (let frame = 0; frame < frames; frame += 1) {
    for (let channel = 0; channel < count; channel += 1) {
      const sample = channels[channel]?.[frame] ?? 0
      const clamped = sample > 1 ? 1 : sample < -1 ? -1 : sample
      view.setInt16(
        offset,
        Math.round(clamped * (clamped < 0 ? 0x8000 : 0x7fff)),
        true,
      )
      offset += 2
    }
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

/** The highest sample value in a set of channels, from 0 to 1. */
export function peakLevel(channels: Float32Array[]): number {
  let peak = 0
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      const value = Math.abs(channel[i])
      if (value > peak) peak = value
    }
  }
  return peak
}

/** The root-mean-square level of a set of channels, from 0 to 1. */
export function rmsLevel(channels: Float32Array[]): number {
  let sum = 0
  let count = 0
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      sum += channel[i] * channel[i]
      count += 1
    }
  }
  return count > 0 ? Math.sqrt(sum / count) : 0
}
