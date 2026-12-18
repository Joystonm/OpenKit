import { useCallback, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import { parseNumber } from './format'
import type { ToolComponentProps } from '@/types/tool'

/**
 * A cryptographically secure random integer in [min, max].
 *
 * Values are drawn with rejection sampling so the distribution stays uniform.
 * Ranges wider than 2^32 are handled by drawing 53 random bits instead.
 */
function secureRandomInt(min: number, max: number): number {
  const range = max - min + 1
  if (!Number.isFinite(range) || range <= 0) return min
  if (range === 1) return min

  if (range <= 0x100000000) {
    const limit = Math.floor(0x100000000 / range) * range
    const buffer = new Uint32Array(1)
    let value = 0
    do {
      crypto.getRandomValues(buffer)
      value = buffer[0]
    } while (value >= limit)
    return min + (value % range)
  }

  // Wider than a 32-bit word: draw 53 random bits and reject the tail.
  const limit = 2 ** 53
  const cap = Math.floor(limit / range) * range
  const buffer = new Uint32Array(2)
  let value = 0
  do {
    crypto.getRandomValues(buffer)
    // 21 high bits from the first word, 32 from the second.
    value = buffer[0] * 2 ** 21 + (buffer[1] >>> 11)
  } while (value >= cap)
  return min + (value % range)
}

/** Random Number Generator — a random range with a count, duplicates and sorting. */
export default function RandomNumberGeneratorTool(_props: ToolComponentProps) {
  const [min, setMin] = useState<string>('1')
  const [max, setMax] = useState<string>('100')
  const [count, setCount] = useState<string>('10')
  const [allowDuplicates, setAllowDuplicates] = useState(true)
  const [sortOutput, setSortOutput] = useState(false)
  const [values, setValues] = useState<number[]>([])
  const [error, setError] = useState<string | null>(null)

  const generate = useCallback(() => {
    const minParsed = parseNumber(min)
    const maxParsed = parseNumber(max)
    const countValue = parseNumber(count)

    if (minParsed === null || maxParsed === null) {
      setError('Enter valid minimum and maximum numbers.')
      return
    }
    if (minParsed > maxParsed) {
      setError('The minimum cannot be greater than the maximum.')
      return
    }
    if (countValue === null || countValue < 1) {
      setError('The number of values must be at least 1.')
      return
    }
    const total = Math.floor(countValue)
    if (total > 10_000) {
      setError('Generating more than 10,000 values at once is not supported.')
      return
    }

    // The generator works on whole numbers, so the bounds are rounded.
    const minValue = Math.round(minParsed)
    const maxValue = Math.round(maxParsed)
    const range = maxValue - minValue + 1
    if (range <= 0) {
      setError('The minimum and maximum must be different whole numbers.')
      return
    }

    const results: number[] = []
    if (allowDuplicates || range >= total) {
      for (let i = 0; i < total; i += 1) {
        results.push(secureRandomInt(minValue, maxValue))
      }
    } else {
      // Unique values: keep drawing until every value is distinct. This
      // stays fast even for a huge range, unlike building the whole pool.
      const seen = new Set<number>()
      let guard = 0
      const maxAttempts = total * 100 + 1000
      while (seen.size < total && guard < maxAttempts) {
        seen.add(secureRandomInt(minValue, maxValue))
        guard += 1
      }
      if (seen.size < total) {
        setError('There are not enough distinct values in that range.')
        return
      }
      results.push(...seen)
    }

    if (sortOutput) results.sort((a, b) => a - b)
    setValues(results)
    setError(null)
  }, [allowDuplicates, count, max, min, sortOutput])

  const outputText = useMemo(
    () => values.map((v) => formatValue(v)).join('\n'),
    [values],
  )

  const summary = useMemo(() => {
    if (values.length === 0) return null
    const sum = values.reduce((acc, v) => acc + v, 0)
    const average = sum / values.length
    const unique = new Set(values).size
    return { sum, average, unique, min: Math.min(...values), max: Math.max(...values) }
  }, [values])

  return (
    <ToolShell
      inputTitle="Range"
      outputTitle="Results"
      input={
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="rng-min">
                Minimum
              </label>
              <input
                id="rng-min"
                className="input font-mono"
                inputMode="decimal"
                value={min}
                onChange={(e) => setMin(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="rng-max">
                Maximum
              </label>
              <input
                id="rng-max"
                className="input font-mono"
                inputMode="decimal"
                value={max}
                onChange={(e) => setMax(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="rng-count">
              How many
            </label>
            <input
              id="rng-count"
              className="input font-mono"
              inputMode="numeric"
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm" htmlFor="rng-dupes">
              <input
                id="rng-dupes"
                type="checkbox"
                className="h-4 w-4 accent-[rgb(var(--c-ink))]"
                checked={allowDuplicates}
                onChange={(e) => setAllowDuplicates(e.target.checked)}
              />
              Allow duplicates
            </label>
            <label className="flex items-center gap-2 text-sm" htmlFor="rng-sort">
              <input
                id="rng-sort"
                type="checkbox"
                className="h-4 w-4 accent-[rgb(var(--c-ink))]"
                checked={sortOutput}
                onChange={(e) => setSortOutput(e.target.checked)}
              />
              Sort output ascending
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setMin('1')
                setMax('100')
                setCount('10')
                setAllowDuplicates(true)
                setSortOutput(false)
                setValues([])
                setError(null)
              }}
            >
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {error ? (
            <ErrorState
              title="Cannot generate numbers"
              message={error}
              onRetry={generate}
            />
          ) : values.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Press Generate to roll some numbers.
            </div>
          ) : (
            <>
              <StatRow>
                <StatBox label="Values" tone="yellow" value={values.length} />
                <StatBox label="Unique" value={summary?.unique ?? 0} />
                <StatBox
                  label="Average"
                  tone="mint"
                  value={formatValue(summary?.average ?? 0)}
                />
                <StatBox
                  label="Range"
                  tone="coral"
                  value={`${formatValue(summary?.min ?? 0)} – ${formatValue(summary?.max ?? 0)}`}
                />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={outputText} label="Copy values" size="sm" />
                <span className="hint">
                  Sum: {formatValue(summary?.sum ?? 0)}
                </span>
              </div>

              <pre className="output-area max-h-[420px] overflow-auto whitespace-pre-wrap break-words">
                {outputText}
              </pre>
              <p className="hint">
                Generated with the browser&apos;s cryptographic random source
                (crypto.getRandomValues).
              </p>
            </>
          )}
        </div>
      }
    />
  )
}

function formatValue(value: number): string {
  if (Number.isInteger(value)) return String(value)
  return String(Math.round(value * 1e6) / 1e6)
}
