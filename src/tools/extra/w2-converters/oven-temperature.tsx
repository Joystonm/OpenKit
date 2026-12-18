import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { OVEN_REFERENCE, OVEN_UNITS, convertOven, formatNumber } from './lib'
import { Note, ResultTable, UnitConverterView } from './ui'

/**
 * Oven temperature converter.
 *
 * Celsius, Fahrenheit, UK gas marks and fan-oven equivalents. Fan ovens run
 * about 20 °C (36 °F) cooler than a conventional oven, so the fan figure is
 * the conventional temperature minus that offset.
 */
export default function OvenTemperatureConverter({ tool }: ToolComponentProps) {
  const [value, setValue] = useState('180')
  const [fromId, setFromId] = useState('celsius')
  const [toId, setToId] = useState('fahrenheit')

  const reset = () => {
    setValue('180')
    setFromId('celsius')
    setToId('fahrenheit')
  }

  return (
    <UnitConverterView
      units={OVEN_UNITS.map((unit) => ({
        id: unit.id,
        label: `${unit.label} (${unit.symbol})`,
        symbol: unit.symbol,
        hint: unit.hint,
      }))}
      value={value}
      fromId={fromId}
      toId={toId}
      onValueChange={setValue}
      onFromChange={setFromId}
      onToChange={setToId}
      onReset={reset}
      convert={convertOven}
      format={(result) => formatNumber(result, 8)}
      inputTitle="Oven temperature"
      outputTitle={tool.name}
      valueLabel="Temperature"
      extraOutput={
        <div className="min-w-0">
          <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
            Common oven settings
          </h3>
          <ResultTable
            head={['Setting', '°C', '°F', 'Gas', 'Fan °C']}
            rows={OVEN_REFERENCE.map((row) => [
              row.name,
              row.celsius,
              row.fahrenheit,
              row.gasMark,
              row.fanCelsius,
            ])}
            align={['left', 'right', 'right', 'right', 'right']}
          />
        </div>
      }
      note={
        <Note tone="coral">
          Gas marks describe a conventional oven. A fan oven runs cooler, so use the fan
          column instead of the conventional one — 180 °C conventional becomes 160 °C
          with a fan, and gas mark 4 is the conventional 180 °C setting.
        </Note>
      }
    />
  )
}
