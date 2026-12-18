import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  BATTERY_UNITS,
  batteryAmpHours,
  batteryMilliAmpHours,
  batteryRuntimeHours,
  batteryWattHours,
  formatDuration,
  formatNumber,
  parseNumeric,
} from './lib'
import { Field, LiveRegion, Note, ResultTable, Select } from './ui'

const DEFAULTS = {
  capacity: '2000',
  unit: 'mah',
  voltage: '3.7',
  watts: '10',
}

/**
 * Battery capacity converter.
 *
 * Converts between watt-hours, amp-hours and milliamp-hours, and estimates
 * how long a pack lasts at a given power draw.
 */
export default function BatteryCapacityConverter({ tool }: ToolComponentProps) {
  const [capacity, setCapacity] = useState(DEFAULTS.capacity)
  const [unit, setUnit] = useState(DEFAULTS.unit)
  const [voltage, setVoltage] = useState(DEFAULTS.voltage)
  const [watts, setWatts] = useState(DEFAULTS.watts)

  const result = useMemo(() => {
    const capacityValue = parseNumeric(capacity)
    const voltageValue = parseNumeric(voltage)
    const wattsValue = parseNumeric(watts)

    if (capacityValue === null || capacityValue <= 0) {
      return { ok: false as const, error: 'Enter a capacity greater than zero.' }
    }
    if (voltageValue === null || voltageValue <= 0) {
      return { ok: false as const, error: 'Enter a nominal voltage greater than zero.' }
    }
    if (wattsValue === null || wattsValue <= 0) {
      return { ok: false as const, error: 'Enter a power draw greater than zero.' }
    }

    const unitId = BATTERY_UNITS.find((entry) => entry.id === unit)?.id ?? 'mah'
    const wattHours = batteryWattHours(capacityValue, unitId, voltageValue)
    const milliAmpHours = batteryMilliAmpHours(wattHours, voltageValue)
    const ampHours = batteryAmpHours(wattHours, voltageValue)
    const runtimeHours = batteryRuntimeHours(wattHours, wattsValue)

    const summary = [
      `Capacity: ${formatNumber(milliAmpHours, 8)} mAh (${formatNumber(ampHours, 8)} Ah)`,
      `Energy: ${formatNumber(wattHours, 8)} Wh at ${formatNumber(voltageValue)} V`,
      `Runtime at ${formatNumber(wattsValue)} W: ${formatDuration(runtimeHours * 3600)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      wattHours,
      milliAmpHours,
      ampHours,
      runtimeHours,
      summary,
      voltageValue,
      wattsValue,
    }
  }, [capacity, unit, voltage, watts])

  const reset = () => {
    setCapacity(DEFAULTS.capacity)
    setUnit(DEFAULTS.unit)
    setVoltage(DEFAULTS.voltage)
    setWatts(DEFAULTS.watts)
  }

  return (
    <ToolShell
      inputTitle="Battery"
      outputTitle={tool.name}
      input={
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Capacity"
              value={capacity}
              onChange={setCapacity}
              type="number"
              step="any"
              inputMode="decimal"
            />
            <Select
              label="Capacity unit"
              value={unit}
              onChange={setUnit}
              options={BATTERY_UNITS.map((entry) => ({ value: entry.id, label: entry.label }))}
            />
          </div>

          <Field
            label="Nominal voltage (V)"
            value={voltage}
            onChange={setVoltage}
            type="number"
            step="any"
            inputMode="decimal"
            hint="Needed to turn amp-hours into watt-hours. 3.7 V for a phone cell, 12 V for a car battery."
          />

          <Field
            label="Power draw (W)"
            value={watts}
            onChange={setWatts}
            type="number"
            step="any"
            inputMode="decimal"
            hint="The load the battery is powering."
          />

          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
        </div>
      }
      output={
        <LiveRegion>
          {!result.ok ? (
            <ErrorState title="Check the inputs" message={result.error} onRetry={reset} />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Energy"
                  tone="yellow"
                  value={`${formatNumber(result.wattHours, 8)} Wh`}
                  hint={`${formatNumber(result.voltageValue)} V nominal`}
                />
                <StatBox
                  label="Capacity"
                  tone="blue"
                  value={`${formatNumber(result.milliAmpHours, 8)} mAh`}
                  hint={`${formatNumber(result.ampHours, 8)} Ah`}
                />
                <StatBox
                  label="Runtime"
                  tone="mint"
                  value={formatDuration(result.runtimeHours * 3600)}
                  hint={`at ${formatNumber(result.wattsValue)} W`}
                />
                <StatBox
                  label="Hours of runtime"
                  tone="coral"
                  value={formatNumber(result.runtimeHours, 8)}
                  hint="decimal hours"
                />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={result.summary} label="Copy summary" size="sm" />
              </div>

              <div className="min-w-0">
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Runtime at other loads
                </h3>
                <ResultTable
                  head={['Power draw', 'Runtime']}
                  rows={[1, 2, 5, 10, 20, 45].map((watts) => [
                    `${watts} W`,
                    formatDuration(batteryRuntimeHours(result.wattHours, watts) * 3600),
                  ])}
                  align={['left', 'right']}
                />
              </div>

              <Note tone="blue">
                1 Ah = 1000 mAh, and 1 Wh = 1 Ah × 1 V, so an amp-hour figure only becomes
                an energy once the cell voltage is known. Runtime assumes the full
                capacity is usable and that the load stays constant — real packs fade as
                they empty.
              </Note>
            </>
          )}
        </LiveRegion>
      }
    />
  )
}
