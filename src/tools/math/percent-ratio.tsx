import { useMemo, useState } from 'react'
import { StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { Field, MathShell, Note, Working, fmt, parseDecimalString } from './ui'

/* ------------------------------------------------------------------ */
/* Percentage increase / decrease                                      */
/* ------------------------------------------------------------------ */

function PercentageTool() {
  const [value, setValue] = useState('200')
  const [percent, setPercent] = useState('15')
  const [direction, setDirection] = useState('increase')

  const parsed = useMemo(() => {
    const base = parseDecimalString(value)
    if (base === null) return { error: 'Enter a starting value (a number, optionally negative).' }
    const rate = parseDecimalString(percent)
    if (rate === null) return { error: 'Enter a percentage (a number such as 15 or 12.5).' }
    return { error: null as string | null, base, rate }
  }, [value, percent])

  const result = useMemo(() => {
    if (parsed.error || parsed.base === undefined || parsed.rate === undefined) return null
    const { base, rate } = parsed
    const isIncrease = direction === 'increase'
    const factor = isIncrease ? 1 + rate / 100 : 1 - rate / 100
    const newValue = base * factor
    const absolute = newValue - base
    const percentChange = base === 0 ? 0 : (absolute / Math.abs(base)) * 100
    const steps: string[] = []
    steps.push(`Formula: ${isIncrease ? 'new = original × (1 + p/100)' : 'new = original × (1 − p/100)'}`)
    steps.push(`p = ${fmt(rate, 10)} so p/100 = ${fmt(rate / 100, 10)}`)
    steps.push(`new = ${fmt(base, 10)} × ${fmt(factor, 10)} = ${fmt(newValue, 10)}`)
    steps.push(
      `Absolute change = new − original = ${fmt(newValue, 10)} − ${fmt(base, 10)} = ${fmt(absolute, 10)}`,
    )
    steps.push(`Percent change = (absolute ÷ |original|) × 100 = ${fmt(percentChange, 10)}%`)
    const reversePercent = newValue === 0 ? 0 : ((base - newValue) / Math.abs(newValue)) * 100
    steps.push(
      `Reversing it: to get from ${fmt(newValue, 10)} back to ${fmt(base, 10)} you need a ${fmt(
        Math.abs(reversePercent),
        10,
      )}% ${reversePercent >= 0 ? 'decrease' : 'increase'}.`,
    )
    const report = [
      `${isIncrease ? 'Increase' : 'Decrease'} of ${fmt(rate, 10)}% on ${fmt(base, 10)}`,
      `New value: ${fmt(newValue, 10)}`,
      `Absolute change: ${fmt(absolute, 10)}`,
      `Percent change: ${fmt(percentChange, 10)}%`,
      '',
      ...steps,
    ].join('\n')
    return {
      base,
      rate,
      newValue,
      absolute,
      percentChange,
      reversePercent,
      isIncrease,
      steps,
      report,
    }
  }, [parsed, direction])

  return (
    <MathShell
      inputTitle="Values"
      outputTitle="Percentage change"
      error={parsed.error}
      settings={
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
            Operation
          </span>
          <Button
            variant={direction === 'increase' ? 'primary' : 'default'}
            onClick={() => setDirection('increase')}
          >
            Percentage increase
          </Button>
          <Button
            variant={direction === 'decrease' ? 'primary' : 'default'}
            onClick={() => setDirection('decrease')}
          >
            Percentage decrease
          </Button>
        </div>
      }
      input={
        <>
          <Field
            label="Starting value"
            value={value}
            onChange={setValue}
            inputMode="decimal"
            placeholder="200"
          />
          <Field
            label="Percentage"
            value={percent}
            onChange={setPercent}
            inputMode="decimal"
            placeholder="15"
            hint="For a decrease of 15%, enter 15 — the direction is set above."
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setValue('200')
                setPercent('15')
                setDirection('increase')
              }}
            >
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setValue('80')
                setPercent('20')
                setDirection('decrease')
              }}
            >
              Example
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox label="New value" value={fmt(result.newValue, 10)} tone="yellow" />
              <StatBox label="Absolute change" value={fmt(result.absolute, 10)} tone="blue" />
              <StatBox label="Percent change" value={`${fmt(result.percentChange, 10)}%`} tone="coral" />
              <StatBox label="Original" value={fmt(result.base, 10)} tone="mint" />
            </StatRow>
            <Note tone="mint">
              {result.isIncrease
                ? 'A percentage increase always produces a larger number than the original.'
                : 'A percentage decrease always produces a smaller number than the original.'}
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
/* Ratio calculator                                                    */
/* ------------------------------------------------------------------ */

type RatioMode = 'simplify' | 'fraction' | 'split' | 'between'

const RATIO_MODES: { value: RatioMode; label: string }[] = [
  { value: 'simplify', label: 'Simplify a:b' },
  { value: 'fraction', label: 'Ratio as a fraction' },
  { value: 'split', label: 'Divide an amount' },
  { value: 'between', label: 'Ratio between two numbers' },
]

interface RatioOutcome {
  steps: string[]
  report: string
  simplifiedA?: number
  simplifiedB?: number
  decimal?: number
  partA?: number
  partB?: number
}

function RatioTool() {
  const [mode, setMode] = useState<RatioMode>('simplify')
  const [a, setA] = useState('12')
  const [b, setB] = useState('18')
  const [total, setTotal] = useState('100')

  const parsed = useMemo(() => {
    const first = parseDecimalString(a)
    if (first === null) return { error: 'Enter a number for the first value.' }
    const second = parseDecimalString(b)
    if (second === null) return { error: 'Enter a number for the second value.' }
    const sum = parseDecimalString(total)
    if (mode === 'split' && sum === null) {
      return { error: 'Enter the total amount you want to divide.' }
    }
    return { error: null as string | null, first, second, sum }
  }, [a, b, total, mode])

  const result = useMemo<{ error: string | null; outcome: RatioOutcome | null }>(() => {
    if (parsed.error || parsed.first === undefined || parsed.second === undefined) {
      return { error: parsed.error, outcome: null }
    }
    const { first, second, sum } = parsed
    const steps: string[] = []

    if (mode === 'between') {
      if (second === 0) {
        return {
          error: 'The second value cannot be zero — a ratio against zero has no finite value.',
          outcome: null,
        }
      }
      const quotient = first / second
      const difference = second - first
      steps.push(
        `The ratio of ${fmt(first, 10)} to ${fmt(second, 10)} is ${fmt(first, 10)} : ${fmt(second, 10)}.`,
      )
      if (first === 0) {
        steps.push('The first value is zero, so the ratio simplifies to 0 : 1.')
      } else {
        steps.push(`Divide both sides by ${fmt(first, 10)}: 1 : ${fmt(second / first, 10)}`)
      }
      steps.push(`As a decimal, ${fmt(first, 10)} ÷ ${fmt(second, 10)} = ${fmt(quotient, 10)}`)
      steps.push(
        `So ${fmt(first, 10)} is ${fmt(quotient * 100, 10)}% of ${fmt(second, 10)}, and the difference is ${fmt(
          difference,
          10,
        )}.`,
      )
      const report = [
        `Ratio ${fmt(first, 10)} : ${fmt(second, 10)} = ${fmt(quotient, 10)} : 1`,
        `Decimal: ${fmt(quotient, 10)}`,
        '',
        ...steps,
      ].join('\n')
      return { error: null, outcome: { steps, report, decimal: quotient } }
    }

    if (mode === 'split') {
      const totalRatio = first + second
      if (totalRatio === 0) {
        return { error: 'The two parts must not add up to zero.', outcome: null }
      }
      const amount = sum ?? 0
      const partA = (amount * first) / totalRatio
      const partB = (amount * second) / totalRatio
      steps.push(`Total ratio = ${fmt(first, 10)} + ${fmt(second, 10)} = ${fmt(totalRatio, 10)} parts`)
      steps.push(`One part = ${fmt(amount, 10)} ÷ ${fmt(totalRatio, 10)} = ${fmt(amount / totalRatio, 10)}`)
      steps.push(`First share = ${fmt(first, 10)} parts × ${fmt(amount / totalRatio, 10)} = ${fmt(partA, 10)}`)
      steps.push(`Second share = ${fmt(second, 10)} parts × ${fmt(amount / totalRatio, 10)} = ${fmt(partB, 10)}`)
      steps.push(`Check: ${fmt(partA, 10)} + ${fmt(partB, 10)} = ${fmt(partA + partB, 10)}`)
      const report = [
        `Share 1: ${fmt(partA, 10)}`,
        `Share 2: ${fmt(partB, 10)}`,
        '',
        ...steps,
      ].join('\n')
      return { error: null, outcome: { steps, report, partA, partB } }
    }

    // simplify and fraction both need a GCD-style reduction.
    if (first === 0 && second === 0) {
      return {
        error: 'A ratio of 0 : 0 is not defined — enter at least one non-zero value.',
        outcome: null,
      }
    }
    const useIntegers = Number.isInteger(first) && Number.isInteger(second)
    let divisor = 1
    if (useIntegers) {
      let x = Math.abs(first)
      let y = Math.abs(second)
      const euclid: string[] = []
      while (y !== 0) {
        const remainder = x % y
        euclid.push(`${x} = ${Math.floor(x / y)} × ${y} + ${remainder}`)
        x = y
        y = remainder
      }
      divisor = x
      steps.push('Find the largest number that divides both values (the GCD):')
      euclid.forEach((line) => steps.push(line))
      steps.push(`GCD = ${divisor}`)
      steps.push(`Divide both sides by ${divisor}: ${fmt(first / divisor, 10)} : ${fmt(second / divisor, 10)}`)
    } else {
      steps.push('The values are not both whole numbers, so the ratio is left as given.')
    }

    const simplifiedA = first / divisor
    const simplifiedB = second / divisor
    const decimal = second === 0 ? 0 : first / second

    if (mode === 'simplify') {
      steps.push(`Simplified ratio: ${fmt(simplifiedA, 10)} : ${fmt(simplifiedB, 10)}`)
      const report = [
        `Simplified ratio: ${fmt(simplifiedA, 10)} : ${fmt(simplifiedB, 10)}`,
        '',
        ...steps,
      ].join('\n')
      return { error: null, outcome: { steps, report, simplifiedA, simplifiedB, decimal } }
    }

    // fraction mode
    if (second === 0) {
      return {
        error: 'A ratio with a zero second value cannot be written as a fraction.',
        outcome: null,
      }
    }
    const fractionText = `${fmt(simplifiedA, 10)}/${fmt(simplifiedB, 10)}`
    steps.push(`Ratio = ${fmt(first, 10)} ÷ ${fmt(second, 10)}`)
    steps.push(`= ${fractionText} as a fraction`)
    steps.push(`= ${fmt(decimal, 10)} as a decimal`)
    steps.push(`= ${fmt(decimal * 100, 10)}%`)
    const report = [
      `${fmt(first, 10)} : ${fmt(second, 10)} = ${fractionText} = ${fmt(decimal, 10)}`,
      '',
      ...steps,
    ].join('\n')
    return { error: null, outcome: { steps, report, simplifiedA, simplifiedB, decimal } }
  }, [parsed, mode])

  return (
    <MathShell
      inputTitle="Ratio"
      outputTitle="Result"
      error={result.error}
      settings={
        <div className="flex flex-wrap gap-2">
          {RATIO_MODES.map((option) => (
            <Button
              key={option.value}
              variant={mode === option.value ? 'primary' : 'default'}
              onClick={() => setMode(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      }
      input={
        <>
          <Field label="First value" value={a} onChange={setA} inputMode="decimal" placeholder="12" />
          <Field label="Second value" value={b} onChange={setB} inputMode="decimal" placeholder="18" />
          {mode === 'split' && (
            <Field
              label="Total amount"
              value={total}
              onChange={setTotal}
              inputMode="decimal"
              placeholder="100"
            />
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setMode('simplify')
                setA('12')
                setB('18')
                setTotal('100')
              }}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        result.outcome ? (
          <>
            <StatRow>
              <StatBox
                label="Simplified"
                value={
                  result.outcome.simplifiedA !== undefined
                    ? `${fmt(result.outcome.simplifiedA, 10)} : ${fmt(result.outcome.simplifiedB ?? 0, 10)}`
                    : '—'
                }
                tone="yellow"
              />
              <StatBox
                label="Decimal"
                value={result.outcome.decimal !== undefined ? fmt(result.outcome.decimal, 10) : '—'}
                tone="blue"
              />
              <StatBox
                label="Share 1"
                value={result.outcome.partA !== undefined ? fmt(result.outcome.partA, 10) : '—'}
                tone="mint"
              />
              <StatBox
                label="Share 2"
                value={result.outcome.partB !== undefined ? fmt(result.outcome.partB, 10) : '—'}
              />
            </StatRow>
            <Note tone="mint">
              A ratio compares two quantities. Dividing both sides by their GCD gives the ratio in
              lowest terms.
            </Note>
            <Working steps={result.outcome.steps} title="Working" />
            <CopyButton value={result.outcome.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function PercentRatioTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'percentage-increase-calculator':
      return <PercentageTool />
    case 'ratio-calculator':
      return <RatioTool />
    default:
      return null
  }
}
