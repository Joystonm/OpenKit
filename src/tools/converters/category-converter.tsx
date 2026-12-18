import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  convertUnit,
  findCategory,
  unitLabel,
  type UnitCategory,
} from '../utilities/units'
import { formatNumber, parseNumber } from '../utilities/format'
import type { ToolComponentProps } from '@/types/tool'

interface ConverterConfig {
  categoryId: string
  title: string
  defaultFrom: string
  defaultTo: string
  /** Pairs of unit ids shown in the quick-reference table. */
  references: [string, string][]
}

const CONFIG: Record<string, ConverterConfig> = {
  'length-converter': {
    categoryId: 'length',
    title: 'Length converter',
    defaultFrom: 'm',
    defaultTo: 'ft',
    references: [
      ['m', 'ft'],
      ['km', 'mi'],
      ['in', 'cm'],
      ['yd', 'm'],
      ['ft', 'in'],
      ['mi', 'km'],
    ],
  },
  'weight-converter': {
    categoryId: 'mass',
    title: 'Weight converter',
    defaultFrom: 'kg',
    defaultTo: 'lb',
    references: [
      ['kg', 'lb'],
      ['lb', 'oz'],
      ['st', 'kg'],
      ['g', 'oz'],
      ['ton_us', 'kg'],
      ['kg', 'g'],
    ],
  },
  'temperature-converter': {
    categoryId: 'temperature',
    title: 'Temperature converter',
    defaultFrom: 'c',
    defaultTo: 'f',
    references: [
      ['c', 'f'],
      ['f', 'c'],
      ['c', 'k'],
      ['k', 'c'],
      ['f', 'k'],
      ['re', 'c'],
    ],
  },
  'volume-converter': {
    categoryId: 'volume',
    title: 'Volume converter',
    defaultFrom: 'l',
    defaultTo: 'gal_us',
    references: [
      ['l', 'gal_us'],
      ['gal_us', 'l'],
      ['m3', 'l'],
      ['floz_us', 'ml'],
      ['cup_us', 'ml'],
      ['gal_uk', 'l'],
    ],
  },
  'speed-converter': {
    categoryId: 'speed',
    title: 'Speed converter',
    defaultFrom: 'kmh',
    defaultTo: 'mph',
    references: [
      ['kmh', 'mph'],
      ['mph', 'kmh'],
      ['ms', 'kmh'],
      ['kn', 'kmh'],
      ['fps', 'ms'],
      ['kmh', 'ms'],
    ],
  },
  'data-size-converter': {
    categoryId: 'data',
    title: 'Data size converter',
    defaultFrom: 'mb',
    defaultTo: 'mib',
    references: [
      ['mb', 'mib'],
      ['gb', 'gib'],
      ['tb', 'tib'],
      ['byte', 'bit'],
      ['mb', 'byte'],
      ['gb', 'byte'],
    ],
  },
  'time-duration-converter': {
    categoryId: 'time',
    title: 'Time duration converter',
    defaultFrom: 'h',
    defaultTo: 'min',
    references: [
      ['h', 'min'],
      ['min', 's'],
      ['day', 'h'],
      ['week', 'day'],
      ['year_greg', 'day'],
      ['month_avg', 'day'],
    ],
  },
  'area-converter': {
    categoryId: 'area',
    title: 'Area converter',
    defaultFrom: 'm2',
    defaultTo: 'ft2',
    references: [
      ['m2', 'ft2'],
      ['acre', 'm2'],
      ['km2', 'mi2'],
      ['ft2', 'in2'],
      ['ha', 'm2'],
      ['yd2', 'm2'],
    ],
  },
  'pressure-converter': {
    categoryId: 'pressure',
    title: 'Pressure converter',
    defaultFrom: 'bar',
    defaultTo: 'psi',
    references: [
      ['bar', 'psi'],
      ['psi', 'bar'],
      ['atm', 'kpa'],
      ['kpa', 'psi'],
      ['mmhg', 'kpa'],
      ['pa', 'mbar'],
    ],
  },
  'energy-converter': {
    categoryId: 'energy',
    title: 'Energy converter',
    defaultFrom: 'kcal',
    defaultTo: 'kj',
    references: [
      ['kcal', 'kj'],
      ['kj', 'j'],
      ['kwh', 'kj'],
      ['btu', 'kj'],
      ['kcal', 'cal'],
      ['ftlb', 'j'],
    ],
  },
  'frequency-converter': {
    categoryId: 'frequency',
    title: 'Frequency converter',
    defaultFrom: 'mhz',
    defaultTo: 'hz',
    references: [
      ['khz', 'hz'],
      ['mhz', 'hz'],
      ['ghz', 'mhz'],
      ['hz', 'rpm'],
      ['mhz', 'ghz'],
      ['hz', 'rad_s'],
    ],
  },
}

function findConfig(toolId: string): ConverterConfig | undefined {
  return CONFIG[toolId]
}

/**
 * A dedicated two-way converter.
 *
 * Every entry in the catalogue that converts between units of one category
 * uses this component; the category, the default pair and the quick-reference
 * values are chosen from the tool id.
 */
export default function CategoryConverterTool({ tool }: ToolComponentProps) {
  const config = findConfig(tool.id)
  const category = useMemo<UnitCategory | undefined>(
    () => (config ? findCategory(config.categoryId) : undefined),
    [config],
  )

  const [value, setValue] = useState('1')
  const [fromId, setFromId] = useState(config?.defaultFrom ?? 'm')
  const [toId, setToId] = useState(config?.defaultTo ?? 'ft')

  if (!config || !category) {
    return (
      <ErrorState
        title="Unknown converter"
        message="This converter is not configured."
      />
    )
  }

  const units = category.units
  const parsed = parseNumber(value)
  const converted = parsed === null ? null : convertUnit(category, parsed, fromId, toId)

  const fromUnit = units.find((u) => u.id === fromId)
  const toUnit = units.find((u) => u.id === toId)

  const references = config.references
    .map(([a, b]) => {
      const source = units.find((u) => u.id === a)
      const target = units.find((u) => u.id === b)
      if (!source || !target) return null
      return {
        // The pair is part of the key: the same unit can appear in more than
        // one reference row, and "1 kg" alone is not unique.
        key: `${a}-${b}`,
        label: `1 ${source.symbol}`,
        value: `${formatNumber(convertUnit(category, 1, a, b))} ${target.symbol}`,
      }
    })
    .filter(
      (entry): entry is { key: string; label: string; value: string } => entry !== null,
    )

  const resultText =
    converted === null
      ? ''
      : `${value} ${fromUnit?.symbol ?? ''} = ${formatNumber(converted)} ${
          toUnit?.symbol ?? ''
        }`

  const swap = () => {
    setFromId(toId)
    setToId(fromId)
  }

  const reset = () => {
    setValue('1')
    setFromId(config.defaultFrom)
    setToId(config.defaultTo)
  }

  return (
    <ToolShell
      inputTitle={config.title}
      outputTitle="Result"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor={`${tool.id}-value`}>
              Value
            </label>
            <input
              id={`${tool.id}-value`}
              className="input font-mono"
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <div className="min-w-0">
              <label className="label" htmlFor={`${tool.id}-from`}>
                From
              </label>
              <select
                id={`${tool.id}-from`}
                className="select"
                value={fromId}
                onChange={(e) => setFromId(e.target.value)}
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {unitLabel(u)}
                  </option>
                ))}
              </select>
            </div>
            <Button
              variant="secondary"
              onClick={swap}
              aria-label="Swap the from and to units"
            >
              Swap
            </Button>
            <div className="min-w-0">
              <label className="label" htmlFor={`${tool.id}-to`}>
                To
              </label>
              <select
                id={`${tool.id}-to`}
                className="select"
                value={toId}
                onChange={(e) => setToId(e.target.value)}
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {unitLabel(u)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {parsed === null ? (
            <ErrorState
              title="Enter a value"
              message="Type a number to convert it."
              onRetry={() => setValue('1')}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Result"
                  tone="yellow"
                  value={`${formatNumber(converted as number)} ${toUnit?.symbol ?? ''}`}
                  hint={`${fromUnit?.label ?? ''} → ${toUnit?.label ?? ''}`}
                />
                <StatBox
                  label="Base unit"
                  tone="mint"
                  value={`${formatNumber(
                    convertUnit(category, parsed, fromId, category.baseUnitId),
                  )} ${category.baseLabel}`}
                  hint="Expressed in the category base unit"
                />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={resultText} label="Copy result" size="sm" />
                <DownloadButton
                  value={resultText}
                  filename={`${tool.slug}.txt`}
                  label="Download"
                  size="sm"
                />
              </div>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Quick reference
                </h3>
                <ul className="flex flex-col gap-1">
                  {references.map((entry) => (
                    <li
                      key={entry.key}
                      className="flex items-center justify-between gap-3 border-2 border-ink-200 px-2 py-1 text-sm"
                    >
                      <span>{entry.label}</span>
                      <span className="font-mono text-xs">= {entry.value}</span>
                    </li>
                  ))}
                </ul>
                <p className="hint mt-2">
                  Conversion factors are exact (1 inch = 0.0254 m, 1 pound =
                  0.45359237 kg), so the results are not rounded behind the
                  scenes.
                </p>
              </div>
            </>
          )}
        </div>
      }
    />
  )
}
