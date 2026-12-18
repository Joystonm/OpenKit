import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, TextField } from './ui'
import {
  CSS_NAMED_COLOR_LIST,
  CSS_NAMED_COLORS,
  clamp,
  nearestNamedColor,
  parseColor,
  rgbToCmyk,
  rgbToHsl,
  rgbToHsv,
  rgbToHwb,
  toCmykString,
  toHex,
  toHexWithAlpha,
  toHslString,
  toHslaString,
  toHsvString,
  toHwbString,
  toRgbaString,
  toRgbString,
} from './color-utils'

/**
 * Convert any colour between the formats CSS understands — hex (3/4/6/8
 * digits), rgb/rgba, hsl/hsla, hsv, hwb and cmyk — plus the CSS named
 * colours.
 */
export default function ColorConverterTool(_props: ToolComponentProps) {
  const [input, setInput] = useState('#3B82F6')
  const [committed, setCommitted] = useState('#3B82F6')
  const [error, setError] = useState<string | null>(null)
  const [nameFilter, setNameFilter] = useState('')

  const parsed = useMemo(() => parseColor(committed), [committed])

  const convert = () => {
    const result = parseColor(input)
    if (!result) {
      setError(
        'Could not read that colour. Try a hex value (#3B82F6), an rgb() / hsl() function, or a CSS colour name.',
      )
      return
    }
    setError(null)
    setCommitted(input.trim())
  }

  const reset = () => {
    setInput('#3B82F6')
    setCommitted('#3B82F6')
    setError(null)
    setNameFilter('')
  }

  const hsl = parsed ? rgbToHsl(parsed) : null
  const hsv = parsed ? rgbToHsv(parsed) : null
  const hwb = parsed ? rgbToHwb(parsed) : null
  const cmyk = parsed ? rgbToCmyk(parsed) : null
  const named = parsed ? nearestNamedColor(parsed) : null

  const rows: { label: string; value: string }[] = parsed
    ? [
        { label: 'HEX', value: toHex(parsed) },
        { label: 'HEX (with alpha)', value: toHexWithAlpha(parsed, parsed.a) },
        { label: 'RGB', value: toRgbString(parsed) },
        { label: 'RGBA', value: toRgbaString(parsed, parsed.a) },
        { label: 'HSL', value: toHslString(hsl!) },
        { label: 'HSLA', value: toHslaString(hsl!, parsed.a) },
        { label: 'HSV', value: toHsvString(hsv!) },
        { label: 'HWB', value: toHwbString(hwb!) },
        { label: 'CMYK', value: toCmykString(cmyk!) },
      ]
    : []

  const outputText = parsed
    ? [
        `${toHex(parsed)}`,
        `rgb(${parsed.r}, ${parsed.g}, ${parsed.b})`,
        `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${clamp(parsed.a, 0, 1)})`,
        toHslString(hsl!),
        toHsvString(hsv!),
        toHwbString(hwb!),
        toCmykString(cmyk!),
      ].join('\n')
    : ''

  const filteredNames = useMemo(() => {
    const query = nameFilter.trim().toLowerCase()
    if (!query) return CSS_NAMED_COLOR_LIST.slice(0, 40)
    return CSS_NAMED_COLOR_LIST.filter(
      ([name, hex]) => name.includes(query) || hex.toLowerCase().includes(query),
    ).slice(0, 60)
  }, [nameFilter])

  return (
    <ToolShell
      inputTitle="Colour"
      outputTitle="Formats"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Colour value"
            htmlFor="cc-input"
            value={input}
            onChange={setInput}
            onBlur={convert}
            placeholder="#3B82F6, rgb(59, 130, 246), hsl(217, 91%, 60%), rebeccapurple"
            hint="Accepts HEX (3/4/6/8 digits), rgb(), rgba(), hsl(), hsla(), hsv(), hwb(), cmyk() and CSS colour names."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={convert}>
              Convert
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Invalid colour" message={error} onRetry={convert} />}

          {parsed && (
            <div
              className="flex min-h-[90px] items-center justify-center border-2 border-ink"
              style={{ backgroundColor: toRgbaString(parsed, parsed.a) }}
            >
              <span className="border-2 border-ink bg-card/80 px-3 py-1 font-mono text-xs">
                {toHex(parsed)}
              </span>
            </div>
          )}

          <Field label="Search CSS named colours" htmlFor="cc-name-filter">
            <input
              id="cc-name-filter"
              className="input"
              value={nameFilter}
              placeholder="e.g. rebecca, teal, #ff0000"
              onChange={(e) => setNameFilter(e.target.value)}
            />
          </Field>

          <div className="max-h-64 overflow-auto border-2 border-ink">
            {filteredNames.length === 0 ? (
              <p className="px-3 py-4 text-sm text-ink-400">No named colour matches that search.</p>
            ) : (
              <ul className="divide-y divide-ink-200">
                {filteredNames.map(([name, hex]) => (
                  <li key={name}>
                    <button
                      type="button"
                      onClick={() => {
                        setInput(hex)
                        setCommitted(hex)
                        setError(null)
                      }}
                      className="flex w-full items-center gap-2 px-2 py-1.5 text-left hover:bg-accent-yellow"
                    >
                      <span
                        aria-hidden
                        className="h-5 w-5 shrink-0 border-2 border-ink"
                        style={{ backgroundColor: hex }}
                      />
                      <span className="flex-1 truncate font-mono text-[12px]">{name}</span>
                      <span className="font-mono text-[12px] text-ink-600">{hex}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="hint">
            Showing {filteredNames.length} of {Object.keys(CSS_NAMED_COLORS).length} CSS named
            colours. Click one to load it.
          </p>
        </>
      }
      output={
        <>
          {!parsed ? (
            <p className="text-sm text-ink-400">Enter a colour to see every format.</p>
          ) : (
            <>
              <StatRow>
                <StatBox label="HEX" value={toHex(parsed)} tone="yellow" />
                <StatBox label="RGB" value={`${parsed.r}, ${parsed.g}, ${parsed.b}`} tone="blue" />
                <StatBox label="Hue" value={`${hsl!.h}°`} tone="coral" />
                <StatBox label="Nearest name" value={named!.name} tone="mint" />
              </StatRow>

              <div className="overflow-hidden border-2 border-ink">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-ink bg-accent-yellow text-left">
                      <th className="px-3 py-2 font-display text-xs uppercase tracking-wide">Format</th>
                      <th className="px-3 py-2 font-display text-xs uppercase tracking-wide">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.label} className="border-b border-ink-200 last:border-b-0">
                        <td className="whitespace-nowrap px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wide">
                          {row.label}
                        </td>
                        <td className="px-3 py-1.5 font-mono text-[12px] break-all">{row.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {named && named.distance > 0 && (
                <p className="hint">
                  The closest CSS named colour is <span className="font-mono">{named.name}</span> (
                  {named.hex}).
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <CopyButton value={outputText} label="Copy all formats" size="sm" />
                <CopyButton value={toHex(parsed)} label="Copy HEX" size="sm" />
                <CopyButton value={toRgbaString(parsed, parsed.a)} label="Copy RGBA" size="sm" />
                <CopyButton value={toHslString(hsl!)} label="Copy HSL" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
