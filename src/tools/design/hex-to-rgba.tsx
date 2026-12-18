import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Checkerboard, RangeField, TextField } from './ui'
import {
  parseColor,
  rgbToHsl,
  toHex,
  toHexWithAlpha,
  toHslString,
  toHslaString,
  toRgbaString,
  toRgbString,
} from './color-utils'

/**
 * Convert a HEX colour to `rgba()` / `hsla()` with a live alpha slider and a
 * checkerboard preview so translucent colours are easy to judge.
 */
export default function HexToRgbaTool(_props: ToolComponentProps) {
  const [hexInput, setHexInput] = useState('#3B82F6')
  const [committed, setCommitted] = useState('#3B82F6')
  const [alpha, setAlpha] = useState(100)
  const [error, setError] = useState<string | null>(null)

  const parsed = useMemo(() => parseColor(committed), [committed])
  const hsl = useMemo(() => (parsed ? rgbToHsl(parsed) : null), [parsed])

  const a = alpha / 100

  const apply = () => {
    const result = parseColor(hexInput)
    if (!result) {
      setError('That is not a valid HEX colour. Try #3B82F6, #3B82F6FF or #ABC.')
      return
    }
    setError(null)
    setCommitted(hexInput.trim())
    if (result.a < 1) setAlpha(Math.round(result.a * 100))
  }

  const reset = () => {
    setHexInput('#3B82F6')
    setCommitted('#3B82F6')
    setAlpha(100)
    setError(null)
  }

  const rgba = parsed ? toRgbaString(parsed, a) : ''
  const hsla = parsed && hsl ? toHslaString(hsl, a) : ''

  const outputs = parsed
    ? [
        `rgba: ${rgba}`,
        `hsla: ${hsla}`,
        `hex: ${toHex(parsed)}`,
        `hex with alpha: ${toHexWithAlpha(parsed, a)}`,
        `rgb: ${toRgbString(parsed)}`,
        `hsl: ${toHslString(hsl!)}`,
      ].join('\n')
    : ''

  return (
    <ToolShell
      inputTitle="HEX colour"
      outputTitle="RGBA output"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="HEX colour"
            htmlFor="hr-hex"
            value={hexInput}
            onChange={setHexInput}
            onBlur={apply}
            placeholder="#3B82F6"
            hint="3, 4, 6 and 8 digit HEX values are all accepted."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={apply}>
              Convert
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <RangeField
            label="Alpha"
            htmlFor="hr-alpha"
            min={0}
            max={100}
            value={alpha}
            onChange={setAlpha}
            suffix="%"
            hint="100% is fully opaque, 0% is fully transparent."
          />

          {error && <ErrorState title="Invalid HEX colour" message={error} onRetry={reset} />}
        </>
      }
      output={
        <>
          {!parsed ? (
            <p className="text-sm text-ink-400">Enter a HEX colour to convert it.</p>
          ) : (
            <>
              <Checkerboard className="flex min-h-[160px] items-center justify-center p-4">
                <span
                  className="flex h-24 w-40 items-center justify-center border-2 border-ink font-display text-sm font-bold"
                  style={{ backgroundColor: rgba }}
                >
                  Preview
                </span>
              </Checkerboard>

              <div className="flex min-h-[80px] items-center justify-center border-2 border-ink bg-card">
                <span
                  className="px-4 py-2 font-mono text-sm font-bold"
                  style={{ backgroundColor: rgba }}
                >
                  {rgba}
                </span>
              </div>

              <StatRow>
                <StatBox label="RGBA" value={rgba} tone="yellow" />
                <StatBox label="HSLA" value={hsla} tone="blue" />
                <StatBox label="Alpha" value={`${alpha}%`} tone="coral" />
                <StatBox label="HEX" value={toHex(parsed)} tone="mint" />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={rgba} label="Copy rgba()" size="sm" />
                <CopyButton value={hsla} label="Copy hsla()" size="sm" />
                <CopyButton value={toHexWithAlpha(parsed, a)} label="Copy 8-digit HEX" size="sm" />
                <CopyButton value={outputs} label="Copy all" size="sm" />
              </div>

              <p className="hint">
                The alpha slider only affects the output value — the base HEX colour stays
                unchanged.
              </p>
            </>
          )}
        </>
      }
    />
  )
}
