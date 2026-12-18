import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'

const ONES = [
  'zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve',
  'thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen',
]
const TENS = ['', '', 'twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion']

/** Spell a number in English words (integers, up to trillions). */
export function numberToWords(value: number): string {
  if (!Number.isFinite(value)) return 'Not a finite number'
  const negative = value < 0
  let n = Math.trunc(Math.abs(value))
  if (n === 0) return negative ? 'negative zero' : 'zero'

  const groups: number[] = []
  while (n > 0) {
    groups.push(n % 1000)
    n = Math.floor(n / 1000)
  }

  const parts: string[] = []
  for (let i = groups.length - 1; i >= 0; i--) {
    const group = groups[i]
    if (group === 0) continue
    const words = underThousand(group)
    if (words) parts.push(`${words}${SCALES[i] ? ' ' + SCALES[i] : ''}`)
  }
  return (negative ? 'negative ' : '') + parts.join(', ')
}

function underThousand(n: number): string {
  const out: string[] = []
  if (n >= 100) {
    out.push(`${ONES[Math.floor(n / 100)]} hundred`)
    n %= 100
    if (n > 0) out.push('and')
  }
  if (n >= 20) {
    out.push(TENS[Math.floor(n / 10)])
    if (n % 10 > 0) out.push(ONES[n % 10])
  } else if (n > 0) {
    out.push(ONES[n])
  }
  return out.join(' ')
}

/** Convert an integer to Roman numerals (1–3999). */
export function toRoman(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > 3999) {
    throw new Error('Roman numerals support whole numbers from 1 to 3999.')
  }
  const table: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ]
  let n = value
  let result = ''
  for (const [num, symbol] of table) {
    while (n >= num) {
      result += symbol
      n -= num
    }
  }
  return result
}

/** Parse a Roman numeral back into an integer. */
export function fromRoman(text: string): number {
  const map: Record<string, number> = {
    I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000,
  }
  const clean = text.trim().toUpperCase()
  if (clean === '') throw new Error('Enter a Roman numeral to convert.')
  if (!/^[IVXLCDM]+$/.test(clean)) {
    throw new Error('That is not a valid Roman numeral.')
  }
  let total = 0
  for (let i = 0; i < clean.length; i++) {
    const current = map[clean[i]]
    const next = map[clean[i + 1]] ?? 0
    if (current < next) total -= current
    else total += current
  }
  if (total < 1 || total > 3999) {
    throw new Error('Roman numerals must represent a number between 1 and 3999.')
  }
  return total
}

function ordinal(n: number): string {
  const abs = Math.abs(n)
  const mod100 = abs % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`
  switch (abs % 10) {
    case 1: return `${n}st`
    case 2: return `${n}nd`
    case 3: return `${n}rd`
    default: return `${n}th`
  }
}

export default function NumberTool({ tool }: ToolComponentProps) {
  const [value, setValue] = useState('1234')
  const [separator, setSeparator] = useState(',')
  const [decimals, setDecimals] = useState(2)

  const { output, error } = useMemo(() => {
    try {
      switch (tool.id) {
        case 'number-to-words': {
          const n = Number(value)
          if (value.trim() === '') return { output: '', error: null }
          if (!Number.isFinite(n)) return { output: '', error: 'Enter a valid number.' }
          if (!Number.isInteger(n)) {
            const whole = Math.trunc(n)
            const frac = Math.abs(n - whole)
            return {
              output: `${numberToWords(whole)} point ${frac
                .toFixed(6)
                .replace(/0+$/, '')
                .split('.')
                .map((d) => numberToWords(Number(d)))
                .join(' ')}`,
              error: null,
            }
          }
          return { output: numberToWords(n), error: null }
        }

        case 'ordinal-number': {
          const n = Number(value)
          if (value.trim() === '') return { output: '', error: null }
          if (!Number.isFinite(n) || !Number.isInteger(n)) {
            return { output: '', error: 'Enter a whole number.' }
          }
          return { output: ordinal(n), error: null }
        }

        case 'roman-numeral-converter': {
          if (value.trim() === '') return { output: '', error: null }
          const n = Number(value)
          if (Number.isFinite(n) && value.trim() !== '') {
            return { output: toRoman(n), error: null }
          }
          return { output: String(fromRoman(value)), error: null }
        }

        case 'number-formatter': {
          const n = Number(value)
          if (value.trim() === '') return { output: '', error: null }
          if (!Number.isFinite(n)) return { output: '', error: 'Enter a valid number.' }
          const fixed = n.toFixed(decimals)
          const [whole, frac] = fixed.split('.')
          const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, separator)
          return { output: frac ? `${grouped}.${frac}` : grouped, error: null }
        }

        case 'number-to-ordinal-text':
        case 'number-to-words-ordinal': {
          const n = Number(value)
          if (value.trim() === '') return { output: '', error: null }
          if (!Number.isFinite(n) || !Number.isInteger(n)) {
            return { output: '', error: 'Enter a whole number.' }
          }
          return { output: `${ordinal(n)} (${numberToWords(n)})`, error: null }
        }

        default:
          return { output: '', error: null }
      }
    } catch (err) {
      return { output: '', error: err instanceof Error ? err.message : 'Conversion failed.' }
    }
  }, [tool.id, value, separator, decimals])

  const isRoman = tool.id === 'roman-numeral-converter'
  const directionHint = isRoman
    ? 'Enter a number (e.g. 2024) or a Roman numeral (e.g. MMXXIV).'
    : 'Enter a number.'

  return (
    <ToolShell
      inputTitle="Input"
      outputTitle="Result"
      input={
        <>
          <ToolInput
            label="Number"
            value={value}
            onChange={setValue}
            placeholder="1234"
            hint={directionHint}
          />

          {tool.id === 'number-formatter' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="sep">
                  Thousands separator
                </label>
                <select
                  id="sep"
                  className="select"
                  value={separator}
                  onChange={(e) => setSeparator(e.target.value)}
                >
                  <option value=",">Comma (1,234)</option>
                  <option value=".">Dot (1.234)</option>
                  <option value=" ">Space (1 234)</option>
                  <option value="'_">Underscore (1_234)</option>
                  <option value="">None (1234)</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="dec">
                  Decimal places
                </label>
                <input
                  id="dec"
                  type="number"
                  min={0}
                  max={10}
                  className="input"
                  value={decimals}
                  onChange={(e) => setDecimals(Math.max(0, Math.min(10, Number(e.target.value) || 0)))}
                />
              </div>
            </div>
          )}

          <Button variant="primary" onClick={() => setValue('')}>
            Clear
          </Button>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          <ToolOutput
            value={output}
            downloadName="result.txt"
            emptyMessage="Result appears here."
          />
        </>
      }
    />
  )
}
