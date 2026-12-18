/**
 * Heuristic password analysis shared by the Password Strength Checker and the
 * Password Entropy Estimator.
 *
 * Everything here is a *pattern* estimate computed in the browser. It is not a
 * guarantee of strength and it is not a breach-database lookup — no network
 * request is ever made.
 */

/** A short list of the most common real-world passwords. */
export const COMMON_PASSWORDS: string[] = [
  '123456', 'password', '12345678', 'qwerty', '123456789', '111111', '1234567',
  'abc123', 'password1', '123123', 'admin', 'letmein', 'welcome', 'monkey',
  'dragon', 'iloveyou', 'sunshine', 'princess', 'football', 'baseball', 'master',
  'shadow', 'superman', 'michael', 'jennifer', 'jordan', 'trustno1', 'hunter',
  'ranger', 'buster', 'thomas', 'robert', 'soccer', 'batman', 'test', 'pass',
  'killer', 'hockey', 'george', 'charlie', 'andrew', 'michelle', 'love',
  'sunshine1', 'jessica', 'asshole', 'pepper', 'daniel', 'access', 'joshua',
  'maggie', 'starwars', 'silver', 'william', 'dallas', 'yankees', 'jordan23',
  'matrix', 'secret', 'summer', 'internet', 'flower', 'falcon', 'cookie',
  'banana', 'coffee', 'chicken', 'guitar', 'snoopy', 'purple', 'andrea',
  'sparky', 'freedom', 'nothing', 'maggie1', 'lovely', 'jessica1', '1987',
  '1988', '1989', '1990', '1991', '1992', '1993', '1994', '1995', '1996',
  '1997', '1998', '1999', '2000', '2001', '2002', '2003', '2004', '2005',
  '2006', '2007', '2008', '2009', '2010', '2011', '2012', '2013', '2014',
  '2015', '2016', '2017', '2018', '2019', '2020', '2021', '2022', '2023',
  'qwerty123', 'password123', 'iloveyou1', 'admin123', 'welcome1', 'letmein1',
  'monkey123', 'dragon1', 'princess1', 'football1', 'baseball1', 'trustno1!',
  'abc1234', 'abcd1234', 'a1b2c3d4', 'q1w2e3r4', 'p@ssw0rd', 'p@ssword',
  'passw0rd', 'password!', 'changeme', 'default', 'guest', 'root', 'toor',
  'temp', 'temp123', 'secret1', 's3cret', 'passpass', 'hello', 'hello123',
  'monkey1', 'abc', 'abcd', 'aaa', 'aaaa', 'aaaaaa', 'a1', 'aa', 'ab', 'abcd123',
]

/** Common English words that frequently appear inside otherwise random passwords. */
export const COMMON_WORDS: string[] = [
  'love', 'baby', 'angel', 'money', 'power', 'super', 'admin', 'root',
  'master', 'hello', 'world', 'home', 'work', 'play', 'game', 'star', 'fire',
  'cool', 'starwars', 'football', 'baseball', 'basketball', 'soccer', 'hockey',
  'tennis', 'golf', 'purple', 'orange', 'yellow', 'silver', 'gold', 'diamond',
  'monkey', 'dragon', 'tiger', 'eagle', 'falcon', 'phoenix', 'unicorn',
  'michael', 'jennifer', 'jessica', 'ashley', 'amanda', 'nicole', 'samantha',
  'thomas', 'andrew', 'joshua', 'daniel', 'matthew', 'charlie', 'robert',
  'william', 'richard', 'george', 'joseph', 'david', 'anthony', 'john',
  'shadow', 'sunshine', 'princess', 'butterfly', 'chocolate', 'cookie',
  'summer', 'winter', 'spring', 'autumn', 'monday', 'friday', 'freedom',
  'anything', 'nothing', 'secret', 'guitar', 'piano', 'coffee', 'chicken',
  'superman', 'batman', 'spiderman', 'pokemon', 'minecraft', 'fortnite',
]

/** Rows and diagonals of the QWERTY keyboard, used to spot keyboard walks. */
export const KEYBOARD_ROWS: string[] = [
  'qwertyuiop', 'asdfghjkl', 'zxcvbnm',
  '1234567890', '!@#$%^&*()',
]

/** One checked criterion in the strength report. */
export interface StrengthCriterion {
  label: string
  passed: boolean
  /** What the checker actually measured, shown next to the label. */
  detail: string
}

/** The overall result of the strength heuristic. */
export interface StrengthResult {
  /** 0 (very weak) to 4 (very strong). */
  score: number
  label: string
  criteria: StrengthCriterion[]
  /** The bits the entropy estimator would assign to this password. */
  entropyBits: number
  /** Patterns that reduced the entropy. */
  warnings: string[]
}

/** How many characters come from each class. */
export interface CharsetProfile {
  lower: number
  upper: number
  digit: number
  symbol: number
  other: number
  /** Size of the pool the characters are drawn from. */
  poolSize: number
  /** Human-readable list of the classes that are present. */
  classes: string[]
}

/** Count the characters in each class and derive the pool size. */
export function profileCharset(password: string): CharsetProfile {
  let lower = 0
  let upper = 0
  let digit = 0
  let symbol = 0
  let other = 0

  for (const char of password) {
    if (char >= 'a' && char <= 'z') lower++
    else if (char >= 'A' && char <= 'Z') upper++
    else if (char >= '0' && char <= '9') digit++
    else if (char.charCodeAt(0) > 32 && char.charCodeAt(0) < 127) symbol++
    else other++
  }

  // The pool is the sum of the character sets that actually appear in the
  // password. A password that uses only lowercase letters is drawn from 26
  // possibilities per character, not from the full 94.
  let poolSize = 0
  const classes: string[] = []
  if (lower > 0) {
    poolSize += 26
    classes.push('lowercase (26)')
  }
  if (upper > 0) {
    poolSize += 26
    classes.push('uppercase (26)')
  }
  if (digit > 0) {
    poolSize += 10
    classes.push('digits (10)')
  }
  if (symbol > 0) {
    poolSize += 33
    classes.push('symbols (33)')
  }
  if (other > 0) {
    // Non-ASCII characters are rare; treat each distinct one as its own
    // possibility rather than pretending the whole Unicode range is in play.
    const distinct = new Set([...password].filter((c) => c.charCodeAt(0) > 126)).size
    poolSize += Math.max(distinct, 1)
    classes.push('non-ASCII')
  }

  return { lower, upper, digit, symbol, other, poolSize, classes }
}

/** One segment of a password, with the bits it is estimated to contribute. */
interface Segment {
  kind: 'random' | 'word' | 'repeat' | 'sequence' | 'keyboard' | 'date' | 'chars'
  text: string
  bits: number
  label: string
}

const DATE_PATTERN = /^(19|20)\d{2}$/
const SHORT_DATE = /^(\d{1,2}[/-]){2}\d{2,4}$/

/**
 * Greedy longest-match segmentation of the password into recognisable
 * patterns. Each segment is then costed according to how many guesses an
 * attacker would need.
 */
function segmentPassword(password: string): Segment[] {
  const segments: Segment[] = []
  const lower = password.toLowerCase()
  let i = 0

  while (i < password.length) {
    const rest = lower.slice(i)
    const restOriginal = password.slice(i)

    // 1. A repeated block, e.g. "abcabc" or "aaa".
    let matched = false

    // Repeated single character, e.g. "aaaa".
    {
      const runMatch = /^([^\s])\1{2,}/.exec(restOriginal)
      if (runMatch) {
        const run = runMatch[0]
        segments.push({
          kind: 'chars',
          text: run,
          bits: Math.log2(26 + 10 + 33),
          label: `repeated character "×${run.length}"`,
        })
        i += run.length
        matched = true
      }
    }

    if (matched) continue

    // 2. A date or a year.
    {
      const year = DATE_PATTERN.exec(restOriginal)
      if (year) {
        segments.push({
          kind: 'date',
          text: year[0],
          bits: Math.log2(121), // 1900-2099 plus a little slack
          label: `year "${year[0]}"`,
        })
        i += year[0].length
        continue
      }
      const shortDate = SHORT_DATE.exec(restOriginal)
      if (shortDate) {
        segments.push({
          kind: 'date',
          text: shortDate[0],
          bits: Math.log2(36525), // roughly the number of possible dates
          label: `date "${shortDate[0]}"`,
        })
        i += shortDate[0].length
        continue
      }
    }

    // 3. A keyboard walk, e.g. "qwerty" or "asdf".
    {
      let found = false
      for (const row of KEYBOARD_ROWS) {
        for (let len = Math.min(row.length, 10); len >= 3; len--) {
          for (const direction of [row, [...row].reverse().join('')]) {
            const candidate = direction.slice(0, len)
            if (restOriginal.startsWith(candidate)) {
              segments.push({
                kind: 'keyboard',
                text: candidate,
                bits: Math.log2(KEYBOARD_ROWS.length * 2 * 10 * 3),
                label: `keyboard walk "${candidate}"`,
              })
              i += len
              found = true
              break
            }
          }
          if (found) break
        }
        if (found) break
      }
      if (found) continue
    }

    // 4. An ascending or descending run, e.g. "abc" or "9876".
    {
      let len = 1
      const first = restOriginal.charCodeAt(0)
      const step = restOriginal.length > 1 ? restOriginal.charCodeAt(1) - first : 0
      const isAlphaStep = step === 1 || step === -1
      if (isAlphaStep) {
        while (
          len < restOriginal.length &&
          restOriginal.charCodeAt(len) - restOriginal.charCodeAt(len - 1) === step
        ) {
          len++
        }
        if (len >= 3) {
          const text = restOriginal.slice(0, len)
          segments.push({
            kind: 'sequence',
            text,
            bits: Math.log2(26) + Math.log2(2) * (len - 2),
            label: `sequence "${text}"`,
          })
          i += len
          continue
        }
      }
    }

    // 5. A common word.
    {
      let found = false
      for (const word of COMMON_WORDS) {
        if (word.length >= 3 && rest.startsWith(word)) {
          segments.push({
            kind: 'word',
            text: word,
            bits: Math.log2(COMMON_WORDS.length),
            label: `dictionary word "${word}"`,
          })
          i += word.length
          found = true
          break
        }
      }
      if (found) continue
    }

    // 6. A whole-password repeat, e.g. "abcabcabc".
    {
      const blockLen = Math.floor(restOriginal.length / 2)
      let found = false
      for (let len = blockLen; len >= 2 && len <= 8; len--) {
        const block = restOriginal.slice(0, len)
        if (restOriginal.startsWith(block.repeat(2))) {
          segments.push({
            kind: 'repeat',
            text: restOriginal.slice(0, len * 2),
            bits: len * Math.log2(26 + 10 + 33),
            label: `repeated block "${block}"`,
          })
          i += len * 2
          found = true
          break
        }
      }
      if (found) continue
    }

    // 7. Otherwise a single random character.
    segments.push({
      kind: 'random',
      text: restOriginal.charAt(0),
      bits: 0, // filled in once the pool size is known
      label: 'random character',
    })
    i += 1
  }

  return segments
}

/**
 * Estimate the entropy of a password in bits.
 *
 * The model: a password made of uniformly random characters has
 * `length × log2(poolSize)` bits. Recognisable patterns (dictionary words,
 * dates, keyboard walks, repeats) are far cheaper to guess, so each pattern
 * is costed at the number of guesses it actually takes.
 */
export function estimateEntropy(password: string): {
  bits: number
  segments: Segment[]
  warnings: string[]
  poolSize: number
} {
  const profile = profileCharset(password)
  const segments = segmentPassword(password)

  if (profile.poolSize <= 1) {
    return { bits: 0, segments, warnings: ['The password has no character variety.'], poolSize: 0 }
  }

  const logPool = Math.log2(profile.poolSize)
  let bits = 0
  const warnings: string[] = []

  for (const segment of segments) {
    if (segment.kind === 'random') {
      segment.bits = logPool
    }
    bits += segment.bits
    if (segment.kind !== 'random' && !warnings.includes(segment.label)) {
      warnings.push(segment.label)
    }
  }

  // A password that is on the common list is trivially guessable.
  const normalised = password.toLowerCase()
  if (COMMON_PASSWORDS.includes(normalised)) {
    bits = Math.min(bits, Math.log2(COMMON_PASSWORDS.length))
    warnings.unshift('This is one of the most common passwords in the world.')
  }

  return { bits: Math.max(0, bits), segments, warnings, poolSize: profile.poolSize }
}

/** Describe the entropy estimate in words. */
export function describeEntropy(bits: number): string {
  if (bits < 28) return 'Very weak — guessable in seconds'
  if (bits < 40) return 'Weak — a few hours of guessing'
  if (bits < 60) return 'Fair — millions of guesses'
  if (bits < 80) return 'Strong — years of guessing'
  return 'Very strong — beyond practical brute force'
}

/** Run the full strength heuristic over a password. */
export function analysePassword(password: string): StrengthResult {
  const profile = profileCharset(password)
  const { bits, warnings } = estimateEntropy(password)
  const lower = password.toLowerCase()

  const hasRepeat = /(.)\1{2,}/.test(password)
  const hasSequence = /abcdefghijklmnopqrstuvwxyz|qwertyuiop|asdfghjkl|0123456789/i.test(password)
  const hasKeyboardRow = KEYBOARD_ROWS.some((row) => row.includes(password.toLowerCase()))
  const isCommon = COMMON_PASSWORDS.includes(lower)

  const criteria: StrengthCriterion[] = [
    {
      label: 'At least 12 characters',
      passed: password.length >= 12,
      detail: `${password.length} characters`,
    },
    {
      label: 'At least 16 characters',
      passed: password.length >= 16,
      detail: `${password.length} characters`,
    },
    {
      label: 'Mixed case',
      passed: profile.lower > 0 && profile.upper > 0,
      detail: `${profile.lower} lowercase, ${profile.upper} uppercase`,
    },
    {
      label: 'Contains digits',
      passed: profile.digit > 0,
      detail: `${profile.digit} digit${profile.digit === 1 ? '' : 's'}`,
    },
    {
      label: 'Contains symbols',
      passed: profile.symbol > 0,
      detail: `${profile.symbol} symbol${profile.symbol === 1 ? '' : 's'}`,
    },
    {
      label: 'No repeated characters in a row',
      passed: !hasRepeat,
      detail: hasRepeat ? 'Found a run like "aaa"' : 'None found',
    },
    {
      label: 'No alphabetical or numeric sequences',
      passed: !hasSequence,
      detail: hasSequence ? 'Found a run like "abc" or "123"' : 'None found',
    },
    {
      label: 'Not a keyboard row',
      passed: !hasKeyboardRow,
      detail: hasKeyboardRow ? 'Matches a keyboard row' : 'None found',
    },
    {
      label: 'Not a common password',
      passed: !isCommon,
      detail: isCommon ? 'Appears in the common-password list' : 'Not in the list',
    },
    {
      label: 'At least 60 bits of estimated entropy',
      passed: bits >= 60,
      detail: `${bits.toFixed(1)} bits estimated`,
    },
  ]

  const passed = criteria.filter((c) => c.passed).length
  const score = Math.max(0, Math.min(4, Math.round((passed / criteria.length) * 4)))
  const labels = ['Very weak', 'Weak', 'Fair', 'Strong', 'Very strong']

  return {
    score,
    label: labels[score],
    criteria,
    entropyBits: bits,
    warnings,
  }
}
