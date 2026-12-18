import { useMemo, useState } from 'react'
import { StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { Field, MathShell, Note, Segmented, Working, parseIntegerString } from './ui'

/* ------------------------------------------------------------------ */
/* Cryptographic uniform sampling                                       */
/* ------------------------------------------------------------------ */

/**
 * Draw a uniformly distributed BigInt in [0, limit).
 *
 * `crypto.getRandomValues` gives uniform bytes, but taking them modulo the
 * limit would bias the low values. Instead the whole space of `bytes * 8` bits
 * is used and the out-of-range tail is rejected and redrawn, which keeps the
 * distribution exactly uniform.
 */
export function randomBigIntBelow(limit: bigint): bigint {
  if (limit <= 1n) return 0n
  const bits = limit.toString(2).length
  const bytes = Math.ceil(bits / 8)
  const space = 1n << BigInt(bytes * 8)
  const usable = space - (space % limit)
  const buffer = new Uint8Array(bytes)
  for (;;) {
    crypto.getRandomValues(buffer)
    let value = 0n
    for (let index = 0; index < buffer.length; index += 1) {
      value = (value << 8n) | BigInt(buffer[index] as number)
    }
    if (value < usable) return value % limit
  }
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

const MAX_COUNT = 1000

interface Generation {
  numbers: number[]
  unique: boolean
  truncated: boolean
  requested: number
  possible: number
  steps: string[]
  report: string
}

function RandomIntegerTool() {
  const [minText, setMinText] = useState('1')
  const [maxText, setMaxText] = useState('100')
  const [countText, setCountText] = useState('10')
  const [allowRepeats, setAllowRepeats] = useState('yes')
  const [generation, setGeneration] = useState<Generation | null>(null)

  const parsed = useMemo(() => {
    const min = parseIntegerString(minText)
    const max = parseIntegerString(maxText)
    const count = parseIntegerString(countText)

    if (min === null) return { error: 'Enter a whole number for the minimum.', min: 0, max: 0, count: 0 }
    if (max === null) return { error: 'Enter a whole number for the maximum.', min: 0, max: 0, count: 0 }
    if (count === null) return { error: 'Enter a whole number for the count.', min: 0, max: 0, count: 0 }
    if (min > max) {
      return { error: `The minimum (${min}) is larger than the maximum (${max}).`, min, max, count }
    }
    if (count < 1) return { error: 'The count must be at least 1.', min, max, count }
    if (count > MAX_COUNT) {
      return {
        error: `Generate at most ${MAX_COUNT} numbers at a time so the page stays readable.`,
        min,
        max,
        count,
      }
    }
    return { error: null, min, max, count }
  }, [minText, maxText, countText])

  const generate = () => {
    if (parsed.error) return
    const { min, max, count } = parsed
    const range = BigInt(max) - BigInt(min) + 1n
    const possible = Number(range)
    const repeats = allowRepeats === 'yes'
    const steps: string[] = []

    steps.push(`Range: ${min} to ${max} inclusive — ${possible.toLocaleString()} possible value(s).`)
    steps.push(`Source: crypto.getRandomValues(), the browser’s cryptographically secure random source.`)
    steps.push(
      'Uniformity: each draw takes a random bit string and rejects the out-of-range tail instead of taking a remainder, so no value is favoured.',
    )

    const numbers: number[] = []

    if (repeats) {
      steps.push(`Mode: repeats allowed, so ${count} independent draws are taken.`)
      for (let index = 0; index < count; index += 1) {
        const offset = randomBigIntBelow(range)
        numbers.push(min + Number(offset))
      }
      steps.push('Each draw is independent, so the same value can appear more than once.')
    } else {
      const wanted = Math.min(count, possible)
      steps.push(`Mode: no repeats, so every value may appear at most once.`)
      if (wanted < count) {
        steps.push(
          `Only ${possible.toLocaleString()} distinct value(s) exist in this range, so ${wanted} unique number(s) are generated instead of ${count}.`,
        )
      }
      const chosen = new Set<bigint>()
      const offsets: bigint[] = []
      // Sample without replacement by rejection: redraw until the offset is new.
      while (chosen.size < wanted) {
        const offset = randomBigIntBelow(range)
        if (chosen.has(offset)) continue
        chosen.add(offset)
        offsets.push(offset)
      }
      offsets.forEach((offset) => numbers.push(min + Number(offset)))
      steps.push(`Drawn ${wanted} distinct offset(s) from 0 to ${range - 1n} and added ${min}.`)
    }

    const report = numbers.join(', ')
    const truncated = !repeats && count > possible

    setGeneration({
      numbers,
      unique: !repeats,
      truncated,
      requested: count,
      possible,
      steps,
      report,
    })
  }

  const reset = () => {
    setMinText('1')
    setMaxText('100')
    setCountText('10')
    setAllowRepeats('yes')
    setGeneration(null)
  }

  const generationNumber = generation
  const sorted = useMemo(
    () => (generationNumber ? [...generationNumber.numbers].sort((a, b) => a - b) : []),
    [generationNumber],
  )

  const summary = useMemo(() => {
    if (!generationNumber || generationNumber.numbers.length === 0) return null
    const total = generationNumber.numbers.reduce((sum, value) => sum + value, 0)
    const mean = total / generationNumber.numbers.length
    const variance =
      generationNumber.numbers.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
      generationNumber.numbers.length
    const distinct = new Set(generationNumber.numbers).size
    return { total, mean, standardDeviation: Math.sqrt(variance), distinct }
  }, [generationNumber])

  return (
    <MathShell
      inputTitle="Range"
      outputTitle="Random numbers"
      error={parsed.error}
      settings={
        <Segmented
          label="Repeats"
          value={allowRepeats}
          onChange={setAllowRepeats}
          options={[
            { value: 'yes', label: 'Allow repeats' },
            { value: 'no', label: 'No repeats' },
          ]}
          hint="With no repeats, each value is drawn at most once."
        />
      }
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field
              label="Minimum"
              value={minText}
              onChange={setMinText}
              inputMode="numeric"
              placeholder="1"
            />
            <Field
              label="Maximum"
              value={maxText}
              onChange={setMaxText}
              inputMode="numeric"
              placeholder="100"
            />
            <Field
              label="How many"
              value={countText}
              onChange={setCountText}
              inputMode="numeric"
              placeholder="10"
              hint={`Up to ${MAX_COUNT} at a time.`}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate} disabled={parsed.error !== null}>
              Generate
            </Button>
            <Button variant="secondary" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        generationNumber ? (
          <>
            <StatRow>
              <StatBox label="Numbers" value={generationNumber.numbers.length} tone="yellow" />
              <StatBox label="Distinct" value={summary ? summary.distinct : 0} tone="blue" />
              <StatBox
                label="Mean"
                value={summary ? summary.mean.toFixed(2) : '0'}
                tone="mint"
              />
              <StatBox
                label="Std. deviation"
                value={summary ? summary.standardDeviation.toFixed(2) : '0'}
              />
              <StatBox label="Possible values" value={generationNumber.possible.toLocaleString()} />
            </StatRow>

            <div className="border-2 border-ink bg-card p-3">
              <h3 className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
                Generated numbers
              </h3>
              <div className="mt-2 max-h-64 overflow-y-auto">
                <div className="flex flex-wrap gap-1.5">
                  {generationNumber.numbers.map((value, index) => (
                    <span
                      key={`${value}-${index}`}
                      className="border-2 border-ink bg-accent-yellow px-2 py-0.5 font-mono text-[13px]"
                    >
                      {value}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-2 border-ink bg-card p-3">
              <h3 className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
                Sorted
              </h3>
              <p className="mt-2 max-h-32 overflow-y-auto break-words font-mono text-[13px]">
                {sorted.join(', ')}
              </p>
            </div>

            <Note tone={generationNumber.truncated ? 'coral' : 'mint'}>
              {generationNumber.truncated
                ? `The range only holds ${generationNumber.possible.toLocaleString()} distinct value(s), so that many unique numbers were produced instead of ${generationNumber.requested}.`
                : generationNumber.unique
                  ? 'Every number is unique — duplicates were discarded and redrawn.'
                  : 'Repeats are allowed, so values may appear more than once.'}
            </Note>

            <Working steps={generationNumber.steps} title="How these were drawn" />

            <div className="flex flex-wrap gap-2">
              <CopyButton value={generationNumber.report} label="Copy numbers" />
              <DownloadButton
                value={generationNumber.report}
                filename="random-integers.txt"
                mime="text/plain"
                label="Download"
              />
            </div>
          </>
        ) : (
          <p className="hint">
            Set a range and press <strong>Generate</strong> to draw numbers.
          </p>
        )
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function RandomTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'random-integer-generator':
      return <RandomIntegerTool />
    default:
      return null
  }
}
