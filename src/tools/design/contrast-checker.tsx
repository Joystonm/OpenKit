import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { TextField } from './ui'
import {
  contrastRatio,
  parseColor,
  readableForeground,
  relativeLuminance,
  rgbToHsl,
  toHex,
  toHslString,
  toRgbString,
} from './color-utils'

interface Check {
  label: string
  requirement: string
  threshold: number
  passed: boolean
}

function buildChecks(ratio: number): Check[] {
  return [
    { label: 'Normal text', requirement: 'AA', threshold: 4.5, passed: ratio >= 4.5 },
    { label: 'Normal text', requirement: 'AAA', threshold: 7, passed: ratio >= 7 },
    { label: 'Large text (≥18pt / 14pt bold)', requirement: 'AA', threshold: 3, passed: ratio >= 3 },
    { label: 'Large text (≥18pt / 14pt bold)', requirement: 'AAA', threshold: 4.5, passed: ratio >= 4.5 },
    { label: 'UI component & graphic', requirement: 'AA', threshold: 3, passed: ratio >= 3 },
  ]
}

/**
 * Check a foreground/background pair against the WCAG 2.1 contrast
 * requirements and suggest a more accessible foreground colour.
 */
export default function ContrastCheckerTool(_props: ToolComponentProps) {
  const [fgInput, setFgInput] = useState('#171717')
  const [bgInput, setBgInput] = useState('#FFFFFF')

  const fg = useMemo(() => parseColor(fgInput), [fgInput])
  const bg = useMemo(() => parseColor(bgInput), [bgInput])

  const ratio = useMemo(() => {
    if (!fg || !bg) return null
    return contrastRatio(fg, bg)
  }, [fg, bg])

  const suggestion = useMemo(() => {
    if (!bg) return null
    const best = readableForeground(bg)
    return {
      rgb: best,
      hex: toHex(best),
      ratio: contrastRatio(best, bg),
      label: best.r === 0 ? 'Black' : 'White',
    }
  }, [bg])

  const checks = ratio === null ? [] : buildChecks(ratio)

  const report = useMemo(() => {
    if (!fg || !bg || ratio === null || !suggestion) return ''
    return [
      `Foreground: ${toHex(fg)} (${toRgbString(fg)})`,
      `Background: ${toHex(bg)} (${toRgbString(bg)})`,
      `Contrast ratio: ${ratio}:1`,
      `Foreground luminance: ${relativeLuminance(fg).toFixed(3)}`,
      `Background luminance: ${relativeLuminance(bg).toFixed(3)}`,
      '',
      ...checks.map(
        (c) =>
          `${c.passed ? 'PASS' : 'FAIL'} — ${c.label} (${c.requirement}, needs ${c.threshold}:1)`,
      ),
      '',
      `Accessible foreground suggestion: ${suggestion.label} ${suggestion.hex} (${suggestion.ratio}:1)`,
    ].join('\n')
  }, [fg, bg, ratio, suggestion, checks])

  const reset = () => {
    setFgInput('#171717')
    setBgInput('#FFFFFF')
  }

  const swap = () => {
    setFgInput(bgInput)
    setBgInput(fgInput)
  }

  return (
    <ToolShell
      inputTitle="Colours"
      outputTitle="Contrast report"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Foreground (text) colour"
            htmlFor="csc-fg"
            value={fgInput}
            onChange={setFgInput}
            placeholder="#171717"
          />
          <TextField
            label="Background colour"
            htmlFor="csc-bg"
            value={bgInput}
            onChange={setBgInput}
            placeholder="#FFFFFF"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={swap}>
              Swap
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {(!fg || !bg) && (
            <ErrorState
              title="Invalid colour"
              message={`Could not read ${!fg ? fgInput : bgInput}. Enter a hex value, an rgb()/hsl() value or a CSS colour name.`}
              onRetry={reset}
            />
          )}

          {fg && bg && (
            <div
              className="flex min-h-[120px] items-center justify-center border-2 border-ink p-4"
              style={{ backgroundColor: toHex(bg) }}
            >
              <span className="text-center font-display text-lg font-bold" style={{ color: toHex(fg) }}>
                The quick brown fox
                <br />
                jumps over the lazy dog
              </span>
            </div>
          )}
        </>
      }
      output={
        <>
          {!fg || !bg || ratio === null ? (
            <p className="text-sm text-ink-400">Enter two valid colours to see the ratio.</p>
          ) : (
            <>
              <div
                className="flex items-center justify-between gap-4 border-2 border-ink px-4 py-3"
                style={{ backgroundColor: toHex(bg) }}
              >
                <span className="font-display text-3xl font-bold" style={{ color: toHex(fg) }}>
                  {ratio}:1
                </span>
                <span
                  className="border-2 border-ink bg-card px-2 py-1 font-display text-xs font-bold uppercase tracking-wide"
                >
                  {ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA large' : 'Fail'}
                </span>
              </div>

              <StatRow>
                <StatBox label="Ratio" value={`${ratio}:1`} tone="yellow" />
                <StatBox
                  label="Foreground"
                  value={toHex(fg)}
                  tone="blue"
                  hint={toHslString(rgbToHsl(fg))}
                />
                <StatBox label="Background" value={toHex(bg)} tone="coral" />
                <StatBox
                  label="Best foreground"
                  value={suggestion?.hex ?? '—'}
                  tone="mint"
                  hint={`${suggestion?.label} at ${suggestion?.ratio}:1`}
                />
              </StatRow>

              <div className="overflow-hidden border-2 border-ink">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-ink bg-accent-blue text-left">
                      <th className="px-3 py-2 font-display text-xs uppercase tracking-wide">Criterion</th>
                      <th className="px-3 py-2 font-display text-xs uppercase tracking-wide">Needs</th>
                      <th className="px-3 py-2 font-display text-xs uppercase tracking-wide">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {checks.map((check, i) => (
                      <tr key={`${check.label}-${check.requirement}-${i}`} className="border-b border-ink-200 last:border-b-0">
                        <td className="px-3 py-1.5">
                          {check.label}{' '}
                          <span className="font-display text-[10px] font-bold uppercase tracking-wide text-ink-400">
                            {check.requirement}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 font-mono text-[12px]">{check.threshold}:1</td>
                        <td className="px-3 py-1.5">
                          <span
                            className={`chip ${
                              check.passed ? 'bg-accent-mint' : 'bg-accent-coral'
                            }`}
                          >
                            {check.passed ? 'Pass' : 'Fail'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {suggestion && (
                <div className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm">
                  <span className="font-display font-bold">Suggestion:</span>{' '}
                  {suggestion.label} ({suggestion.hex}) on {toHex(bg)} gives {suggestion.ratio}:1.
                  {ratio < 4.5 && ' This pair fails AA for normal text.'}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <CopyButton value={report} label="Copy report" size="sm" />
                {suggestion && (
                  <CopyButton value={suggestion.hex} label="Copy suggested colour" size="sm" />
                )}
              </div>

              <p className="hint">
                Ratios follow WCAG 2.1 relative luminance. Colour is never the only signal — each
                result also carries a Pass/Fail label.
              </p>
            </>
          )}
        </>
      }
    />
  )
}
