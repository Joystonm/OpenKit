import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { RangeField, SelectField, TextField } from './ui'
import {
  BLEND_MODES,
  mixColors,
  parseColor,
  rgbToHsl,
  toHex,
  toHslString,
  toRgbString,
} from './color-utils'
import type { BlendMode } from './color-utils'

/**
 * Mix two colours with a ratio slider and a set of Photoshop-style blend
 * modes, using the real channel maths for each mode.
 */
export default function ColorMixerTool(_props: ToolComponentProps) {
  const [aInput, setAInput] = useState('#3B82F6')
  const [bInput, setBInput] = useState('#FF8066')
  const [ratio, setRatio] = useState(50)
  const [mode, setMode] = useState<BlendMode>('normal')

  const a = useMemo(() => parseColor(aInput), [aInput])
  const b = useMemo(() => parseColor(bInput), [bInput])

  const invalid = !a || !b
  const badValue = !a ? aInput : !b ? bInput : null

  const mixed = useMemo(() => {
    if (!a || !b) return null
    return mixColors(a, b, ratio / 100, mode)
  }, [a, b, ratio, mode])

  const t = ratio / 100

  const reset = () => {
    setAInput('#3B82F6')
    setBInput('#FF8066')
    setRatio(50)
    setMode('normal')
  }

  const swap = () => {
    setAInput(bInput)
    setBInput(aInput)
  }

  const copyText = mixed
    ? [
        `Mixed: ${toHex(mixed)}`,
        `rgb(${mixed.r}, ${mixed.g}, ${mixed.b})`,
        toHslString(rgbToHsl(mixed)),
        `Mode: ${mode}, ratio: ${ratio}%`,
      ].join('\n')
    : ''

  return (
    <ToolShell
      inputTitle="Colours"
      outputTitle="Mixed result"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Colour A"
            htmlFor="cm-a"
            value={aInput}
            onChange={setAInput}
            placeholder="#3B82F6"
          />
          <TextField
            label="Colour B"
            htmlFor="cm-b"
            value={bInput}
            onChange={setBInput}
            placeholder="#FF8066"
          />

          <SelectField
            label="Blend mode"
            htmlFor="cm-mode"
            value={mode}
            onChange={setMode}
            options={BLEND_MODES}
            hint="Multiply, screen and overlay use the real per-channel blend formulas."
          />

          <RangeField
            label="Ratio (B share)"
            htmlFor="cm-ratio"
            min={0}
            max={100}
            value={ratio}
            onChange={setRatio}
            suffix="%"
            hint="0% is all colour A, 100% is all colour B."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={swap}>
              Swap
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {invalid && (
            <ErrorState
              title="Invalid colour"
              message={`Could not read "${badValue}". Enter a hex value, an rgb()/hsl() value or a CSS colour name.`}
              onRetry={reset}
            />
          )}
        </>
      }
      output={
        <>
          {!mixed ? (
            <p className="text-sm text-ink-400">Enter two valid colours to mix them.</p>
          ) : (
            <>
              <div className="flex min-h-[150px] items-stretch border-2 border-ink">
                <div
                  className="flex-1"
                  style={{ backgroundColor: a ? toHex(a) : 'transparent' }}
                  aria-label="Colour A"
                />
                <div
                  className="flex items-center justify-center border-x-2 border-ink bg-card px-3 font-mono text-[11px] font-bold"
                  style={{ flex: `${Math.max(ratio, 8)}%` }}
                >
                  {ratio}%
                </div>
                <div
                  className="flex-1"
                  style={{ backgroundColor: b ? toHex(b) : 'transparent' }}
                  aria-label="Colour B"
                />
              </div>

              <div
                className="flex min-h-[120px] items-center justify-center border-2 border-ink"
                style={{ backgroundColor: toHex(mixed) }}
              >
                <span className="border-2 border-ink bg-card/85 px-3 py-1 font-mono text-sm font-bold">
                  {toHex(mixed)}
                </span>
              </div>

              <StatRow>
                <StatBox label="Mixed" value={toHex(mixed)} tone="yellow" />
                <StatBox label="RGB" value={toRgbString(mixed)} tone="blue" />
                <StatBox label="HSL" value={toHslString(rgbToHsl(mixed))} tone="coral" />
                <StatBox
                  label="Ratio"
                  value={`${Math.round(t * 100)}%`}
                  tone="mint"
                  hint={`${mode} mode`}
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={toHex(mixed)} label="Copy HEX" size="sm" />
                <CopyButton value={toRgbString(mixed)} label="Copy RGB" size="sm" />
                <CopyButton value={copyText} label="Copy details" size="sm" />
              </div>

              <p className="hint">
                Colour A contributes {100 - ratio}% and colour B contributes {ratio}%, combined with
                the {mode} blend formula.
              </p>
            </>
          )}
        </>
      }
    />
  )
}
