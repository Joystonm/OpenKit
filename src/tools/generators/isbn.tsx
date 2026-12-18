import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, TextField } from './ui'
import { cryptoRandom } from './random-lib'

/** The result of validating an ISBN. */
interface IsbnResult {
  valid: boolean
  version: 10 | 13 | null
  digits: string
  checkDigit: string
  expectedCheckDigit: string
  isbn13: string | null
  isbn10: string | null
  message: string
}

/** Compute the check digit of an ISBN-10 body (the first nine digits). */
export function isbn10CheckDigit(body: string): string {
  let sum = 0
  for (let i = 0; i < 9; i++) {
    sum += (10 - i) * Number(body[i])
  }
  const remainder = (11 - (sum % 11)) % 11
  return remainder === 10 ? 'X' : String(remainder)
}

/** Compute the check digit of an ISBN-13 body (the first twelve digits). */
export function isbn13CheckDigit(body: string): string {
  let sum = 0
  for (let i = 0; i < 12; i++) {
    sum += Number(body[i]) * (i % 2 === 0 ? 1 : 3)
  }
  return String((10 - (sum % 10)) % 10)
}

/** Turn a 978 prefix into a matching ISBN-10 body. */
function isbn13BodyToIsbn10Body(body: string): string {
  // Only the 978 prefix has an ISBN-10 equivalent. The 979 prefix was
  // introduced after ISBN-10 was retired, so it does not map back.
  if (body.slice(0, 3) === '978') return body.slice(3, 12)
  return ''
}

/** Validate an ISBN-10 or ISBN-13 string. */
export function validateIsbn(input: string): IsbnResult {
  const raw = input.trim().toUpperCase()
  const compact = raw.replace(/[\s-]/g, '')

  if (compact.length === 0) {
    return {
      valid: false,
      version: null,
      digits: compact,
      checkDigit: '',
      expectedCheckDigit: '',
      isbn13: null,
      isbn10: null,
      message: 'Enter an ISBN-10 or ISBN-13.',
    }
  }

  if (compact.length === 10) {
    if (!/^[0-9]{9}[0-9X]$/.test(compact)) {
      return {
        valid: false,
        version: 10,
        digits: compact,
        checkDigit: '',
        expectedCheckDigit: '',
        isbn13: null,
        isbn10: null,
        message:
          'An ISBN-10 is nine digits followed by a check digit, which may be X. This one contains characters that are not allowed.',
      }
    }

    const body = compact.slice(0, 9)
    const expected = isbn10CheckDigit(body)
    const given = compact.slice(9)
    const valid = expected === given

    // The ISBN-13 form of an ISBN-10 is the 978 prefix plus the same nine
    // digits, with a fresh check digit.
    const isbn13Body = `978${body}`
    const isbn13 = isbn13Body + isbn13CheckDigit(isbn13Body)

    return {
      valid,
      version: 10,
      digits: compact,
      checkDigit: given,
      expectedCheckDigit: expected,
      isbn13,
      isbn10: compact,
      message: valid
        ? 'The check digit is correct, so this ISBN-10 is well formed.'
        : `The check digit should be ${expected}, not ${given}.`,
    }
  }

  if (compact.length === 13) {
    if (!/^[0-9]{13}$/.test(compact)) {
      return {
        valid: false,
        version: 13,
        digits: compact,
        checkDigit: '',
        expectedCheckDigit: '',
        isbn13: null,
        isbn10: null,
        message: 'An ISBN-13 is thirteen digits, and this one contains characters that are not allowed.',
      }
    }

    const body = compact.slice(0, 12)
    const expected = isbn13CheckDigit(body)
    const given = compact.slice(12)
    const valid = expected === given

    let isbn10: string | null = null
    const isbn10Body = isbn13BodyToIsbn10Body(body)
    if (isbn10Body.length === 9) {
      isbn10 = isbn10Body + isbn10CheckDigit(isbn10Body)
    }

    return {
      valid,
      version: 13,
      digits: compact,
      checkDigit: given,
      expectedCheckDigit: expected,
      isbn13: compact,
      isbn10,
      message: valid
        ? 'The check digit is correct, so this ISBN-13 is well formed.'
        : `The check digit should be ${expected}, not ${given}.`,
    }
  }

  return {
    valid: false,
    version: null,
    digits: compact,
    checkDigit: '',
    expectedCheckDigit: '',
    isbn13: null,
    isbn10: null,
    message: `An ISBN has 10 or 13 characters; this one has ${compact.length}.`,
  }
}

/**
 * Validate an ISBN-10 or ISBN-13.
 *
 * The check digit is recalculated from the rest of the number, so a typo in
 * the last character is caught. This says nothing about whether the book
 * actually exists.
 */
export default function IsbnValidatorTool(_props: ToolComponentProps) {
  const [input, setInput] = useState('')
  const [generated, setGenerated] = useState<string | null>(null)

  const result = useMemo(() => validateIsbn(input), [input])

  const generate = () => {
    const rng = cryptoRandom()
    const body = `978${String(rng.int(1_000_000_000)).padStart(9, '0')}`
    setGenerated(body + isbn13CheckDigit(body))
  }

  const reset = () => {
    setInput('')
    setGenerated(null)
  }

  return (
    <ToolShell
      inputTitle="ISBN"
      outputTitle="Validation"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="ISBN to check"
            htmlFor="isb-input"
            value={input}
            onChange={setInput}
            placeholder="978-0-306-40615-7"
            hint="Hyphens and spaces are ignored. ISBN-10 and ISBN-13 are both accepted."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={generate}>
              Generate a valid ISBN
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {generated && (
            <div className="border-2 border-ink bg-accent-mint/30 px-3 py-2">
              <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                Generated ISBN-13
              </p>
              <p className="mt-1 break-all font-mono text-[13px] font-bold">{generated}</p>
              <div className="mt-2">
                <CopyButton value={generated} label="Copy ISBN" size="sm" />
              </div>
            </div>
          )}

          <Notice tone="blue">
            The check digit is recalculated from the rest of the number with the standard weighting
            (modulus 11 for ISBN-10, modulus 10 for ISBN-13). A valid check digit means the number
            is <strong>well formed</strong> — it does not mean the book exists or was ever
            published.
          </Notice>
        </>
      }
      output={
        <>
          {!input.trim() ? (
            <p className="text-sm text-ink-400">Enter an ISBN to validate it.</p>
          ) : (
            <>
              <div
                className={`border-2 border-ink px-3 py-3 ${
                  result.valid ? 'bg-accent-mint/30' : 'bg-accent-coral/30'
                }`}
              >
                <div className="font-display text-xl font-bold">
                  {result.valid ? 'Valid' : 'Not valid'}
                  {result.version ? ` ISBN-${result.version}` : ''}
                </div>
                <p className="mt-1 text-[13px] text-ink-700">{result.message}</p>
              </div>

              <StatRow>
                <StatBox label="Version" value={result.version ? `ISBN-${result.version}` : '—'} tone="yellow" />
                <StatBox label="Digits" value={result.digits.length} tone="blue" />
                <StatBox label="Check digit" value={result.checkDigit || '—'} tone="mint" />
                <StatBox label="Expected" value={result.expectedCheckDigit || '—'} />
              </StatRow>

              {result.version === 10 && (
                <div className="flex flex-col gap-1">
                  <span className="label">As ISBN-13</span>
                  <code className="output-area break-all text-[13px]">
                    {result.isbn13 ?? 'no ISBN-13 equivalent (not a 978/979 prefix)'}
                  </code>
                  {result.isbn13 && <CopyButton value={result.isbn13} label="Copy ISBN-13" size="sm" />}
                </div>
              )}

              {result.version === 13 && (
                <div className="flex flex-col gap-1">
                  <span className="label">As ISBN-10</span>
                  <code className="output-area break-all text-[13px]">
                    {result.isbn10 ?? 'no ISBN-10 equivalent (979 prefix)'}
                  </code>
                  {result.isbn10 && <CopyButton value={result.isbn10} label="Copy ISBN-10" size="sm" />}
                </div>
              )}

              {!result.valid && result.digits.length > 0 && (
                <ErrorState title="Check digit mismatch" message={result.message} />
              )}
            </>
          )}
        </>
      }
    />
  )
}
