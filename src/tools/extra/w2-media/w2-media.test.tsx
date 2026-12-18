import { describe, expect, it } from 'vitest'
import {
  computeBitrate,
  computeFileSize,
  findSilence,
  formatBitrate,
  isSilentPeak,
  pcmBitrateKbps,
  totalSilence,
  vbrPeakKbps,
} from './lib'
import {
  parseId3v2,
  parseRiffChunks,
  parseRiffInfo,
  parseWavFormat,
  sniffAudioContainer,
} from './containers'
import {
  buildSrt,
  buildVtt,
  formatSrtTimestamp,
  formatVttTimestamp,
  parseTimestamp,
  parseTranscript,
  parseTimingLine,
  totalCueDuration,
  validateCues,
  wrapCueText,
} from './subtitles'
import { w2MediaTools } from './index'

/** Write four ASCII characters at an offset. */
function writeTag(bytes: Uint8Array, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) bytes[offset + i] = text.charCodeAt(i)
}

/** Build a RIFF/WAVE file from a list of chunks. */
function buildRiff(chunks: { id: string; payload: Uint8Array }[]): Uint8Array {
  const parts: number[] = []
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.id.length; i += 1) parts.push(chunk.id.charCodeAt(i))
    const size = chunk.payload.length
    parts.push(size & 0xff, (size >> 8) & 0xff, (size >> 16) & 0xff, (size >> 24) & 0xff)
    for (const byte of chunk.payload) parts.push(byte)
    // Chunks are word aligned, so an odd payload is followed by a pad byte.
    if (size % 2 === 1) parts.push(0)
  }
  const body = new Uint8Array(parts)
  const total = 12 + body.length
  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)
  writeTag(out, 0, 'RIFF')
  view.setUint32(4, total - 8, true)
  writeTag(out, 8, 'WAVE')
  out.set(body, 12)
  return out
}

/** Build the 16-byte payload of a `fmt ` chunk. */
function fmtPayload(
  channels: number,
  sampleRate: number,
  bitsPerSample: number,
): Uint8Array {
  const payload = new Uint8Array(16)
  const view = new DataView(payload.buffer)
  const blockAlign = (channels * bitsPerSample) / 8
  view.setUint16(0, 1, true)
  view.setUint16(2, channels, true)
  view.setUint32(4, sampleRate, true)
  view.setUint32(8, sampleRate * blockAlign, true)
  view.setUint16(12, blockAlign, true)
  view.setUint16(14, bitsPerSample, true)
  return payload
}

/** Build the payload of a RIFF `LIST`/`INFO` chunk. */
function infoPayload(entries: [string, string][]): Uint8Array {
  const parts: number[] = []
  for (const [id, value] of entries) {
    for (let i = 0; i < id.length; i += 1) parts.push(id.charCodeAt(i))
    const size = value.length
    parts.push(size & 0xff, (size >> 8) & 0xff, (size >> 16) & 0xff, (size >> 24) & 0xff)
    for (let i = 0; i < value.length; i += 1) parts.push(value.charCodeAt(i))
    if (size % 2 === 1) parts.push(0)
  }
  const payload = new Uint8Array(4 + parts.length)
  writeTag(payload, 0, 'INFO')
  payload.set(new Uint8Array(parts), 4)
  return payload
}

/** Build an ID3v2.3 tag with the given text frames. */
function buildId3v2(frames: [string, string][]): Uint8Array {
  const parts: number[] = []
  for (const [id, text] of frames) {
    for (let i = 0; i < id.length; i += 1) parts.push(id.charCodeAt(i))
    const payload = [0x00, ...Array.from(text).map((char) => char.charCodeAt(0))]
    const size = payload.length
    parts.push((size >>> 24) & 0xff, (size >>> 16) & 0xff, (size >>> 8) & 0xff, size & 0xff)
    parts.push(0, 0)
    parts.push(...payload)
  }
  const body = new Uint8Array(parts)
  const total = body.length
  const out = new Uint8Array(10 + total)
  writeTag(out, 0, 'ID3')
  out[3] = 3 // ID3v2.3
  out[4] = 0
  out[5] = 0
  // The tag size is stored as four 7-bit syncsafe bytes.
  out[6] = (total >>> 21) & 0x7f
  out[7] = (total >>> 14) & 0x7f
  out[8] = (total >>> 7) & 0x7f
  out[9] = total & 0x7f
  out.set(body, 10)
  return out
}

describe('bitrate maths', () => {
  it('turns a file size and a duration into a bitrate', () => {
    const result = computeBitrate(1_000_000, 10)
    expect(result.kbps).toBeCloseTo(800)
    expect(result.bps).toBeCloseTo(800_000)
    expect(result.label).toBe('800 kbps')
  })

  it('turns a bitrate and a duration back into a file size', () => {
    expect(computeFileSize(800, 10)).toBe(1_000_000)
    expect(computeFileSize(computeBitrate(1_000_000, 10).kbps, 10)).toBe(1_000_000)
  })

  it('refuses to divide by a zero or negative duration', () => {
    expect(computeBitrate(1_000_000, 0).kbps).toBe(0)
    expect(computeBitrate(0, 10).kbps).toBe(0)
    expect(computeBitrate(1_000_000, -5).label).toBe('—')
    expect(computeFileSize(800, 0)).toBe(0)
  })

  it('formats bitrates above a thousand kbps as megabits', () => {
    expect(formatBitrate(800)).toBe('800 kbps')
    expect(formatBitrate(4_500)).toBe('4.50 Mbps')
    expect(formatBitrate(0)).toBe('—')
  })

  it('knows the raw bitrate of uncompressed PCM', () => {
    expect(pcmBitrateKbps(44_100, 16, 2)).toBeCloseTo(1411.2)
    expect(pcmBitrateKbps(48_000, 24, 1)).toBeCloseTo(1152)
  })

  it('peaks above the average for variable bitrate', () => {
    expect(vbrPeakKbps(100)).toBeCloseTo(140)
  })
})

describe('subtitle timestamps', () => {
  it('formats SRT timestamps with a comma', () => {
    expect(formatSrtTimestamp(3661.5)).toBe('01:01:01,500')
    expect(formatSrtTimestamp(0)).toBe('00:00:00,000')
    expect(formatSrtTimestamp(-4)).toBe('00:00:00,000')
  })

  it('formats WebVTT timestamps with a dot', () => {
    expect(formatVttTimestamp(3661.5)).toBe('01:01:01.500')
    expect(formatVttTimestamp(59.999)).toBe('00:00:59.999')
  })

  it('parses the timestamps it writes', () => {
    expect(parseTimestamp('01:01:01,500')).toBeCloseTo(3661.5)
    expect(parseTimestamp('01:01:01.500')).toBeCloseTo(3661.5)
    expect(parseTimestamp('01:30')).toBeCloseTo(90)
    expect(parseTimestamp('12.5')).toBeCloseTo(12.5)
    expect(parseTimestamp('not a time')).toBeNull()
  })

  it('reads the timing line out of an SRT cue', () => {
    expect(parseTimingLine('00:00:01,000 --> 00:00:04,000')).toEqual({ start: 1, end: 4 })
    expect(parseTimingLine('00:00:01.000 --> 00:00:04.000 align:start')).toEqual({
      start: 1,
      end: 4,
    })
    expect(parseTimingLine('just some dialogue')).toBeNull()
  })
})

describe('subtitle files', () => {
  const cues = [
    { start: 1, end: 2.5, text: 'Hello' },
    { start: 4, end: 6, text: 'World' },
  ]

  it('numbers the cues and separates them with blank lines', () => {
    expect(buildSrt(cues)).toBe(
      '1\n00:00:01,000 --> 00:00:02,500\nHello\n\n2\n00:00:04,000 --> 00:00:06,000\nWorld\n',
    )
  })

  it('starts a WebVTT file with the mandatory header', () => {
    const vtt = buildVtt(cues)
    expect(vtt.startsWith('WEBVTT\n\n')).toBe(true)
    expect(vtt).toContain('00:00:01.000 --> 00:00:02.500')
  })

  it('parses a transcript into cues and gives untimed lines a duration', () => {
    const parsed = parseTranscript(
      '00:00:01,000 --> 00:00:04,000\nHello there.\n\nSecond line',
      3,
    )
    expect(parsed).toHaveLength(2)
    expect(parsed[0]).toEqual({ start: 1, end: 4, text: 'Hello there.' })
    expect(parsed[1].start).toBe(4)
    expect(parsed[1].end).toBe(7)
    expect(totalCueDuration(parsed)).toBeCloseTo(6)
  })

  it('reports overlapping cues', () => {
    const problems = validateCues([
      { start: 0, end: 5, text: 'One' },
      { start: 3, end: 8, text: 'Two' },
    ])
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('overlaps')
  })

  it('wraps long lines onto several lines', () => {
    const wrapped = wrapCueText('word '.repeat(20).trim())
    expect(wrapped.split('\n').length).toBeGreaterThan(1)
    expect(wrapped.split('\n').every((line) => line.length <= 42)).toBe(true)
  })
})

describe('WAV chunk parsing', () => {
  const wav = buildRiff([
    { id: 'fmt ', payload: fmtPayload(2, 44_100, 16) },
    { id: 'data', payload: new Uint8Array(176_400) },
  ])

  it('lists the chunks in file order', () => {
    const chunks = parseRiffChunks(wav)
    expect(chunks.map((chunk) => chunk.id)).toEqual(['fmt ', 'data'])
    expect(chunks[1].size).toBe(176_400)
  })

  it('reads the format and the duration out of the fmt chunk', () => {
    const format = parseWavFormat(wav)
    expect(format).not.toBeNull()
    expect(format?.channels).toBe(2)
    expect(format?.sampleRate).toBe(44_100)
    expect(format?.bitsPerSample).toBe(16)
    expect(format?.durationSeconds).toBeCloseTo(1)
  })

  it('reads the RIFF INFO tags', () => {
    const tagged = buildRiff([
      { id: 'fmt ', payload: fmtPayload(1, 8_000, 8) },
      { id: 'LIST', payload: infoPayload([['INAM', 'A Title'], ['IART', 'An Artist']]) },
    ])
    const info = parseRiffInfo(tagged)
    expect(info.INAM).toBe('A Title')
    expect(info.IART).toBe('An Artist')
  })

  it('returns nothing for bytes that are not RIFF at all', () => {
    expect(parseRiffChunks(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toEqual([])
    expect(parseWavFormat(new Uint8Array(4))).toBeNull()
    expect(sniffAudioContainer(new Uint8Array([1, 2, 3, 4]))).toBeNull()
  })
})

describe('ID3 tag parsing', () => {
  it('reads the standard text frames out of an ID3v2.3 tag', () => {
    const tag = buildId3v2([
      ['TIT2', 'A Title'],
      ['TPE1', 'An Artist'],
      ['TYER', '2024'],
    ])
    const tags = parseId3v2(tag)
    expect(tags.title).toBe('A Title')
    expect(tags.artist).toBe('An Artist')
    expect(tags.year).toBe('2024')
  })

  it('finds nothing in bytes that carry no ID3 header', () => {
    expect(parseId3v2(new Uint8Array(64))).toEqual({})
  })
})

describe('silence detection', () => {
  const sampleRate = 1000
  const samples = new Float32Array(3000)
  samples.fill(0.5, 0, 1000)
  samples.fill(0.5, 2000, 3000)

  it('decides whether a peak counts as silence', () => {
    expect(isSilentPeak(0, -40)).toBe(true)
    expect(isSilentPeak(0.5, -40)).toBe(false)
    expect(isSilentPeak(0.01, -40)).toBe(true)
  })

  it('finds the silent stretch between two loud passages', () => {
    const regions = findSilence(samples, sampleRate, -40, 0.5)
    expect(regions).toHaveLength(1)
    expect(regions[0].start).toBeCloseTo(1)
    expect(regions[0].end).toBeCloseTo(2)
    expect(regions[0].duration).toBeCloseTo(1)
    expect(totalSilence(regions)).toBeCloseTo(1)
  })

  it('ignores silence that is shorter than the minimum', () => {
    expect(findSilence(samples, sampleRate, -40, 1.5)).toHaveLength(0)
  })

  it('finds nothing in a signal that never drops below the threshold', () => {
    const loud = new Float32Array(1000).fill(0.5)
    expect(findSilence(loud, sampleRate, -40, 0.5)).toHaveLength(0)
  })

  it('treats a raised threshold as silence too', () => {
    const regions = findSilence(samples, sampleRate, -3, 0.5)
    expect(regions).toHaveLength(1)
    expect(regions[0].start).toBeCloseTo(0)
    expect(regions[0].end).toBeCloseTo(3)
  })
})

describe('catalogue', () => {
  it('registers ten tools with unique media- slugs', () => {
    expect(w2MediaTools).toHaveLength(10)
    const slugs = w2MediaTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(10)
    expect(slugs.every((slug) => slug.startsWith('media-'))).toBe(true)
  })

  it('splits the tools evenly across the audio and video categories', () => {
    const audio = w2MediaTools.filter((tool) => tool.categoryId === 'audio')
    const video = w2MediaTools.filter((tool) => tool.categoryId === 'video')
    expect(audio).toHaveLength(5)
    expect(video).toHaveLength(5)
  })

  it('gives every tool a description, keywords and aliases', () => {
    for (const tool of w2MediaTools) {
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.featured).toBe(false)
    }
  })

  it('marks at most two tools as popular', () => {
    expect(w2MediaTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)
  })

  it('loads an implementation for every tool', async () => {
    for (const tool of w2MediaTools) {
      const module = await tool.load()
      expect(typeof module.default, `tool "${tool.slug}" has no component`).toBe('function')
    }
  })
})
