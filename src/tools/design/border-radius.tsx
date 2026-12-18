import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { RangeField } from './ui'

interface Corners {
  topLeft: number
  topRight: number
  bottomRight: number
  bottomLeft: number
}

const DEFAULTS: Corners = { topLeft: 12, topRight: 12, bottomRight: 12, bottomLeft: 12 }

const CORNER_LABELS: { key: keyof Corners; label: string }[] = [
  { key: 'topLeft', label: 'Top left' },
  { key: 'topRight', label: 'Top right' },
  { key: 'bottomRight', label: 'Bottom right' },
  { key: 'bottomLeft', label: 'Bottom left' },
]

/**
 * Build a `border-radius` shorthand when every corner matches, and fall back
 * to the four-value longhand when they do not.
 */
export function radiusCss(corners: Corners): string {
  const { topLeft, topRight, bottomRight, bottomLeft } = corners
  if (topLeft === topRight && topRight === bottomRight && bottomRight === bottomLeft) {
    return `${topLeft}px`
  }
  // The two-value form pairs diagonals: top-left/bottom-right, then
  // top-right/bottom-left.
  if (topLeft === bottomRight && topRight === bottomLeft) {
    return `${topLeft}px ${topRight}px`
  }
  return `${topLeft}px ${topRight}px ${bottomRight}px ${bottomLeft}px`
}

/**
 * Per-corner border-radius generator with a live preview and ready-to-paste
 * CSS.
 */
export default function BorderRadiusTool(_props: ToolComponentProps) {
  const [corners, setCorners] = useState<Corners>(DEFAULTS)
  const [unit, setUnit] = useState<'px' | '%'>('px')

  const value = (n: number) => `${n}${unit}`
  const css = useMemo(
    () => `border-radius: ${radiusCss(corners).replace(/px/g, unit)};`,
    [corners, unit],
  )

  const allEqual = useMemo(() => {
    const values = Object.values(corners)
    return values.every((v) => v === values[0])
  }, [corners])

  const diagonal = useMemo(
    () =>
      corners.topLeft === corners.bottomRight && corners.topRight === corners.bottomLeft,
    [corners],
  )

  const setCorner = (key: keyof Corners, next: number) =>
    setCorners((prev) => ({ ...prev, [key]: next }))

  const reset = () => {
    setCorners(DEFAULTS)
    setUnit('px')
  }

  const applyAll = (next: number) =>
    setCorners({ topLeft: next, topRight: next, bottomRight: next, bottomLeft: next })

  const maxForUnit = unit === 'px' ? 200 : 50

  return (
    <ToolShell
      inputTitle="Corners"
      outputTitle="Preview & CSS"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div>
            <span className="label" id="br-unit-label">
              Unit
            </span>
            <div className="flex gap-2" role="group" aria-labelledby="br-unit-label">
              {(['px', '%'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  aria-pressed={unit === u}
                  className={`border-2 border-ink px-3 py-1 font-display text-xs font-bold ${
                    unit === u ? 'bg-accent-yellow' : 'bg-card hover:bg-accent-mint'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {CORNER_LABELS.map(({ key, label }) => (
            <RangeField
              key={key}
              label={label}
              htmlFor={`br-${key}`}
              min={0}
              max={maxForUnit}
              value={corners[key]}
              onChange={(v) => setCorner(key, v)}
              suffix={unit}
            />
          ))}

          <RangeField
            label="Set all corners"
            htmlFor="br-all"
            min={0}
            max={maxForUnit}
            value={corners.topLeft}
            onChange={applyAll}
            suffix={unit}
            hint="Drags every corner to the same radius."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          <div className="flex min-h-[220px] items-center justify-center border-2 border-ink bg-[#F7F5EF] p-8">
            <div
              className="h-36 w-52 border-2 border-ink bg-accent-blue"
              style={{
                borderTopLeftRadius: value(corners.topLeft),
                borderTopRightRadius: value(corners.topRight),
                borderBottomRightRadius: value(corners.bottomRight),
                borderBottomLeftRadius: value(corners.bottomLeft),
              }}
            />
          </div>

          <StatRow>
            <StatBox label="Top left" value={value(corners.topLeft)} tone="yellow" />
            <StatBox label="Top right" value={value(corners.topRight)} tone="blue" />
            <StatBox label="Bottom right" value={value(corners.bottomRight)} tone="coral" />
            <StatBox label="Bottom left" value={value(corners.bottomLeft)} tone="mint" />
          </StatRow>

          <div>
            <span className="label" id="br-css-label">
              CSS
            </span>
            <pre aria-labelledby="br-css-label" className="output-area whitespace-pre-wrap break-words">
              {css}
            </pre>
            <p className="hint mt-1">
              {allEqual
                ? 'All corners match, so the one-value shorthand is used.'
                : diagonal
                  ? 'Opposite corners match, so the two-value shorthand is used.'
                  : 'Corners differ, so the four-value longhand is used.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={css} label="Copy CSS" size="sm" />
            <DownloadButton value={css} filename="border-radius.css" label="Download" size="sm" />
          </div>
        </>
      }
    />
  )
}
