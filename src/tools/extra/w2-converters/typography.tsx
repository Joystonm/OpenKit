import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { CSS_DPI, POINTS_PER_INCH, TYPE_UNITS, convertTypography, formatNumber } from './lib'
import { Field, Note, ResultTable, UnitConverterView } from './ui'

/**
 * Typography unit converter.
 *
 * Screen and print lengths for type: CSS pixels, points, picas, ems, rems and
 * the absolute units. The screen assumption is 96 CSS px per inch and the
 * print assumption is 72 points per inch.
 */
export default function TypographyUnitConverter({ tool }: ToolComponentProps) {
  const [value, setValue] = useState('16')
  const [fromId, setFromId] = useState('px')
  const [toId, setToId] = useState('pt')
  const [baseFont, setBaseFont] = useState('16')

  const baseFontPx = Number.parseFloat(baseFont)
  const usableBase = Number.isFinite(baseFontPx) && baseFontPx > 0 ? baseFontPx : 16

  const reset = () => {
    setValue('16')
    setFromId('px')
    setToId('pt')
    setBaseFont('16')
  }

  const convert = (amount: number, from: string, to: string) =>
    convertTypography(amount, from, to, usableBase)

  return (
    <UnitConverterView
      units={TYPE_UNITS.map((unit) => ({
        id: unit.id,
        label: `${unit.label} (${unit.symbol})`,
        symbol: unit.symbol,
        hint: unit.relative ? `Relative to the ${usableBase} px base font size` : undefined,
      }))}
      value={value}
      fromId={fromId}
      toId={toId}
      onValueChange={setValue}
      onFromChange={setFromId}
      onToChange={setToId}
      onReset={reset}
      convert={convert}
      format={(result) => formatNumber(result, 12)}
      inputTitle="Type size"
      outputTitle={tool.name}
      valueLabel="Size to convert"
      extraInput={
        <Field
          label="Base font size (px)"
          value={baseFont}
          onChange={setBaseFont}
          type="number"
          step="any"
          inputMode="decimal"
          hint="Used for em and rem. The browser default is 16 px."
        />
      }
      extraOutput={
        <div className="min-w-0">
          <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
            A 16 px font in every unit
          </h3>
          <ResultTable
            head={['Unit', 'Value', 'Notes']}
            rows={TYPE_UNITS.map((unit) => [
              unit.symbol,
              formatNumber(convert(16, 'px', unit.id), 12),
              unit.relative ? 'Scales with the base font size' : unit.id === 'px' ? '96 px per inch' : unit.id === 'pt' ? '72 pt per inch' : 'Absolute print size',
            ])}
            align={['left', 'right', 'left']}
          />
        </div>
      }
      note={
        <Note tone="blue">
          Screen and print do not use the same scale. CSS defines 1 px as 1/96 inch, while
          print uses 72 points to the inch — so {CSS_DPI} px on screen is{' '}
          {POINTS_PER_INCH} pt on paper. Em and rem are relative to the font size, so they
          change with the base size of {usableBase} px set above.
        </Note>
      }
    />
  )
}
