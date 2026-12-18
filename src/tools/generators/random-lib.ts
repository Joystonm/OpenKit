/**
 * Shared randomness helpers for the OpenKit generators.
 *
 * Two sources are available:
 *
 * - `crypto.getRandomValues` for values that should be unpredictable (tokens,
 *   identifiers, keys).
 * - A seeded PRNG for generators that offer reproducible output, so the same
 *   seed always produces the same list.
 */

/** Hash a string into a 32-bit seed (xmur3). */
function xmur3(text: string): () => number {
  let h = 1779033703 ^ text.length
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return h >>> 0
  }
}

/** A seeded pseudo-random generator (mulberry32). */
export interface SeededRandom {
  /** A float in [0, 1). */
  next(): number
  /** An integer in [0, max). */
  int(max: number): number
  /** One element of a non-empty array. */
  pick<T>(items: readonly T[]): T
  /** A shuffled copy of the array. */
  shuffle<T>(items: readonly T[]): T[]
  /** A string of `length` characters drawn from `alphabet`. */
  string(alphabet: string, length: number): string
}

/** The subset of the random API that the generators rely on. */
export type RandomSource = Pick<SeededRandom, 'int' | 'pick' | 'shuffle' | 'string'>

/** Build a seeded random generator from a string seed. */
export function createSeededRandom(seed: string): SeededRandom {
  const seeder = xmur3(seed)
  let a = seeder()

  const next = (): number => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const int = (max: number): number => {
    if (max <= 0) throw new Error('The range must be a positive whole number.')
    return Math.floor(next() * max)
  }

  return {
    next,
    int,
    pick: <T,>(items: readonly T[]): T => {
      if (items.length === 0) throw new Error('Cannot pick from an empty list.')
      return items[int(items.length)]
    },
    shuffle: <T,>(items: readonly T[]): T[] => {
      const out = items.slice()
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(i + 1)
        const tmp = out[i]
        out[i] = out[j]
        out[j] = tmp
      }
      return out
    },
    string: (alphabet: string, length: number): string => {
      if (alphabet.length === 0) throw new Error('The alphabet cannot be empty.')
      let out = ''
      for (let i = 0; i < length; i++) out += alphabet[int(alphabet.length)]
      return out
    },
  }
}

/** Cryptographically secure random bytes. */
export function randomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length < 0) {
    throw new Error('The byte length must be a non-negative whole number.')
  }
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return bytes
}

/**
 * A uniform random integer in `[0, max)`.
 *
 * Uses rejection sampling so every value is equally likely — a plain
 * `randomInt % max` would bias the low end of the range.
 */
export function randomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0) {
    throw new Error('The range must be a positive whole number.')
  }
  const limit = Math.floor(0x100000000 / max) * max
  const buffer = new Uint32Array(1)
  let value = 0
  do {
    crypto.getRandomValues(buffer)
    value = buffer[0]
  } while (value >= limit)
  return value % max
}

/** Pick one element of a non-empty array at random. */
export function pick<T>(items: readonly T[]): T {
  if (items.length === 0) throw new Error('Cannot pick from an empty list.')
  return items[randomInt(items.length)]
}

/** A random string of `length` characters drawn from `alphabet`. */
export function randomString(alphabet: string, length: number): string {
  if (alphabet.length === 0) throw new Error('The alphabet cannot be empty.')
  let out = ''
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)]
  return out
}

/** Hex-encode bytes. */
export function toHex(bytes: Uint8Array): string {
  let out = ''
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0')
  return out
}

/**
 * A random source backed by `crypto.getRandomValues`.
 *
 * It exposes the same API as a seeded generator, so a tool can swap between
 * the two without changing its code.
 */
export function cryptoRandom(): RandomSource {
  return {
    int: randomInt,
    pick,
    shuffle: <T,>(items: readonly T[]): T[] => {
      const out = items.slice()
      for (let i = out.length - 1; i > 0; i--) {
        const j = randomInt(i + 1)
        const tmp = out[i]
        out[i] = out[j]
        out[j] = tmp
      }
      return out
    },
    string: randomString,
  }
}

/** Turn a phrase into a URL-friendly slug. */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Capitalise the first letter of a string. */
export function titleCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
