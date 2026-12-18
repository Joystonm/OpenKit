import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatNumber, parseNumber } from './format'
import {
  UNIT_CATEGORIES,
  convertUnit,
  findCategory,
  unitLabel,
  type UnitCategory,
} from './units'
import type { ToolComponentProps } from '@/types/tool'

/**
 * The general-purpose Unit Converter.
 *
 * Covers every category in the shared unit table: length, mass, volume, area,
 * temperature, speed, data, time, pressure, energy, angle and frequency.
 * Factors are exact, so the result is not rounded beyond the display precision.
 */
export default function UnitConverterTool(_props: ToolComponentProps) {
  const [categoryId, setCategoryId] = useState<string>('length')
  const [value, setValue] = useState<string>('1')
  const [fromId, setFromId] = useState<string>('m')
  const [toId, setToId] = useState<string>('ft')

  const category = useMemo<UnitCategory>(
    () => findCategory(categoryId) ?? UNIT_CATEGORIES[0],
    [categoryId],
  )

  const units = category.units

  const handleCategoryChange = (next: string) => {
    setCategoryId(next)
    const nextCategory = findCategory(next)
    if (!nextCategory) return
    setFromId(nextCategory.units[0].id)
    setToId(nextCategory.units[Math.min(1, nextCategory.units.length - 1)].id)
  }

  const result = useMemo(() => {
    const parsed = parseNumber(value)
    if (parsed === null) {
      return { error: 'Enter a number to convert.', value: null, base: null }
    }
    try {
      const converted = convertUnit(category, parsed, fromId, toId)
      // The same value expressed in the category's base unit.
      const base = convertUnit(category, parsed, fromId, category.baseUnitId)
      return { error: null, value: converted, base }
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'Conversion failed.',
        value: null,
        base: null,
      }
    }
  }, [category, fromId, toId, value])

  const swap = () => {
    setFromId(toId)
    setToId(fromId)
  }

  const reference = useMemo(() => {
    const from = units.find((u) => u.id === fromId)
    const to = units.find((u) => u.id === toId)
    if (!from || !to) return []
    return units
      .filter((u) => u.id !== from.id && u.id !== to.id)
      .slice(0, 6)
      .map((u) => ({
        label: `${u.label} (${u.symbol})`,
        value: `${formatNumber(convertUnit(category, 1, u.id, to.id))} ${to.symbol}`,
      }))
  }, [category, fromId, toId, units])

  const fromUnit = units.find((u) => u.id === fromId)
  const toUnit = units.find((u) => u.id === toId)

  return (
    <ToolShell
      inputTitle="Value"
      outputTitle="Converted"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="uc-category">
              Category
            </label>
            <select
              id="uc-category"
              className="select"
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {UNIT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="uc-value">
              Value to convert
            </label>
            <input
              id="uc-value"
              className="input font-mono"
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="1"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <div className="min-w-0">
              <label className="label" htmlFor="uc-from">
                From
              </label>
              <select
                id="uc-from"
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
              className="sm:mb-0"
              aria-label="Swap the from and to units"
            >
              Swap
            </Button>
            <div className="min-w-0">
              <label className="label" htmlFor="uc-to">
                To
              </label>
              <select
                id="uc-to"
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

          <Button
            variant="ghost"
            onClick={() => {
              setValue('1')
              setFromId(units[0].id)
              setToId(units[Math.min(1, units.length - 1)].id)
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {result.error ? (
            <ErrorState
              title="Nothing to convert"
              message={result.error}
              onRetry={() => setValue('1')}
            />
          ) : (
            <StatRow>
              <StatBox
                label="Result"
                tone="yellow"
                value={`${formatNumber(result.value as number)} ${toUnit?.symbol ?? ''}`}
                hint={`${fromUnit?.label ?? ''} → ${toUnit?.label ?? ''}`}
              />
              <StatBox
                label="Base unit"
                value={`${formatNumber(result.base ?? 0)} ${category.baseLabel}`}
                hint="The same value expressed in the category base unit"
              />
            </StatRow>
          )}

          {reference.length > 0 && (
            <div>
              <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                Quick reference — 1 unit in {toUnit?.symbol ?? ''}
              </h3>
              <ul className="flex flex-col gap-1">
                {reference.map((row) => (
                  <li
                    key={row.label}
                    className="flex items-center justify-between gap-3 border-2 border-ink-200 px-2 py-1 text-sm"
                  >
                    <span className="min-w-0 truncate">{row.label}</span>
                    <span className="font-mono text-xs">{row.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      }
    />
  )
}
