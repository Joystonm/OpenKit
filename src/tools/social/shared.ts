/**
 * Shared social-media facts used by several tools in this category.
 *
 * Character limits are the widely published platform caps and are kept in one
 * place so the counters, previews and bio generator never disagree.
 */

export interface PlatformSpec {
  id: string
  name: string
  limit: number
  /** A short caveat shown next to the limit. */
  note?: string
}

/** Post / caption character limits. */
export const POST_PLATFORMS: PlatformSpec[] = [
  { id: 'x', name: 'X (Twitter)', limit: 280, note: 'Longer posts need X Premium.' },
  { id: 'instagram', name: 'Instagram', limit: 2200, note: 'Caption limit.' },
  { id: 'linkedin', name: 'LinkedIn', limit: 3000, note: 'Post character limit.' },
  { id: 'tiktok', name: 'TikTok', limit: 2200, note: 'Caption limit.' },
  { id: 'bluesky', name: 'Bluesky', limit: 300 },
  { id: 'facebook', name: 'Facebook', limit: 63206, note: 'Feed post limit.' },
  { id: 'youtube', name: 'YouTube', limit: 5000, note: 'Description limit.' },
]

/** Bio / profile-about character limits. */
export const BIO_PLATFORMS: PlatformSpec[] = [
  { id: 'instagram', name: 'Instagram', limit: 150 },
  { id: 'x', name: 'X (Twitter)', limit: 160 },
  { id: 'linkedin', name: 'LinkedIn', limit: 260 },
  { id: 'tiktok', name: 'TikTok', limit: 80 },
  { id: 'bluesky', name: 'Bluesky', limit: 256 },
  { id: 'facebook', name: 'Facebook', limit: 255, note: 'Intro / bio limit.' },
  { id: 'youtube', name: 'YouTube', limit: 1000, note: 'Channel description limit.' },
]

/** Look up a platform limit, falling back to the first entry. */
export function limitFor(list: PlatformSpec[], id: string): number {
  const found = list.find((p) => p.id === id)
  return found ? found.limit : list[0].limit
}

/** Look up a whole platform record. */
export function platformFor(list: PlatformSpec[], id: string): PlatformSpec {
  return list.find((p) => p.id === id) ?? list[0]
}

/**
 * On X every link is rewritten to a `t.co` URL of exactly 23 characters,
 * regardless of how long the original link is.
 */
export const X_TCO_LENGTH = 23

/**
 * Compute the length X will actually count: every URL counts as 23 characters.
 */
export function xEffectiveLength(text: string): number {
  const urlPattern = /https?:\/\/[^\s]+/gi
  const matches = text.match(urlPattern)
  if (!matches) return text.length
  const replaced = text.replace(urlPattern, 'x'.repeat(X_TCO_LENGTH))
  return replaced.length
}

/** Count occurrences of @mentions in a caption. */
export function extractMentions(text: string): string[] {
  const out: string[] = []
  const pattern = /(?<![\w.])@([A-Za-z0-9_]{1,30})/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    out.push(match[1])
  }
  return out
}

/** Count occurrences of #hashtags in a caption. */
export function extractHashtags(text: string): string[] {
  const out: string[] = []
  const pattern = /(?<![\w#])#([\p{L}\p{N}_]+)/gu
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    out.push(match[1])
  }
  return out
}

/** Count how many times each value appears, ordered by count then first seen. */
export function tally(values: string[]): { value: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
}

/** Format a percentage with a sensible number of decimals. */
export function pct(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return `${value.toFixed(2)}%`
}
