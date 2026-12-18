import { useMemo, useState } from 'react'
import { StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  DataTable,
  ListField,
  MathShell,
  Note,
  Working,
  fmt,
  fmtFixed,
  parseNumberList,
} from './ui'

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

interface ListData {
  values: number[]
  invalid: string[]
  error: string | null
}

/** Parse the number list and produce a friendly error for bad tokens. */
function useNumberList(text: string, minCount = 1): ListData {
  return useMemo(() => {
    const { values, invalid } = parseNumberList(text)
    if (values.length === 0) {
      return {
        values,
        invalid,
        error:
          invalid.length > 0
            ? `Could not read "${invalid[0]}" as a number. Use digits, a decimal point and a minus sign.`
            : 'Enter at least one number to work with.',
      }
    }
    if (invalid.length > 0) {
      return {
        values,
        invalid,
        error: `Could not read "${invalid[0]}" as a number — remove it to see the result.`,
      }
    }
    if (values.length < minCount) {
      return { values, invalid, error: `Enter at least ${minCount} numbers.` }
    }
    return { values, invalid, error: null }
  }, [text, minCount])
}

/** Format a list of numbers compactly for the working block. */
function showList(values: number[]): string {
  return values.join(', ')
}

/* ------------------------------------------------------------------ */
/* Average                                                             */
/* ------------------------------------------------------------------ */

function AverageTool() {
  const [text, setText] = useState('12, 15, 23, 28, 34')
  const list = useNumberList(text)

  const result = useMemo(() => {
    if (list.error) return null
    const values = list.values
    const sum = values.reduce((total, value) => total + value, 0)
    const mean = sum / values.length
    const steps: string[] = []
    steps.push(`Add the ${values.length} values together:`)
    steps.push(`Sum = ${showList(values)} = ${fmtFixed(sum, 10).replace(/0+$/, '').replace(/\.$/, '')}`)
    steps.push(`Mean = Sum ÷ count = ${fmtFixed(sum, 10).replace(/0+$/, '').replace(/\.$/, '')} ÷ ${values.length}`)
    steps.push(`Mean = ${fmt(mean, 10)}`)
    const sorted = [...values].sort((a, b) => a - b)
    const report = [
      `Average of ${values.length} values: ${fmt(mean, 10)}`,
      '',
      ...steps,
    ].join('\n')
    return { mean, sum, count: values.length, min: sorted[0], max: sorted[sorted.length - 1], steps, report }
  }, [list])

  return (
    <MathShell
      inputTitle="Numbers"
      outputTitle="Average"
      error={list.error}
      input={
        <>
          <ListField
            label="Values"
            value={text}
            onChange={setText}
            placeholder="12, 15, 23, 28, 34"
            hint="Separate with commas, spaces or new lines."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setText('12, 15, 23, 28, 34')}>
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => setText('2, 4, 4, 4, 5, 5, 7, 9')}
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
              <StatBox label="Average" value={fmt(result.mean, 10)} tone="yellow" />
              <StatBox label="Count" value={result.count} tone="blue" />
              <StatBox label="Sum" value={fmt(result.sum, 10)} tone="mint" />
              <StatBox label="Range" value={`${fmt(result.min ?? 0)} … ${fmt(result.max ?? 0)}`} />
            </StatRow>
            <Note tone="mint">
              The arithmetic mean is the total of the values divided by how many there are.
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
/* Median                                                              */
/* ------------------------------------------------------------------ */

function MedianTool() {
  const [text, setText] = useState('1, 3, 3, 6, 9')
  const list = useNumberList(text)

  const result = useMemo(() => {
    if (list.error) return null
    const sorted = [...list.values].sort((a, b) => a - b)
    const n = sorted.length
    const middle = Math.floor(n / 2)
    const steps: string[] = []
    steps.push(`Sort the ${n} values in ascending order:`)
    steps.push(showList(sorted))
    let median: number
    if (n % 2 === 1) {
      median = sorted[middle]
      steps.push(`There are ${n} values (odd), so the median is the middle one: position ${middle + 1}.`)
      steps.push(`Median = ${fmt(median, 10)}`)
    } else {
      const low = sorted[middle - 1]
      const high = sorted[middle]
      median = (low + high) / 2
      steps.push(`There are ${n} values (even), so the median is the average of the two middle values:`)
      steps.push(`Median = (${fmt(low, 10)} + ${fmt(high, 10)}) ÷ 2 = ${fmt(median, 10)}`)
    }
    const report = [`Median = ${fmt(median, 10)}`, '', ...steps].join('\n')
    return { median, sorted, steps, report, n }
  }, [list])

  return (
    <MathShell
      inputTitle="Numbers"
      outputTitle="Median"
      error={list.error}
      input={
        <>
          <ListField
            label="Values"
            value={text}
            onChange={setText}
            placeholder="1, 3, 3, 6, 9"
            hint="Separate with commas, spaces or new lines."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setText('1, 3, 3, 6, 9')}>
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => setText('7, 2, 9, 4, 4, 10, 5')}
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
              <StatBox label="Median" value={fmt(result.median, 10)} tone="yellow" />
              <StatBox label="Count" value={result.n} tone="blue" />
              <StatBox
                label="Middle position"
                value={result.n % 2 === 1 ? `${Math.floor(result.n / 2) + 1}` : `${result.n / 2} and ${result.n / 2 + 1}`}
                tone="mint"
              />
            </StatRow>
            <div className="border-2 border-ink bg-card p-3">
              <h3 className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
                Sorted values
              </h3>
              <div className="mt-2 overflow-x-auto font-mono text-[13px] leading-relaxed">
                {result.sorted.join(', ')}
              </div>
            </div>
            <Working steps={result.steps} title="Working" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Mode                                                                */
/* ------------------------------------------------------------------ */

function ModeTool() {
  const [text, setText] = useState('2, 4, 4, 4, 5, 5, 7, 9')
  const list = useNumberList(text)

  const result = useMemo(() => {
    if (list.error) return null
    const counts = new Map<number, number>()
    for (const value of list.values) counts.set(value, (counts.get(value) ?? 0) + 1)
    const entries = [...counts.entries()].sort((a, b) => a[0] - b[0])
    // Reduced rather than spread, so a very long list cannot overflow the stack.
    const highest = entries.reduce((max, [, count]) => (count > max ? count : max), 0)
    const modes = entries.filter(([, count]) => count === highest).map(([value]) => value)
    // A single distinct value is still the mode, so "no mode" only applies
    // when several different values all share the same count.
    const noMode = entries.length > 1 && modes.length === entries.length
    const steps: string[] = []
    steps.push('Count how many times each value appears:')
    entries.forEach(([value, count]) => steps.push(`${fmt(value, 10)} appears ${count}×`))
    if (noMode) {
      steps.push('Every value appears the same number of times, so there is no mode.')
    } else if (modes.length > 1) {
      steps.push(
        `The highest count is ${highest}, shared by ${modes.map((m) => fmt(m, 10)).join(' and ')} — the data set is bimodal.`,
      )
    } else {
      steps.push(`The highest count is ${highest}, so the mode is ${fmt(modes[0], 10)}.`)
    }
    const report = [
      noMode
        ? 'No mode (all values appear equally often).'
        : `Mode: ${modes.map((m) => fmt(m, 10)).join(', ')} (${highest}× each)`,
      '',
      ...steps,
    ].join('\n')
    return { modes, entries, highest, noMode, steps, report }
  }, [list])

  return (
    <MathShell
      inputTitle="Numbers"
      outputTitle="Mode"
      error={list.error}
      input={
        <>
          <ListField
            label="Values"
            value={text}
            onChange={setText}
            placeholder="2, 4, 4, 4, 5, 5, 7, 9"
            hint="Separate with commas, spaces or new lines."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setText('2, 4, 4, 4, 5, 5, 7, 9')}>
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => setText('5, 5, 8, 8, 12')}
            >
              Two modes
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox
                label="Mode"
                value={
                  result.noMode ? 'None' : result.modes.map((m) => fmt(m, 10)).join(', ')
                }
                tone="yellow"
              />
              <StatBox label="Highest count" value={result.highest} tone="blue" />
              <StatBox label="Distinct values" value={result.entries.length} tone="mint" />
            </StatRow>
            <DataTable
              head={['Value', 'Times']}
              rows={result.entries.map(([value, count]) => [fmt(value, 10), count])}
            />
            <Working steps={result.steps} title="Working" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Variance & standard deviation                                       */
/* ------------------------------------------------------------------ */

type VarianceMode = 'sample' | 'population'

function VarianceTool() {
  const [text, setText] = useState('2, 4, 4, 4, 5, 5, 7, 9')
  const [kind, setKind] = useState<VarianceMode>('sample')
  const list = useNumberList(text, 2)

  const result = useMemo(() => {
    if (list.error) return null
    const values = list.values
    const n = values.length
    const sum = values.reduce((total, value) => total + value, 0)
    const mean = sum / n
    const squared = values.map((value) => (value - mean) ** 2)
    const sumSquares = squared.reduce((total, value) => total + value, 0)
    const divisor = kind === 'sample' ? n - 1 : n
    const variance = sumSquares / divisor
    const steps: string[] = []
    steps.push(`n = ${n} values, sum = ${fmt(sum, 10)}, so the mean is ${fmt(mean, 10)}.`)
    steps.push('Square each deviation from the mean, then add them up:')
    const shown = values.slice(0, 25)
    shown.forEach((value, index) => {
      steps.push(
        `(${fmt(value, 10)} − ${fmt(mean, 10)})² = ${fmt(squared[index], 10)}`,
      )
    })
    if (values.length > shown.length) {
      steps.push(`… ${values.length - shown.length} more terms in the sum.`)
    }
    steps.push(`Sum of squared deviations = ${fmt(sumSquares, 10)}`)
    steps.push(
      kind === 'sample'
        ? `Sample variance divides by n − 1 = ${divisor} because the values are a sample of a larger population.`
        : `Population variance divides by n = ${divisor} because these are the whole population.`,
    )
    steps.push(`Variance = ${fmt(sumSquares, 10)} ÷ ${divisor} = ${fmt(variance, 10)}`)
    const report = [
      `Variance (${kind}) = ${fmt(variance, 10)}`,
      `Mean = ${fmt(mean, 10)}`,
      `Sum of squared deviations = ${fmt(sumSquares, 10)}`,
      '',
      ...steps,
    ].join('\n')
    return { variance, mean, sumSquares, n, divisor, steps, report }
  }, [list, kind])

  return (
    <MathShell
      inputTitle="Numbers"
      outputTitle="Variance"
      error={list.error}
      settings={
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
            Treat the data as
          </span>
          <Button
            variant={kind === 'sample' ? 'primary' : 'default'}
            onClick={() => setKind('sample')}
          >
            Sample (n − 1)
          </Button>
          <Button
            variant={kind === 'population' ? 'primary' : 'default'}
            onClick={() => setKind('population')}
          >
            Population (n)
          </Button>
        </div>
      }
      input={
        <>
          <ListField
            label="Values"
            value={text}
            onChange={setText}
            placeholder="2, 4, 4, 4, 5, 5, 7, 9"
            hint="Separate with commas, spaces or new lines. At least two values are needed."
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setText('2, 4, 4, 4, 5, 5, 7, 9')
                setKind('sample')
              }}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <div
              className={`border-2 border-ink px-3 py-2 font-display text-sm font-bold ${
                kind === 'sample' ? 'bg-accent-yellow' : 'bg-accent-blue'
              }`}
            >
              {kind === 'sample'
                ? 'Sample variance — divides by n − 1'
                : 'Population variance — divides by n'}
            </div>
            <StatRow>
              <StatBox label="Variance" value={fmt(result.variance, 10)} tone="yellow" />
              <StatBox label="Mean" value={fmt(result.mean, 10)} tone="blue" />
              <StatBox label="Count (n)" value={result.n} tone="mint" />
              <StatBox label="Divisor" value={result.divisor} />
            </StatRow>
            <Note tone="mint">
              {kind === 'sample'
                ? 'Use the sample formula (n − 1) when your numbers are a sample drawn from a larger population.'
                : 'Use the population formula (n) when your numbers are the entire population.'}
            </Note>
            <Working steps={result.steps} title="Working" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

function StandardDeviationTool() {
  const [text, setText] = useState('2, 4, 4, 4, 5, 5, 7, 9')
  const [kind, setKind] = useState<VarianceMode>('sample')
  const list = useNumberList(text, 2)

  const result = useMemo(() => {
    if (list.error) return null
    const values = list.values
    const n = values.length
    const sum = values.reduce((total, value) => total + value, 0)
    const mean = sum / n
    const squared = values.map((value) => (value - mean) ** 2)
    const sumSquares = squared.reduce((total, value) => total + value, 0)
    const divisor = kind === 'sample' ? n - 1 : n
    const variance = sumSquares / divisor
    const stdDev = Math.sqrt(variance)
    const steps: string[] = []
    steps.push(`n = ${n} values, sum = ${fmt(sum, 10)}, so the mean is ${fmt(mean, 10)}.`)
    steps.push('Sum of squared deviations from the mean:')
    const shown = values.slice(0, 25)
    shown.forEach((value, index) => {
      steps.push(`(${fmt(value, 10)} − ${fmt(mean, 10)})² = ${fmt(squared[index], 10)}`)
    })
    if (values.length > shown.length) {
      steps.push(`… ${values.length - shown.length} more terms in the sum.`)
    }
    steps.push(`Sum of squared deviations = ${fmt(sumSquares, 10)}`)
    steps.push(
      kind === 'sample'
        ? `Sample variance = ${fmt(sumSquares, 10)} ÷ (n − 1) = ${fmt(sumSquares, 10)} ÷ ${divisor} = ${fmt(variance, 10)}`
        : `Population variance = ${fmt(sumSquares, 10)} ÷ n = ${fmt(sumSquares, 10)} ÷ ${divisor} = ${fmt(variance, 10)}`,
    )
    steps.push(`Standard deviation = √variance = √${fmt(variance, 10)} = ${fmt(stdDev, 10)}`)
    const report = [
      `Standard deviation (${kind}) = ${fmt(stdDev, 10)}`,
      `Variance (${kind}) = ${fmt(variance, 10)}`,
      '',
      ...steps,
    ].join('\n')
    return { stdDev, variance, mean, n, divisor, steps, report }
  }, [list, kind])

  return (
    <MathShell
      inputTitle="Numbers"
      outputTitle="Standard deviation"
      error={list.error}
      settings={
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
            Treat the data as
          </span>
          <Button
            variant={kind === 'sample' ? 'primary' : 'default'}
            onClick={() => setKind('sample')}
          >
            Sample (n − 1)
          </Button>
          <Button
            variant={kind === 'population' ? 'primary' : 'default'}
            onClick={() => setKind('population')}
          >
            Population (n)
          </Button>
        </div>
      }
      input={
        <>
          <ListField
            label="Values"
            value={text}
            onChange={setText}
            placeholder="2, 4, 4, 4, 5, 5, 7, 9"
            hint="Separate with commas, spaces or new lines. At least two values are needed."
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setText('2, 4, 4, 4, 5, 5, 7, 9')
                setKind('sample')
              }}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <div
              className={`border-2 border-ink px-3 py-2 font-display text-sm font-bold ${
                kind === 'sample' ? 'bg-accent-yellow' : 'bg-accent-blue'
              }`}
            >
              {kind === 'sample'
                ? 'Sample standard deviation — uses n − 1'
                : 'Population standard deviation — uses n'}
            </div>
            <StatRow>
              <StatBox label="Std. deviation" value={fmt(result.stdDev, 10)} tone="yellow" />
              <StatBox label="Variance" value={fmt(result.variance, 10)} tone="blue" />
              <StatBox label="Mean" value={fmt(result.mean, 10)} tone="mint" />
              <StatBox label="Count (n)" value={result.n} />
            </StatRow>
            <Note tone="mint">
              The standard deviation is the square root of the variance — the typical distance of a
              value from the mean.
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

export default function StatisticsTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'average-calculator':
      return <AverageTool />
    case 'median-calculator':
      return <MedianTool />
    case 'mode-calculator':
      return <ModeTool />
    case 'variance-calculator':
      return <VarianceTool />
    case 'standard-deviation-calculator':
      return <StandardDeviationTool />
    default:
      return null
  }
}
