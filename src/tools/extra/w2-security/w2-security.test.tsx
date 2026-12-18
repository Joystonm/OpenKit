import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import type { ToolMeta } from '@/types/tool'
import {
  DEFAULT_PBKDF2_ITERATIONS,
  OBFUSCATION_PREFIX,
  REDACTION_PLACEHOLDERS,
  base32Decode,
  base32Encode,
  buildOtpAuthUri,
  constantTimeCompare,
  constantTimeEqualBytes,
  deleet,
  deobfuscateString,
  detectWeakPatterns,
  entropyBits,
  estimatePassphraseEntropy,
  findCommonWords,
  findKeyboardRuns,
  findRepeats,
  findSequences,
  findSensitiveData,
  formatPhcString,
  fromBase64,
  fromHex,
  luhnValid,
  obfuscateString,
  parsePhcString,
  randomBytes,
  redactText,
  redactionPatterns,
  toBase64,
  toBase64Url,
  toHex,
  utf8ToBytes,
} from './core'
import { w2SecurityTools } from './index'
import SensitiveDataRedactorTool from './sensitive-data-redactor'
import PasswordPatternCheckerTool from './password-pattern-checker'
import TokenTools from './token-tools'
import SaltedPasswordHasher from './salted-password-hasher'
import ConstantTimeCompareTool from './constant-time-compare'
import StringObfuscatorTool from './string-obfuscator'
import PassphraseEntropyTool from './passphrase-entropy'
import TotpSecretGeneratorTool from './totp-secret-generator'

describe('base32 encoding', () => {
  it('matches the RFC 4648 test vectors', () => {
    expect(base32Encode(utf8ToBytes('f'))).toBe('MY')
    expect(base32Encode(utf8ToBytes('fo'))).toBe('MZXQ')
    expect(base32Encode(utf8ToBytes('foo'))).toBe('MZXW6')
    expect(base32Encode(utf8ToBytes('foob'))).toBe('MZXW6YQ')
    expect(base32Encode(utf8ToBytes('fooba'))).toBe('MZXW6YTB')
    expect(base32Encode(utf8ToBytes('foobar'))).toBe('MZXW6YTBOI')
  })

  it('round-trips through the decoder', () => {
    const bytes = randomBytes(20)
    expect(base32Decode(base32Encode(bytes))).toEqual(bytes)
  })

  it('tolerates the padding and spacing authenticator apps use', () => {
    expect(base32Decode('MZXW 6YTB OI======')).toEqual(utf8ToBytes('foobar'))
  })

  it('rejects characters outside the base32 alphabet', () => {
    expect(() => base32Decode('MZXW6YTBO1')).toThrow(/not a base32 character/i)
  })
})

describe('hex and base64 helpers', () => {
  it('encodes bytes as lower-case hex and decodes them back', () => {
    expect(toHex(new Uint8Array([0x00, 0x0f, 0xff]))).toBe('000fff')
    expect(fromHex('000fff')).toEqual(new Uint8Array([0x00, 0x0f, 0xff]))
  })

  it('rejects hex of odd length', () => {
    expect(() => fromHex('abc')).toThrow(/even number/i)
  })

  it('produces URL-safe base64 without padding', () => {
    const bytes = new Uint8Array([0xfb, 0xff, 0xbe])
    expect(toBase64(bytes)).toBe('+/++')
    expect(toBase64Url(bytes)).toBe('-_--')
    expect(fromBase64('-_--')).toEqual(bytes)
  })
})

describe('constant-time comparison', () => {
  it('reports equal strings as equal', () => {
    const result = constantTimeCompare('s3cret-token', 's3cret-token')
    expect(result.equal).toBe(true)
    expect(result.sameLength).toBe(true)
    expect(result.firstDifference).toBeNull()
  })

  it('reports the first differing byte without an early exit', () => {
    const result = constantTimeCompare('abcdef', 'abcXef')
    expect(result.equal).toBe(false)
    expect(result.sameLength).toBe(true)
    expect(result.firstDifference).toBe(3)
  })

  it('separates a length difference from a content difference', () => {
    const result = constantTimeCompare('abc', 'abcd')
    expect(result.equal).toBe(false)
    expect(result.sameLength).toBe(false)
    expect(result.byteLengthA).toBe(3)
    expect(result.byteLengthB).toBe(4)
  })

  it('compares byte buffers too', () => {
    expect(constantTimeEqualBytes(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true)
    expect(constantTimeEqualBytes(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false)
  })
})

describe('string obfuscation', () => {
  it('round-trips a string through XOR and base64', () => {
    const payload = obfuscateString('hunter2', 'k3y')
    expect(payload.startsWith(OBFUSCATION_PREFIX)).toBe(true)
    expect(payload).not.toContain('hunter2')
    expect(deobfuscateString(payload, 'k3y')).toBe('hunter2')
  })

  it('refuses to work without a key', () => {
    expect(() => obfuscateString('hunter2', '')).toThrow(/key/i)
  })
})

describe('entropy maths', () => {
  it('computes bits per character for a given alphabet', () => {
    expect(entropyBits(10, 2)).toBe(10)
    expect(entropyBits(8, 256)).toBe(64)
    expect(entropyBits(0, 256)).toBe(0)
  })

  it('estimates a word-list passphrase from the dictionary size', () => {
    const result = estimatePassphraseEntropy({
      text: 'correct horse battery staple',
      charsetSize: 94,
      dictionarySize: 7776,
      targetBits: 80,
      model: 'wordlist',
    })
    expect(result.wordCount).toBe(4)
    expect(result.characterCount).toBe(25)
    expect(result.bitsPerWord).toBeCloseTo(Math.log2(7776), 6)
    expect(result.estimateBits).toBeCloseTo(4 * Math.log2(7776), 6)
    expect(result.wordsNeededForTarget).toBe(Math.ceil(80 / Math.log2(7776)))
  })

  it('estimates a character passphrase from the alphabet size', () => {
    const result = estimatePassphraseEntropy({
      text: 'xK4!pQ',
      charsetSize: 94,
      dictionarySize: 7776,
      targetBits: 128,
      model: 'characters',
    })
    expect(result.characterCount).toBe(6)
    expect(result.estimateBits).toBeCloseTo(6 * Math.log2(94), 6)
    expect(result.charactersNeededForTarget).toBe(Math.ceil(128 / Math.log2(94)))
  })
})

describe('password pattern detection', () => {
  it('finds a keyboard run', () => {
    expect(findKeyboardRuns('qwertyui')).toContain('qwerty')
    const findings = detectWeakPatterns('qwertyui')
    expect(findings.some((f) => f.id === 'keyboard-run')).toBe(true)
  })

  it('finds repeated characters and ascending sequences', () => {
    expect(findRepeats('aaaa')).toContain('aaaa')
    expect(findSequences('abcdef')).toContain('abcdef')
  })

  it('finds common words and leetspeak variants of them', () => {
    expect(findCommonWords('my password')).toContain('password')
    expect(deleet('p4ssw0rd')).toBe('password')
    const findings = detectWeakPatterns('p4ssw0rd')
    expect(findings.some((f) => f.id === 'leet-substitution')).toBe(true)
  })

  it('reports nothing for a password with no obvious structure', () => {
    expect(detectWeakPatterns('v7#kq2!mz')).toEqual([])
  })

  it('reports the fragment that triggered the finding, not the whole password', () => {
    const password = 'password123'
    const findings = detectWeakPatterns(password)
    expect(findings.length).toBeGreaterThan(0)
    for (const finding of findings) {
      expect(finding.matched.length).toBeLessThan(password.length)
    }
  })
})

describe('sensitive data redaction', () => {
  it('masks each kind of value with its own placeholder', () => {
    const text = 'Mail jo@example.com from 10.0.0.7 about card 4111 1111 1111 1111'
    const result = redactText(text, ['email', 'ip', 'card'])
    expect(result.redacted).toContain(REDACTION_PLACEHOLDERS.email)
    expect(result.redacted).toContain(REDACTION_PLACEHOLDERS.ip)
    expect(result.redacted).toContain(REDACTION_PLACEHOLDERS.card)
    expect(result.redacted).not.toContain('jo@example.com')
    expect(result.counts.email).toBe(1)
    expect(result.counts.ip).toBe(1)
    expect(result.counts.card).toBe(1)
  })

  it('only reports the types that were asked for', () => {
    const text = 'jo@example.com and 10.0.0.7'
    const result = redactText(text, ['email'])
    expect(result.counts.email).toBe(1)
    expect(result.counts.ip).toBe(0)
    expect(result.redacted).toContain('10.0.0.7')
  })

  it('labels a long card number as a card rather than a phone number', () => {
    const matches = findSensitiveData('4111 1111 1111 1111', ['phone', 'card'])
    expect(matches).toHaveLength(1)
    expect(matches[0].type).toBe('card')
  })

  it('does not treat a date as a phone number', () => {
    expect(findSensitiveData('due 2024-01-15', ['phone'])).toHaveLength(0)
  })

  it('exposes the patterns it uses', () => {
    expect(redactionPatterns('email')[0].test('jo@example.com')).toBe(true)
    expect(redactionPatterns('email')[0].test('not-an-email')).toBe(false)
  })
})

describe('luhn checksum', () => {
  it('accepts a known test card number and rejects a broken one', () => {
    expect(luhnValid('4111111111111111')).toBe(true)
    expect(luhnValid('4111111111111112')).toBe(false)
    expect(luhnValid('123')).toBe(false)
  })
})

describe('PHC strings', () => {
  it('formats and parses a PBKDF2 result', () => {
    const salt = randomBytes(16)
    const hash = randomBytes(32)
    const phc = formatPhcString('pbkdf2-sha256', DEFAULT_PBKDF2_ITERATIONS, salt, hash)
    expect(phc.startsWith('$pbkdf2-sha256$i=210000$')).toBe(true)

    const parsed = parsePhcString(phc)
    expect(parsed.algorithm).toBe('pbkdf2-sha256')
    expect(parsed.iterations).toBe(DEFAULT_PBKDF2_ITERATIONS)
    expect(fromBase64(parsed.salt)).toEqual(salt)
    expect(fromBase64(parsed.hash)).toEqual(hash)
  })

  it('rejects a string that is not in the PHC format', () => {
    expect(() => parsePhcString('not-a-phc-string')).toThrow(/PHC string/i)
  })
})

describe('totp enrolment uri', () => {
  it('builds an otpauth uri with the issuer, digits and period', () => {
    const uri = buildOtpAuthUri({
      secret: 'MZXW6YTBOI',
      issuer: 'OpenKit',
      account: 'user@example.com',
      digits: 6,
      period: 30,
      algorithm: 'SHA1',
    })
    expect(uri.startsWith('otpauth://totp/OpenKit:user%40example.com?')).toBe(true)
    expect(uri).toContain('secret=MZXW6YTBOI')
    expect(uri).toContain('digits=6')
    expect(uri).toContain('period=30')
  })
})

describe('the wave-two security registry', () => {
  it('exports exactly ten tools with unique sec- slugs', () => {
    expect(w2SecurityTools).toHaveLength(10)
    const slugs = w2SecurityTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(10)
    expect(slugs.every((slug) => slug.startsWith('sec-'))).toBe(true)
  })

  it('gives every tool a category, an icon, keywords and aliases', () => {
    for (const tool of w2SecurityTools) {
      expect(tool.categoryId).toBe('security')
      expect(tool.featured).toBe(false)
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.description.length).toBeGreaterThan(0)
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
    }
  })
})

describe('the sensitive data redactor tool', () => {
  it('renders the redaction controls and the local-only notice', () => {
    const tool = w2SecurityTools.find((t) => t.id === 'sec-sensitive-data-redactor') as ToolMeta
    render(<SensitiveDataRedactorTool tool={tool} />)

    expect(screen.getByLabelText('Text to scan')).toBeInTheDocument()
    expect(screen.getByText(/Runs entirely in this tab/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Email addresses')).toBeInTheDocument()
  })
})

describe('the password pattern checker tool', () => {
  it('reports the findings without echoing the password back', () => {
    const tool = w2SecurityTools.find((t) => t.id === 'sec-password-pattern-checker') as ToolMeta
    render(<PasswordPatternCheckerTool tool={tool} />)

    fireEvent.change(screen.getByLabelText('Password to check'), {
      target: { value: 'qwerty123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check patterns' }))

    expect(screen.getByText('Keyboard run')).toBeInTheDocument()
    expect(screen.queryByText('qwerty123')).toBeNull()
  })
})

describe('every tool in the group mounts', () => {
  const implementations: Record<string, (props: { tool: ToolMeta }) => ReactElement> = {
    'sec-csrf-token-generator': TokenTools,
    'sec-nonce-generator': TokenTools,
    'sec-crypto-hex-generator': TokenTools,
    'sec-salted-password-hasher': SaltedPasswordHasher,
    'sec-constant-time-compare': ConstantTimeCompareTool,
    'sec-string-obfuscator': StringObfuscatorTool,
    'sec-passphrase-entropy': PassphraseEntropyTool,
    'sec-totp-secret-generator': TotpSecretGeneratorTool,
    'sec-sensitive-data-redactor': SensitiveDataRedactorTool,
    'sec-password-pattern-checker': PasswordPatternCheckerTool,
  }

  for (const tool of w2SecurityTools) {
    it(`renders ${tool.slug}`, () => {
      const Component = implementations[tool.id]
      expect(Component).toBeDefined()
      render(<Component tool={tool} />)
      expect(screen.getByText(/Runs entirely in this tab/i)).toBeInTheDocument()
    })
  }
})
