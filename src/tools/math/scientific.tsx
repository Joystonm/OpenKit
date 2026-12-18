import { useMemo, useState } from 'react'
import { StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { Field, MathShell, Note, Working, fmt } from './ui'

/* ------------------------------------------------------------------ */
/* Scientific notation helpers                                         */
/* ------------------------------------------------------------------ */

interface Normalised {
  /** The mantissa, 1 ≤ |a| < 10. */
  mantissa: number
  /** The exponent n so the value is a × 10ⁿ. */
  exponent: number
  negative: boolean
  isZero: boolean
  /** The significant digits, without the decimal point. */
  digits: string
  /** How many digits sit after the decimal point in the input. */
  places: number
}

/**
 * Normalise a decimal string into scientific form using string manipulation
 * so no floating-point rounding creeps into the digits.
 *
 * The value of a decimal with digits D (leading zeros removed) and `places`
 * decimal digits is D × 10^(exponent − places). Writing that as a × 10ⁿ with
 * a single digit before the point gives n = exponent − places + len(D) − 1.
 */
export function toScientific(text: string): Normalised | null {
  const trimmed = text.trim().replace(/,/g, '')
  const match = trimmed.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/)
  if (!match) return null
  const sign = match[1] ?? ''
  const integerPart = match[2] ?? ''
  const fractionPart = match[3] ?? ''
  const exponentPart = match[4]
  if (integerPart === '' && fractionPart === '') return null

  const exponent = exponentPart ? Number(exponentPart) : 0
  if (!Number.isFinite(exponent)) return null

  const allDigits = `${integerPart}${fractionPart}`
  let leadingZeros = 0
  while (leadingZeros < allDigits.length && allDigits[leadingZeros] === '0') {
    leadingZeros += 1
  }
  const digits = allDigits.slice(leadingZeros)
  const places = fractionPart.length

  if (digits === '') {
    return { mantissa: 0, exponent: 0, negative: sign === '-', isZero: true, digits: '0', places }
  }

  const length = digits.length
  const mantissaMagnitude = Number(digits) / 10 ** (length - 1)
  const adjustedExponent = exponent - places + length - 1

  return {
    mantissa: sign === '-' ? -mantissaMagnitude : mantissaMagnitude,
    exponent: adjustedExponent,
    negative: sign === '-',
    isZero: false,
    digits,
    places,
  }
}

/** Render a mantissa and exponent as "a × 10ⁿ". */
export function scientificText(mantissa: number, exponent: number): string {
  return `${fmt(mantissa, 12)} × 10^${exponent}`
}

/** Superscript digits for the exponent. */
function superscript(value: number): string {
  const map: Record<string, string> = {
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
    '8': '⁸',
    '9': '⁹',
    '-': '⁻',
  }
  return String(value)
    .split('')
    .map((character) => map[character] ?? character)
    .join('')
}

/**
 * Convert "a × 10^n" back into a plain decimal string by shifting the point.
 *
 * The mantissa's digits D (leading zeros removed) sit with the point after
 * p digits, so the value is D × 10^(p − len(D) + n).
 */
export function fromScientific(mantissaText: string, exponent: number): {
  decimal: string
  steps: string[]
} | null {
  const trimmed = mantissaText.trim()
  const match = trimmed.match(/^([+-]?)(\d*)(?:\.(\d*))?$/)
  if (!match) return null
  const sign = match[1] ?? ''
  const integerPart = match[2] ?? ''
  const fractionPart = match[3] ?? ''
  if (integerPart === '' && fractionPart === '') return null

  const allDigits = `${integerPart}${fractionPart}`
  let leadingZeros = 0
  while (leadingZeros < allDigits.length && allDigits[leadingZeros] === '0') {
    leadingZeros += 1
  }
  const digits = allDigits.slice(leadingZeros)

  if (digits === '') {
    return { decimal: '0', steps: ['The mantissa is zero, so the whole value is 0.'] }
  }

  const length = digits.length
  // Where the decimal point sits within the digit string.
  const pointAfter = integerPart.length - leadingZeros
  const finalPoint = pointAfter + exponent

  const steps: string[] = []
  steps.push(`Mantissa digits: ${digits} (the point sits after ${pointAfter} of them).`)
  steps.push(`Multiplying by 10^${exponent} moves the point ${exponent} place(s) to the right.`)
  steps.push(`The point now sits after ${finalPoint} digit(s).`)

  let decimal: string
  if (finalPoint <= 0) {
    decimal = `0.${'0'.repeat(-finalPoint)}${digits}`
    steps.push(`That needs ${-finalPoint} zero(s) after the point.`)
  } else if (finalPoint >= length) {
    decimal = `${digits}${'0'.repeat(finalPoint - length)}`
    steps.push(`That needs ${finalPoint - length} trailing zero(s).`)
  } else {
    decimal = `${digits.slice(0, finalPoint)}.${digits.slice(finalPoint)}`
  }
  if (sign === '-') decimal = `-${decimal}`

  return { decimal, steps }
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

type SciMode = 'to-scientific' | 'from-scientific'

interface ParsedInput {
  error: string | null
  normalised: Normalised | null
  exponentValue: number
  converted: { decimal: string; steps: string[] } | null
}

function ScientificConverter() {
  const [mode, setMode] = useState<SciMode>('to-scientific')
  const [value, setValue] = useState('1234.56')
  const [mantissa, setMantissa] = useState('1.23456')
  const [exponent, setExponent] = useState('3')

  const parsed = useMemo<ParsedInput>(() => {
    if (mode === 'to-scientific') {
      const normalised = toScientific(value)
      if (!normalised) {
        return {
          error: 'Enter a decimal number such as 1234.56 or 0.0012.',
          normalised: null,
          exponentValue: 0,
          converted: null,
        }
      }
      return { error: null, normalised, exponentValue: 0, converted: null }
    }
    const exponentValue = Number(exponent.trim())
    if (!Number.isInteger(exponentValue)) {
      return {
        error: 'Enter a whole number for the exponent.',
        normalised: null,
        exponentValue: 0,
        converted: null,
      }
    }
    const converted = fromScientific(mantissa, exponentValue)
    if (!converted) {
      return {
        error: 'Enter a mantissa such as 1.23456.',
        normalised: null,
        exponentValue,
        converted: null,
      }
    }
    return { error: null, normalised: null, exponentValue, converted }
  }, [mode, value, mantissa, exponent])

  const result = useMemo(() => {
    if (parsed.error) return null

    if (mode === 'to-scientific') {
      const normalised = parsed.normalised
      if (!normalised) return null
      const steps: string[] = []
      if (normalised.isZero) {
        steps.push('The value is zero, so it is written as 0 × 10⁰.')
        const report = ['0 × 10^0', '', ...steps].join('\n')
        return {
          report,
          steps,
          mantissa: 0,
          exponent: 0,
          engineeringMantissa: 0,
          engineeringExponent: 0,
        }
      }
      steps.push(`Write the number without its decimal point: ${normalised.digits}`)
      steps.push(
        `Move the decimal point so only one digit sits before it: ${normalised.digits.slice(0, 1)}.${normalised.digits.slice(1) || '0'}`,
      )
      steps.push(`Counting how many places the point moved gives the exponent: ${normalised.exponent}`)
      steps.push(`So ${value.trim()} = ${scientificText(normalised.mantissa, normalised.exponent)}`)

      const engineeringExponent = Math.floor(normalised.exponent / 3) * 3
      const engineeringMantissa =
        normalised.mantissa * 10 ** (normalised.exponent - engineeringExponent)
      steps.push(
        `Engineering notation keeps the exponent a multiple of 3: ${scientificText(engineeringMantissa, engineeringExponent)}`,
      )

      const report = [
        `Scientific: ${scientificText(normalised.mantissa, normalised.exponent)}`,
        `Engineering: ${scientificText(engineeringMantissa, engineeringExponent)}`,
        '',
        ...steps,
      ].join('\n')
      return {
        report,
        steps,
        mantissa: normalised.mantissa,
        exponent: normalised.exponent,
        engineeringMantissa,
        engineeringExponent,
      }
    }

    const converted = parsed.converted
    if (!converted) return null
    const steps = [...converted.steps]
    steps.push(`So ${mantissa.trim()} × 10^${parsed.exponentValue} = ${converted.decimal}`)
    const report = [
      `${mantissa.trim()} × 10^${parsed.exponentValue} = ${converted.decimal}`,
      '',
      ...steps,
    ].join('\n')
    return {
      report,
      steps,
      mantissa: Number(mantissa),
      exponent: parsed.exponentValue,
      engineeringMantissa: Number(mantissa),
      engineeringExponent: parsed.exponentValue,
    }
  }, [parsed, mode, value, mantissa])

  return (
    <MathShell
      inputTitle="Number"
      outputTitle="Notation"
      error={parsed.error}
      settings={
        <div className="flex flex-wrap gap-2">
          <Button
            variant={mode === 'to-scientific' ? 'primary' : 'default'}
            onClick={() => setMode('to-scientific')}
          >
            Decimal → scientific
          </Button>
          <Button
            variant={mode === 'from-scientific' ? 'primary' : 'default'}
            onClick={() => setMode('from-scientific')}
          >
            Scientific → decimal
          </Button>
        </div>
      }
      input={
        mode === 'to-scientific' ? (
          <>
            <Field
              label="Decimal number"
              value={value}
              onChange={setValue}
              inputMode="decimal"
              placeholder="1234.56"
              hint="An exponent in the input (like 1.5e3) is understood."
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => {
                  setMode('to-scientific')
                  setValue('1234.56')
                }}
              >
                Reset
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setValue('0.000125')
                }}
              >
                Small number
              </Button>
            </div>
          </>
        ) : (
          <>
            <Field
              label="Mantissa (a)"
              value={mantissa}
              onChange={setMantissa}
              inputMode="decimal"
              placeholder="1.23456"
            />
            <Field
              label="Exponent (n)"
              value={exponent}
              onChange={setExponent}
              inputMode="numeric"
              placeholder="3"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => {
                  setMode('from-scientific')
                  setMantissa('1.23456')
                  setExponent('3')
                }}
              >
                Reset
              </Button>
            </div>
          </>
        )
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox label="Mantissa (a)" value={fmt(result.mantissa, 12)} tone="yellow" />
              <StatBox label="Exponent (n)" value={result.exponent} tone="blue" />
              <StatBox
                label="Scientific"
                value={`${fmt(result.mantissa, 12)} × 10${superscript(result.exponent)}`}
                tone="mint"
              />
              <StatBox
                label="Engineering"
                value={`${fmt(result.engineeringMantissa, 12)} × 10${superscript(result.engineeringExponent)}`}
              />
            </StatRow>
            <Note tone="mint">
              Scientific notation puts one digit before the decimal point. Engineering notation keeps
              the exponent a multiple of three so the units line up with milli, kilo, mega and so on.
            </Note>
            <Working steps={result.steps} title="Normalising" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function ScientificTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'scientific-notation-converter':
      return <ScientificConverter />
    default:
      return null
  }
}
