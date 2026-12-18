import { useMemo, useState } from 'react'
import { StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { Field, MathShell, Note, Working, gcdBigInt } from './ui'

/* ------------------------------------------------------------------ */
/* Exact fraction helpers (BigInt throughout)                          */
/* ------------------------------------------------------------------ */

interface DecimalParts {
  negative: boolean
  integerDigits: string
  fractionDigits: string
  exponent: number
}

/** Split a plain decimal string (optionally with an exponent) into its parts. */
export function splitDecimal(text: string): DecimalParts | null {
  const trimmed = text.trim().replace(/,/g, '')
  const match = trimmed.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/)
  if (!match) return null
  const [, sign, intPart = '', fracPart = '', expPart] = match
  if (intPart === '' && fracPart === '') return null
  const exponent = expPart ? Number(expPart) : 0
  if (!Number.isFinite(exponent)) return null
  return {
    negative: sign === '-',
    integerDigits: intPart === '' ? '0' : intPart,
    fractionDigits: fracPart ?? '',
    exponent,
  }
}

/**
 * Convert a decimal string into an exact fraction numerator/denominator,
 * without ever touching floating point.
 */
export function decimalToFractionParts(text: string): {
  numerator: bigint
  denominator: bigint
  places: number
  exponent: number
} | null {
  const parts = splitDecimal(text)
  if (!parts) return null
  const digits = `${parts.integerDigits}${parts.fractionDigits}`.replace(/^0+(?=\d)/, '')
  const scaled = BigInt(digits === '' ? '0' : digits)
  let numerator = parts.negative ? -scaled : scaled
  let denominator = 10n ** BigInt(parts.fractionDigits.length)
  const places = parts.fractionDigits.length

  // Fold any exponent into the fraction: 1.5e3 = 1500/1.
  if (parts.exponent > 0) {
    numerator *= 10n ** BigInt(parts.exponent)
  } else if (parts.exponent < 0) {
    denominator *= 10n ** BigInt(-parts.exponent)
  }

  return { numerator, denominator, places, exponent: parts.exponent }
}

/** Reduce a fraction to lowest terms. */
export function reduceFraction(numerator: bigint, denominator: bigint): {
  numerator: bigint
  denominator: bigint
  gcd: bigint
} {
  const gcd = gcdBigInt(numerator, denominator)
  if (gcd === 0n) return { numerator, denominator, gcd }
  return {
    numerator: numerator / gcd,
    denominator: denominator / gcd,
    gcd,
  }
}

interface DecimalExpansion {
  /** Digits before the repeating part (may be empty). */
  prefix: string
  /** The repeating cycle, or null when the decimal terminates. */
  cycle: string | null
  /** A readable rendering such as "0.1(6)". */
  display: string
  /** The digits after the point, with the cycle repeated once for clarity. */
  sample: string
}

/**
 * Long division with remainder tracking, so a repeating cycle is detected
 * exactly rather than guessed.
 */
export function expandFraction(numerator: bigint, denominator: bigint): DecimalExpansion {
  const negative = numerator < 0n
  const absNumerator = negative ? -numerator : numerator
  const integerPart = absNumerator / denominator
  let remainder = absNumerator % denominator

  if (remainder === 0n) {
    const text = integerPart.toString()
    return {
      prefix: text,
      cycle: null,
      display: negative && text !== '0' ? `-${text}` : text,
      sample: text,
    }
  }

  const digits: string[] = []
  const seen = new Map<bigint, number>()
  let cycleStart = -1
  let guard = 0

  while (remainder !== 0n && guard < 10000) {
    const previous = seen.get(remainder)
    if (previous !== undefined) {
      cycleStart = previous
      break
    }
    seen.set(remainder, digits.length)
    remainder *= 10n
    digits.push((remainder / denominator).toString())
    remainder %= denominator
    guard += 1
  }

  const prefixDigits = cycleStart >= 0 ? digits.slice(0, cycleStart) : digits
  const cycleDigits = cycleStart >= 0 ? digits.slice(cycleStart) : null

  const prefix = `${integerPart.toString()}.${prefixDigits.join('')}`
  const sample = cycleDigits
    ? `${prefixDigits.join('')}${cycleDigits.join('')}${cycleDigits.join('')}`
    : prefixDigits.join('')

  const display = cycleDigits
    ? `${prefix}(${cycleDigits.join('')})`
    : prefix

  // The value is only zero when the numerator is zero, which is handled by the
  // terminating branch above — so the sign always applies here.
  const signed = negative ? `-${display}` : display

  return { prefix, cycle: cycleDigits ? cycleDigits.join('') : null, display: signed, sample }
}

/** Render a BigInt fraction as a readable "a/b" string. */
function fractionText(numerator: bigint, denominator: bigint): string {
  return `${numerator.toString()}/${denominator.toString()}`
}

/* ------------------------------------------------------------------ */
/* Fraction to decimal                                                 */
/* ------------------------------------------------------------------ */

function FractionToDecimalTool() {
  const [value, setValue] = useState('22/7')

  const parsed = useMemo(() => {
    const trimmed = value.trim()
    if (trimmed === '') return { error: 'Enter a fraction such as 22/7.' }
    const match = trimmed.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/)
    if (!match) {
      return {
        error: 'Enter a fraction as "numerator/denominator", for example 22/7 or -3/4.',
      }
    }
    const numerator = BigInt(match[1])
    const denominator = BigInt(match[2])
    if (denominator === 0n) return { error: 'The denominator cannot be zero.' }
    return { error: null as string | null, numerator, denominator }
  }, [value])

  const result = useMemo(() => {
    if (parsed.error || parsed.numerator === undefined || parsed.denominator === undefined) {
      return null
    }
    const { numerator, denominator } = parsed
    const reduced = reduceFraction(numerator, denominator)
    const expansion = expandFraction(reduced.numerator, reduced.denominator)
    const steps: string[] = []
    steps.push(`Fraction: ${fractionText(numerator, denominator)}`)
    if (reduced.gcd > 1n) {
      steps.push(`GCD(${numerator}, ${denominator}) = ${reduced.gcd}`)
      steps.push(
        `Reduce: ${numerator} ÷ ${reduced.gcd} = ${reduced.numerator} and ${denominator} ÷ ${reduced.gcd} = ${reduced.denominator}`,
      )
      steps.push(`Lowest terms: ${fractionText(reduced.numerator, reduced.denominator)}`)
    } else {
      steps.push(`GCD(${numerator}, ${denominator}) = 1, so the fraction is already in lowest terms.`)
    }
    steps.push('Now divide using long division, recording each remainder to spot a repeat:')
    if (expansion.cycle === null) {
      steps.push(`The remainders reach zero, so the decimal terminates: ${expansion.display}`)
    } else {
      steps.push(
        `A remainder repeats, so the decimal is repeating with the cycle "${expansion.cycle}": ${expansion.display}`,
      )
    }
    const report = [
      `${fractionText(reduced.numerator, reduced.denominator)} = ${expansion.display}`,
      expansion.cycle ? `Repeating cycle: ${expansion.cycle}` : 'Terminating decimal',
      '',
      ...steps,
    ].join('\n')
    return { reduced, expansion, steps, report }
  }, [parsed])

  return (
    <MathShell
      inputTitle="Fraction"
      outputTitle="Decimal"
      error={parsed.error}
      input={
        <>
          <Field
            label="Fraction"
            value={value}
            onChange={setValue}
            placeholder="22/7"
            hint="Written as numerator/denominator. Negative numbers are fine."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setValue('22/7')}>
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setValue('1/3')
              }}
            >
              Repeating
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setValue('3/8')
              }}
            >
              Terminating
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox
                label="Decimal"
                value={result.expansion.display}
                tone="yellow"
                hint={result.expansion.cycle ? 'repeating' : 'terminating'}
              />
              <StatBox
                label="Lowest terms"
                value={fractionText(result.reduced.numerator, result.reduced.denominator)}
                tone="blue"
              />
              <StatBox
                label="GCD"
                value={result.reduced.gcd.toString()}
                tone="mint"
              />
              <StatBox
                label="Repeats"
                value={result.expansion.cycle ? 'Yes' : 'No'}
              />
            </StatRow>
            <Note tone="mint">
              {result.expansion.cycle
                ? `The digits "${result.expansion.cycle}" repeat forever — written ${result.expansion.display} in bracket notation.`
                : 'This fraction divides exactly, so its decimal expansion ends.'}
            </Note>
            <Working steps={result.steps} title="Working" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Decimal to fraction                                                 */
/* ------------------------------------------------------------------ */

function DecimalToFractionTool() {
  const [value, setValue] = useState('0.625')

  const parsed = useMemo(() => {
    const trimmed = value.trim()
    if (trimmed === '') return { error: 'Enter a decimal number such as 0.625.' }
    const parts = decimalToFractionParts(trimmed)
    if (!parts) {
      return {
        error: 'Enter a decimal number — digits with an optional decimal point and minus sign.',
      }
    }
    return { error: null as string | null, parts }
  }, [value])

  const result = useMemo(() => {
    if (parsed.error || !parsed.parts) return null
    const { numerator, denominator, places, exponent } = parsed.parts
    const reduced = reduceFraction(numerator, denominator)
    const steps: string[] = []
    steps.push(`Decimal: ${value.trim()}`)
    if (places > 0) {
      steps.push(
        `It has ${places} decimal place${places === 1 ? '' : 's'}, so multiply by 10^${places} to shift the point.`,
      )
    } else {
      steps.push('There are no decimal places, so the value is already a whole number.')
    }
    if (exponent !== 0) {
      steps.push(`The ×10^${exponent} exponent is folded in as well.`)
    }
    steps.push(`${value.trim()} = ${numerator.toString()} / ${denominator.toString()}`)
    steps.push(`GCD(${numerator.toString()}, ${denominator.toString()}) = ${reduced.gcd.toString()}`)
    steps.push(
      `Divide both by ${reduced.gcd.toString()}: ${numerator.toString()} ÷ ${reduced.gcd.toString()} = ${reduced.numerator.toString()}, ${denominator.toString()} ÷ ${reduced.gcd.toString()} = ${reduced.denominator.toString()}`,
    )
    steps.push(`Lowest terms: ${fractionText(reduced.numerator, reduced.denominator)}`)
    const expansion = expandFraction(reduced.numerator, reduced.denominator)
    steps.push(`Check: ${reduced.numerator.toString()} ÷ ${reduced.denominator.toString()} = ${expansion.display}`)
    const report = [
      `${value.trim()} = ${fractionText(reduced.numerator, reduced.denominator)}`,
      '',
      ...steps,
    ].join('\n')
    return { reduced, steps, report, expansion }
  }, [parsed, value])

  return (
    <MathShell
      inputTitle="Decimal"
      outputTitle="Fraction"
      error={parsed.error}
      input={
        <>
          <Field
            label="Decimal number"
            value={value}
            onChange={setValue}
            placeholder="0.625"
            hint="Exact conversion — no floating-point rounding is used."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setValue('0.625')}>
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setValue('0.75')
              }}
            >
              0.75
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setValue('3.14159')
              }}
            >
              3.14159
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox
                label="Fraction"
                value={fractionText(result.reduced.numerator, result.reduced.denominator)}
                tone="yellow"
              />
              <StatBox label="Numerator" value={result.reduced.numerator.toString()} tone="blue" />
              <StatBox label="Denominator" value={result.reduced.denominator.toString()} tone="mint" />
              <StatBox label="GCD removed" value={result.reduced.gcd.toString()} />
            </StatRow>
            <Note tone="mint">
              Every decimal is a fraction: multiply by a power of ten to clear the decimal point, then
              divide by the GCD.
            </Note>
            <Working steps={result.steps} title="Working" />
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

export default function FractionsTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'fraction-to-decimal':
      return <FractionToDecimalTool />
    case 'decimal-to-fraction':
      return <DecimalToFractionTool />
    default:
      return null
  }
}
