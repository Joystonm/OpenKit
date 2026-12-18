import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatNumber, parseNumber, roundTo } from './format'
import type { ToolComponentProps } from '@/types/tool'

type Mode = 'of' | 'what' | 'change' | 'difference'

const MODES: { id: Mode; label: string; description: string }[] = [
  {
    id: 'of',
    label: 'X% of Y',
    description: 'Find the result of a percentage of a value.',
  },
  {
    id: 'what',
    label: 'X is what % of Y',
    description: 'Find which percentage of a value X represents.',
  },
  {
    id: 'change',
    label: 'Percentage increase / decrease',
    description: 'Apply a percentage change to a value.',
  },
  {
    id: 'difference',
    label: 'Percentage difference',
    description: 'Compare two values as a percentage of their average.',
  },
]

/** Percentage Calculator — the four classic percentage questions in one tool. */
export default function PercentageCalculatorTool(_props: ToolComponentProps) {
  const [mode, setMode] = useState<Mode>('of')
  const [a, setA] = useState<string>('15')
  const [b, setB] = useState<string>('200')

  const result = useMemo(() => {
    const first = parseNumber(a)
    const second = parseNumber(b)
    if (first === null) return { error: 'Enter a valid number for the first value.', data: null }
    if (second === null) return { error: 'Enter a valid number for the second value.', data: null }

    switch (mode) {
      case 'of': {
        const value = (first / 100) * second
        return {
          error: null,
          data: {
            headline: formatNumber(value),
            detail: `${formatNumber(first)}% of ${formatNumber(second)} = ${formatNumber(value)}`,
            extra: `The rest of ${formatNumber(second)} is ${formatNumber(
              second - value,
            )}.`,
            stats: [
              { label: 'Result', value: formatNumber(value), tone: 'yellow' as const },
              {
                label: 'Fraction of the total',
                value: `${formatNumber(first)}%`,
              },
              {
                label: 'Remaining after the percentage',
                value: formatNumber(second - value),
              },
              {
                label: 'Value ÷ percentage',
                value:
                  first === 0 ? '—' : formatNumber(second / (first / 100)),
              },
            ],
          },
        }
      }
      case 'what': {
        if (second === 0) {
          return {
            error: 'The total cannot be zero for this calculation.',
            data: null,
          }
        }
        const value = (first / second) * 100
        return {
          error: null,
          data: {
            headline: `${formatNumber(value)}%`,
            detail: `${formatNumber(first)} is ${formatNumber(value)}% of ${formatNumber(second)}`,
            extra: `${formatNumber(first)} ÷ ${formatNumber(second)} × 100 = ${formatNumber(value)}%`,
            stats: [
              { label: 'Percentage', value: `${formatNumber(value)}%`, tone: 'yellow' as const },
              { label: 'Numerator', value: formatNumber(first) },
              { label: 'Denominator', value: formatNumber(second) },
              {
                label: 'Rounded (2 dp)',
                value: `${roundTo(value, 2)}%`,
              },
            ],
          },
        }
      }
      case 'change': {
        const value = second * (1 + first / 100)
        const isDecrease = first < 0
        return {
          error: null,
          data: {
            headline: formatNumber(value),
            detail: `${formatNumber(second)} ${
              isDecrease ? 'reduced' : 'increased'
            } by ${formatNumber(Math.abs(first))}% = ${formatNumber(value)}`,
            extra: `Change of ${formatNumber(value - second)} (${
              isDecrease ? 'down' : 'up'
            }).`,
            stats: [
              { label: 'New value', value: formatNumber(value), tone: 'yellow' as const },
              {
                label: 'Change',
                value: `${value - second >= 0 ? '+' : ''}${formatNumber(value - second)}`,
              },
              { label: 'Original value', value: formatNumber(second) },
              {
                label: 'Percentage',
                value: `${formatNumber(first)}%`,
              },
            ],
          },
        }
      }
      case 'difference': {
        const difference = Math.abs(second - first)
        const average = (Math.abs(first) + Math.abs(second)) / 2
        if (average === 0) {
          return {
            error: 'Two zero values have no percentage difference.',
            data: null,
          }
        }
        const value = (difference / average) * 100
        return {
          error: null,
          data: {
            headline: `${formatNumber(value)}%`,
            detail: `${formatNumber(difference)} difference, average ${formatNumber(
              average,
            )} → ${formatNumber(value)}%`,
            extra: `Absolute difference: ${formatNumber(difference)}`,
            stats: [
              { label: 'Percentage difference', value: `${formatNumber(value)}%`, tone: 'yellow' as const },
              { label: 'Absolute difference', value: formatNumber(difference) },
              { label: 'Average', value: formatNumber(average) },
              { label: 'Rounded (2 dp)', value: `${roundTo(value, 2)}%` },
            ],
          },
        }
      }
      default:
        return { error: 'Unknown calculation mode.', data: null }
    }
  }, [a, b, mode])

  const active = MODES.find((m) => m.id === mode) ?? MODES[0]

  const firstLabel =
    mode === 'of'
      ? 'Percentage (%)'
      : mode === 'what'
        ? 'Part of the total'
        : mode === 'change'
          ? 'Percentage change (%)'
          : 'First value'

  const secondLabel =
    mode === 'of'
      ? 'Value'
      : mode === 'what'
        ? 'Total'
        : mode === 'change'
          ? 'Original value'
          : 'Second value'

  return (
    <ToolShell
      inputTitle="Values"
      outputTitle="Result"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="pc-mode">
              Calculation
            </label>
            <select
              id="pc-mode"
              className="select"
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
            >
              {MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <p className="hint mt-1">{active.description}</p>
          </div>

          <div>
            <label className="label" htmlFor="pc-a">
              {firstLabel}
            </label>
            <input
              id="pc-a"
              className="input font-mono"
              inputMode="decimal"
              value={a}
              onChange={(e) => setA(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="pc-b">
              {secondLabel}
            </label>
            <input
              id="pc-b"
              className="input font-mono"
              inputMode="decimal"
              value={b}
              onChange={(e) => setB(e.target.value)}
            />
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setMode('of')
              setA('15')
              setB('200')
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {result.error || !result.data ? (
            <ErrorState
              title="Cannot calculate"
              message={result.error ?? 'Something went wrong.'}
              onRetry={() => setA('15')}
            />
          ) : (
            <>
              <StatRow>
                {result.data.stats.map((stat) => (
                  <StatBox
                    key={stat.label}
                    label={stat.label}
                    value={stat.value}
                    tone={stat.tone ?? 'neutral'}
                  />
                ))}
              </StatRow>
              <p className="font-mono text-sm">{result.data.detail}</p>
              <p className="hint">{result.data.extra}</p>
            </>
          )}
        </div>
      }
    />
  )
}
