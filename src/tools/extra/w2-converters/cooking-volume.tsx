import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import {
  COOKING_VOLUME_UNITS,
  convertVolume,
  formatNumber,
  volumeInAllUnits,
} from './lib'
import { Note, ResultTable, UnitConverterView } from './ui'

/**
 * Cooking volume converter.
 *
 * US and UK kitchen measures plus metric volumes. The US measures are exact
 * (the US gallon is 231 cubic inches), the UK measures come from the
 * 4.54609 litre imperial gallon.
 */
export default function CookingVolumeConverter({ tool }: ToolComponentProps) {
  const [value, setValue] = useState('1')
  const [fromId, setFromId] = useState('cup')
  const [toId, setToId] = useState('tbsp')

  const reset = () => {
    setValue('1')
    setFromId('cup')
    setToId('tbsp')
  }

  const oneCup = volumeInAllUnits(1, 'cup')

  return (
    <UnitConverterView
      units={COOKING_VOLUME_UNITS.map((unit) => ({
        id: unit.id,
        label: `${unit.label} (${unit.symbol})`,
        symbol: unit.symbol,
        hint:
          unit.system === 'us'
            ? 'US customary measure'
            : unit.system === 'uk'
              ? 'UK (imperial) measure'
              : 'Metric measure',
      }))}
      value={value}
      fromId={fromId}
      toId={toId}
      onValueChange={setValue}
      onFromChange={setFromId}
      onToChange={setToId}
      onReset={reset}
      convert={convertVolume}
      format={(result) => formatNumber(result, 12)}
      inputTitle="Volume"
      outputTitle={tool.name}
      valueLabel="Amount to convert"
      extraOutput={
        <div className="min-w-0">
          <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
            Kitchen reference
          </h3>
          <ResultTable
            head={['One US cup is', 'Amount']}
            rows={oneCup.map((entry) => [entry.unit.label, `${formatNumber(entry.value, 10)} ${entry.unit.symbol}`])}
            align={['left', 'right']}
          />
          <p className="hint mt-2">
            1 US cup = 16 tablespoons = 48 teaspoons = 8 fluid ounces = 236.588 ml.
            The UK cup is 284.131 ml, so it is about 20% larger.
          </p>
        </div>
      }
      note={
        <Note tone="yellow">
          <strong>Read the measuring jug.</strong> A US cup is 240 ml and a UK cup is
          285 ml, so a recipe written for one system will not come out the same in the
          other. This converter keeps the two systems separate rather than averaging them.
        </Note>
      }
    />
  )
}
