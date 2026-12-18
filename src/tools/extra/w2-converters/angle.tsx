import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { ANGLE_REFERENCE, ANGLE_UNITS, convertAngle, formatNumber } from './lib'
import { Note, ResultTable, UnitConverterView } from './ui'

/**
 * Angle converter.
 *
 * Degrees, radians, gradians (gons), turns and the arcminute/arcsecond
 * subdivisions used in navigation and astronomy.
 */
export default function AngleConverter({ tool }: ToolComponentProps) {
  const [value, setValue] = useState('90')
  const [fromId, setFromId] = useState('deg')
  const [toId, setToId] = useState('rad')

  const reset = () => {
    setValue('90')
    setFromId('deg')
    setToId('rad')
  }

  return (
    <UnitConverterView
      units={ANGLE_UNITS.map((unit) => ({
        id: unit.id,
        label: `${unit.label} (${unit.symbol})`,
        symbol: unit.symbol,
      }))}
      value={value}
      fromId={fromId}
      toId={toId}
      onValueChange={setValue}
      onFromChange={setFromId}
      onToChange={setToId}
      onReset={reset}
      convert={convertAngle}
      format={(result) => formatNumber(result, 12)}
      inputTitle="Angle"
      outputTitle={tool.name}
      valueLabel="Angle to convert"
      extraOutput={
        <div className="min-w-0">
          <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
            Common angles
          </h3>
          <ResultTable
            head={['Angle', 'Degrees', 'Radians', 'Gradians']}
            rows={ANGLE_REFERENCE.map((row) => [
              row.label,
              formatNumber(row.degrees, 12),
              formatNumber(convertAngle(row.degrees, 'deg', 'rad'), 10),
              formatNumber(convertAngle(row.degrees, 'deg', 'grad'), 10),
            ])}
            align={['left', 'right', 'right', 'right']}
          />
        </div>
      }
      note={
        <Note tone="blue">
          A full turn is 360 degrees, 2π radians, 400 gradians and 1,296,000 arcseconds.
          Gradians are also called gons: 1 gradian is 0.9 degrees, so 90 degrees is
          exactly 100 gradians.
        </Note>
      }
    />
  )
}
