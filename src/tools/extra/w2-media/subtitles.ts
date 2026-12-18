/**
 * Subtitle parsing and formatting for the wave-two media tools.
 *
 * The generator accepts several transcript shapes — an SRT file, a WebVTT
 * file, plain lines of dialogue, or lines that carry their own start time —
 * and turns them into a valid subtitle file. Everything here is pure text
 * handling.
 */

/** One subtitle cue: a start time, an end time and the text. */
export interface Cue {
  /** Start of the cue, in seconds. */
  start: number
  /** End of the cue, in seconds. */
  end: number
  /** The words shown on screen. */
  text: string
}

/** The subtitle formats this tool can write. */
export type SubtitleFormat = 'srt' | 'vtt'

/**
 * Format a time as an SRT timestamp: `HH:MM:SS,mmm`.
 *
 * Negative times are clamped to zero, because a subtitle cannot start before
 * the beginning of the file.
 */
export function formatSrtTimestamp(seconds: number): string {
  const total = Math.max(0, Math.round(seconds * 1000))
  const ms = total % 1000
  const totalSeconds = Math.floor(total / 1000)
  const s = totalSeconds % 60
  const m = Math.floor(totalSeconds / 60) % 60
  const h = Math.floor(totalSeconds / 3600)
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`
}

/**
 * Format a time as a WebVTT timestamp: `HH:MM:SS.mmm`.
 */
export function formatVttTimestamp(seconds: number): string {
  const total = Math.max(0, Math.round(seconds * 1000))
  const ms = total % 1000
  const totalSeconds = Math.floor(total / 1000)
  const s = totalSeconds % 60
  const m = Math.floor(totalSeconds / 60) % 60
  const h = Math.floor(totalSeconds / 3600)
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms, 3)}`
}

/**
 * Parse a timestamp into seconds.
 *
 * Accepts `HH:MM:SS,mmm`, `HH:MM:SS.mmm`, `MM:SS.mmm` and plain seconds.
 * Returns `null` when the text is not a timestamp.
 */
export function parseTimestamp(text: string): number | null {
  const trimmed = text.trim().replace(',', '.')
  if (!trimmed) return null
  const match = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)$/.exec(trimmed)
  if (match) {
    const hours = match[1] ? Number(match[1]) : 0
    const minutes = Number(match[2])
    const seconds = Number(match[3])
    if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds)) {
      return null
    }
    if (minutes > 59 || seconds >= 60) return null
    return hours * 3600 + minutes * 60 + seconds
  }
  const plain = /^(\d+(?:\.\d{1,3})?)$/.exec(trimmed)
  if (plain) {
    const value = Number(plain[1])
    return Number.isFinite(value) ? value : null
  }
  return null
}

/** A block of parsed transcript lines with the timings found in them. */
export interface TranscriptBlock {
  /** The text of the block. */
  text: string
  /** The start time, when the block carried one. */
  start?: number
  /** The end time, when the block carried one. */
  end?: number
}

/** How a transcript's timings should be read. */
export interface TranscriptOptions {
  /**
   * Treat a bare leading timestamp as the start of a cue, as in
   * `00:00:12 The next line`. Off by default, because ordinary prose can
   * start with a number. Bracketed timestamps such as `[00:00:12]` are
   * always recognised.
   */
  allowBareInlineTimings?: boolean
}

/**
 * Read a start time off the front of a line.
 *
 * `[00:00:12] Hello` is always recognised. `00:00:12 Hello` is only
 * recognised when `allowBare` is set, because a line of dialogue may
 * legitimately begin with a number.
 */
export function parseLeadingTimestamp(
  line: string,
  allowBare = false,
): { start: number; text: string } | null {
  const bracketed =
    /^\s*[([]\s*((?:\d{1,2}:)?\d{1,2}:\d{1,2}(?:[.,]\d{1,3})?)\s*[)\]]\s*(.*)$/.exec(line)
  if (bracketed) {
    const start = parseTimestamp(bracketed[1])
    if (start === null) return null
    const text = (bracketed[2] ?? '').trim()
    return text ? { start, text } : null
  }
  if (!allowBare) return null
  const bare = /^\s*((?:\d{1,2}:)?\d{1,2}:\d{1,2}(?:[.,]\d{1,3})?)\s+(.*)$/.exec(line)
  if (!bare) return null
  const start = parseTimestamp(bare[1])
  if (start === null) return null
  const text = (bare[2] ?? '').trim()
  return text ? { start, text } : null
}

/**
 * Split a transcript into blocks.
 *
 * Blocks are separated by blank lines, by a line that carries timings — which
 * is how an SRT file is laid out — or by a line that carries only a start
 * time.
 */
export function parseTranscriptBlocks(
  source: string,
  options: TranscriptOptions = {},
): TranscriptBlock[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  const blocks: TranscriptBlock[] = []
  let current: string[] = []
  let start: number | undefined
  let end: number | undefined

  const flush = () => {
    const text = current.join('\n').trim()
    if (text || start !== undefined) {
      blocks.push({ text, start, end })
    }
    current = []
    start = undefined
    end = undefined
  }

  for (const line of lines) {
    const timing = parseTimingLine(line)
    if (timing) {
      flush()
      start = timing.start
      end = timing.end
      continue
    }
    const inline = parseLeadingTimestamp(line, options.allowBareInlineTimings === true)
    if (inline) {
      flush()
      start = inline.start
      end = undefined
      current.push(inline.text)
      continue
    }
    if (line.trim() === '') {
      flush()
      continue
    }
    current.push(line)
  }
  flush()

  return blocks
}

/**
 * Read the timings out of a line.
 *
 * Handles both the SRT arrow form (`00:00:01,000 --> 00:00:04,000`) and the
 * WebVTT form, which may carry extra cue settings after the end time.
 */
export function parseTimingLine(line: string): { start: number; end: number } | null {
  if (!line.includes('-->')) return null
  const [left, right] = line.split('-->')
  if (!left || !right) return null
  const start = parseTimestamp(left)
  // WebVTT allows cue settings such as `align:start` after the end time.
  const end = parseTimestamp(right.trim().split(/\s+/)[0] ?? '')
  if (start === null || end === null) return null
  return { start, end }
}

/**
 * Turn parsed blocks into cues.
 *
 * Blocks without timings are spread evenly, using `fallbackDuration` for each
 * one. Blocks that carry a start time but no end time run for
 * `fallbackDuration` from that start. Blocks that carry both keep them.
 */
export function blocksToCues(
  blocks: TranscriptBlock[],
  fallbackDuration = 3,
): Cue[] {
  const cues: Cue[] = []
  let index = 0
  let cursor = 0
  while (index < blocks.length) {
    const block = blocks[index]
    if (block.start !== undefined && block.end !== undefined) {
      cues.push({ start: block.start, end: block.end, text: block.text })
      cursor = block.end
      index += 1
      continue
    }
    if (block.start !== undefined) {
      const duration = Math.max(0.1, fallbackDuration)
      cues.push({ start: block.start, end: block.start + duration, text: block.text })
      cursor = block.start + duration
      index += 1
      continue
    }
    // Gather the run of untimed blocks so they can share the gap.
    const run: TranscriptBlock[] = []
    while (index < blocks.length) {
      const candidate = blocks[index]
      if (candidate.start !== undefined) break
      run.push(candidate)
      index += 1
    }
    for (const item of run) {
      const duration = Math.max(0.1, fallbackDuration)
      cues.push({ start: cursor, end: cursor + duration, text: item.text })
      cursor += duration
    }
  }
  return cues
}

/**
 * Parse a transcript into cues.
 *
 * The result is sorted by start time, so a transcript written out of order
 * still produces a valid file.
 */
export function parseTranscript(
  source: string,
  fallbackDuration = 3,
  options: TranscriptOptions = {},
): Cue[] {
  const cues = blocksToCues(parseTranscriptBlocks(source, options), fallbackDuration)
  return cues
    .filter((cue) => cue.text.length > 0)
    .sort((a, b) => a.start - b.start)
}

/**
 * Build a SubRip (`.srt`) file from a list of cues.
 *
 * Each cue is numbered from one and separated by a blank line, exactly as the
 * format requires.
 */
export function buildSrt(cues: Cue[]): string {
  return cues
    .map((cue, index) => {
      const timing = `${formatSrtTimestamp(cue.start)} --> ${formatSrtTimestamp(cue.end)}`
      return `${index + 1}\n${timing}\n${cue.text.trim()}`
    })
    .join('\n\n')
    .concat('\n')
}

/**
 * Build a WebVTT (`.vtt`) file from a list of cues.
 *
 * The `WEBVTT` header is mandatory, and cue numbers are optional — they are
 * left out to keep the file minimal.
 */
export function buildVtt(cues: Cue[]): string {
  const body = cues
    .map((cue) => {
      const timing = `${formatVttTimestamp(cue.start)} --> ${formatVttTimestamp(cue.end)}`
      return `${timing}\n${cue.text.trim()}`
    })
    .join('\n\n')
  return `WEBVTT\n\n${body}\n`
}

/**
 * Check a cue list for problems.
 *
 * Overlapping cues and cues that end before they start are both reported,
 * because players handle them badly.
 */
export function validateCues(cues: Cue[]): string[] {
  const problems: string[] = []
  for (let i = 0; i < cues.length; i += 1) {
    const cue = cues[i]
    if (cue.end <= cue.start) {
      problems.push(`Cue ${i + 1} ends before it starts.`)
      continue
    }
    const next = cues[i + 1]
    if (next && next.start < cue.end) {
      problems.push(`Cue ${i + 1} overlaps cue ${i + 2}.`)
    }
  }
  return problems
}

/**
 * The total on-screen time of a list of cues, in seconds.
 */
export function totalCueDuration(cues: Cue[]): number {
  return cues.reduce((sum, cue) => sum + Math.max(0, cue.end - cue.start), 0)
}

/** The number of characters a subtitle line can hold before it wraps. */
export const MAX_LINE_LENGTH = 42

/**
 * Wrap cue text to a maximum line length.
 *
 * Existing line breaks in the text are kept, and long lines are split on
 * word boundaries.
 */
export function wrapCueText(text: string, maxLength = MAX_LINE_LENGTH): string {
  return text
    .split('\n')
    .map((line) => {
      if (line.length <= maxLength) return line
      const words = line.split(/\s+/).filter(Boolean)
      const lines: string[] = []
      let current = ''
      for (const word of words) {
        if (current === '') {
          current = word
        } else if (current.length + 1 + word.length <= maxLength) {
          current = `${current} ${word}`
        } else {
          lines.push(current)
          current = word
        }
      }
      if (current) lines.push(current)
      return lines.join('\n')
    })
    .join('\n')
}

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0')
}
