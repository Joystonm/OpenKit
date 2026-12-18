import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { FUEL_REFERENCE, FUEL_UNITS, convertFuel, formatNumber } from './lib'
import { Note, ResultTable, UnitConverterView } from './ui'

/**
 * Fuel efficiency converter.
 *
 * US and UK miles per gallon, litres per 100 km and kilometres per litre.
 * The imperial gallon is larger than the US gallon, so the same car is
 * usually quoted with a higher mpg (UK) figure than mpg (US).
 */
export default function FuelEfficiencyConverter({ tool }: ToolComponentProps) {
  const [value, setValue] = useState('30')
  const [fromId, setFromId] = useState('mpg_us')
  const [toId, setToId] = useState('l_100km')

  const reset = () => {
    setValue('30')
    setFromId('mpg_us')
    setToId('l_100km')
  }

  return (
    <UnitConverterView
      units={FUEL_UNITS.map((unit) => ({
        id: unit.id,
        label: `${unit.label} (${unit.symbol})`,
        symbol: unit.symbol,
        hint:
          unit.system === 'us'
            ? 'US gallon = 3.785411784 L'
            : unit.system === 'uk'
              ? 'Imperial gallon = 4.54609 L'
              : 'Metric measure',
      }))}
      value={value}
      fromId={fromId}
      toId={toId}
      onValueChange={setValue}
      onFromChange={setFromId}
      onToChange={setToId}
      onReset={reset}
      convert={convertFuel}
      format={(result) => formatNumber(result, 10)}
      inputTitle="Fuel economy"
      outputTitle={tool.name}
      valueLabel="Consumption figure"
      extraOutput={
        <div className="min-w-0">
          <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
            Typical figures
          </h3>
          <ResultTable
            head={['Car type', 'mpg (US)', 'mpg (UK)', 'L/100km']}
            rows={FUEL_REFERENCE.map((row) => [
              row.label,
              formatNumber(convertFuel(row.kmPerLitre, 'km_l', 'mpg_us'), 8),
              formatNumber(convertFuel(row.kmPerLitre, 'km_l', 'mpg_uk'), 8),
              formatNumber(convertFuel(row.kmPerLitre, 'km_l', 'l_100km'), 8),
            ])}
            align={['left', 'right', 'right', 'right']}
          />
        </div>
      }
      note={
        <Note tone="yellow">
          <strong>mpg is not mpg.</strong> A US gallon is 3.785 litres and a UK gallon is
          4.546 litres, so 30 mpg (US) works out at 7.84 L/100km while 30 mpg (UK) is
          10.62 L/100km — the same number means a different thing on each side of the
          Atlantic.
        </Note>
      }
    />
  )
}
