import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField } from './ui'

type Mode = 'arithmetic' | 'geometric' | 'square' | 'fibonacci' | 'primes'

const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { value: 'arithmetic', label: 'Arithmetic (a + n·d)' },
  { value: 'geometric', label: 'Geometric (a · rⁿ)' },
  { value: 'square', label: 'Square numbers' },
  { value: 'fibonacci', label: 'Fibonacci' },
  { value: 'primes', label: 'Prime numbers' },
]

/** The first 64 primes, used by the prime-number sequence. */
const PRIMES = [
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73,
  79, 83, 89, 97, 101, 103, 107, 109, 113, 127, 131, 137, 139, 149, 151, 157, 163, 167,
  173, 179, 181, 191, 193, 197, 199, 211, 223, 227, 229, 233, 239, 241, 251, 257, 263,
  269, 271, 277, 281, 283, 293, 307, 311,
]

/**
 * Generate numeric sequences.
 *
 * Every mode produces exact integers — the arithmetic and geometric sequences
 * are computed with integer arithmetic where possible so no rounding drift
 * creeps into a long list.
 */
export default function NumberSequenceGeneratorTool(_props: ToolComponentProps) {
  const [mode, setMode] = useState<Mode>('arithmetic')
  const [start, setStart] = useState(1)
  const [step, setStep] = useState(5)
  const [count, setCount] = useState(20)
  const [separator, setSeparator] = useState(', ')
  const [sequence, setSequence] = useState<number[]>([])

  const generate = () => {
    const values: number[] = []
    switch (mode) {
      case 'arithmetic': {
        for (let i = 0; i < count; i++) values.push(start + i * step)
        break
      }
      case 'geometric': {
        let value = start
        for (let i = 0; i < count; i++) {
          values.push(value)
          value *= step
          if (Math.abs(value) > Number.MAX_SAFE_INTEGER) break
        }
        break
      }
      case 'square': {
        for (let i = 0; i < count; i++) {
          const n = start + i
          values.push(n * n)
        }
        break
      }
      case 'fibonacci': {
        let a = start
        let b = 1
        for (let i = 0; i < count; i++) {
          values.push(a)
          const next = a + b
          a = b
          b = next
          if (!Number.isSafeInteger(a)) break
        }
        break
      }
      case 'primes': {
        for (let i = 0; i < count && i < PRIMES.length; i++) values.push(PRIMES[i])
        break
      }
    }
    setSequence(values)
  }

  const reset = () => {
    setMode('arithmetic')
    setStart(1)
    setStep(5)
    setCount(20)
    setSeparator(', ')
    setSequence([])
  }

  const output = sequence.join(separator)

  return (
    <ToolShell
      inputTitle="Sequence"
      outputTitle="Values"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Type"
            htmlFor="nsg-mode"
            value={mode}
            onChange={setMode}
            options={MODE_OPTIONS}
          />

          {mode !== 'primes' && (
            <RangeField
              label={mode === 'square' ? 'First square root' : 'Start value'}
              htmlFor="nsg-start"
              min={mode === 'square' ? 0 : -1000}
              max={1000}
              value={start}
              onChange={setStart}
            />
          )}

          {(mode === 'arithmetic' || mode === 'geometric') && (
            <RangeField
              label={mode === 'geometric' ? 'Ratio' : 'Step'}
              htmlFor="nsg-step"
              min={mode === 'geometric' ? 1 : -100}
              max={100}
              value={step}
              onChange={setStep}
              hint={mode === 'geometric' ? 'Multiply by this number each time.' : 'Add this number each time.'}
            />
          )}

          <RangeField
            label="How many terms"
            htmlFor="nsg-count"
            min={1}
            max={200}
            value={count}
            onChange={setCount}
          />

          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="nsg-sep">
              Separator
            </label>
            <input
              id="nsg-sep"
              className="input font-mono text-[13px]"
              value={separator}
              maxLength={4}
              spellCheck={false}
              onChange={(e) => setSeparator(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <Notice tone="blue">
            The sequences are computed exactly, with integer arithmetic where it applies — so the
            numbers are reproducible and contain no rounding drift.
          </Notice>
        </>
      }
      output={
        <>
          {sequence.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to build the sequence.</p>
          ) : (
            <>
              <pre className="output-area max-h-72 overflow-auto whitespace-pre-wrap break-all">
                {output}
              </pre>

              <StatRow>
                <StatBox label="Terms" value={sequence.length} tone="yellow" />
                <StatBox label="First" value={sequence[0]} tone="blue" />
                <StatBox label="Last" value={sequence[sequence.length - 1]} tone="mint" />
                <StatBox
                  label="Sum"
                  value={sequence.reduce((total, value) => total + value, 0)}
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy sequence" size="sm" />
                <DownloadButton value={output} filename="sequence.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
