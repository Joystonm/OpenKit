import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { RangeField, SelectField } from './ui'
import { parseColor, toHex } from './color-utils'
import type { RGB } from './color-utils'

type GradientType = 'linear' | 'radial' | 'conic'

interface Stop {
  id: number
  color: string
  position: number
}

const ANGLE_PRESETS: { label: string; value: number }[] = [
  { label: '0° →', value: 0 },
  { label: '45° ↘', value: 45 },
  { label: '90° ↓', value: 90 },
  { label: '135° ↙', value: 135 },
  { label: '180° ←', value: 180 },
  { label: '225° ↖', value: 225 },
  { label: '270° ↑', value: 270 },
  { label: '315° ↗', value: 315 },
]

const GRADIENT_TYPES: { value: GradientType; label: string }[] = [
  { value: 'linear', label: 'Linear' },
  { value: 'radial', label: 'Radial' },
  { value: 'conic', label: 'Conic' },
]

let stopCounter = 0
function makeStop(color: string, position: number): Stop {
  stopCounter += 1
  return { id: stopCounter, color, position }
}

/**
 * Build linear, radial and conic gradients with any number of colour stops,
 * and preview them live.
 */
export default function GradientGeneratorTool(_props: ToolComponentProps) {
  const [type, setType] = useState<GradientType>('linear')
  const [angle, setAngle] = useState(90)
  const [shape, setShape] = useState('circle')
  const [extent, setExtent] = useState('farthest-corner')
  const [stops, setStops] = useState<Stop[]>([
    makeStop('#3B82F6', 0),
    makeStop('#9FE3BE', 100),
  ])
  const [error, setError] = useState<string | null>(null)

  const resolvedStops = useMemo(() => {
    const parsed: { rgb: RGB; position: number; color: string }[] = []
    for (const stop of stops) {
      const value = parseColor(stop.color)
      if (!value) return null
      parsed.push({ rgb: value, position: stop.position, color: stop.color })
    }
    return parsed
  }, [stops])

  const badStop = useMemo(() => {
    for (const stop of stops) {
      if (!parseColor(stop.color)) return stop.color
    }
    return null
  }, [stops])

  useEffect(() => {
    setError(badStop ? `"${badStop}" is not a valid colour.` : null)
  }, [badStop])

  const css = useMemo(() => {
    if (!resolvedStops) return ''
    const list = [...resolvedStops]
      .sort((a, b) => a.position - b.position)
      .map((s) => `${s.color} ${Math.round(s.position)}%`)
      .join(', ')

    switch (type) {
      case 'linear':
        return `linear-gradient(${Math.round(angle)}deg, ${list})`
      case 'radial':
        return `radial-gradient(${shape} ${extent}, ${list})`
      case 'conic':
        return `conic-gradient(from ${Math.round(angle)}deg at 50% 50%, ${list})`
    }
  }, [resolvedStops, type, angle, shape, extent])

  const updateStop = (id: number, patch: Partial<Stop>) => {
    setStops((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  }

  const addStop = () => {
    const last = stops[stops.length - 1]
    const next = last ? Math.min(100, last.position + 20) : 50
    setStops((prev) => [...prev, makeStop(last ? last.color : '#3B82F6', next)])
  }

  const removeStop = (id: number) => {
    setStops((prev) => (prev.length <= 2 ? prev : prev.filter((s) => s.id !== id)))
  }

  const reset = () => {
    setType('linear')
    setAngle(90)
    setShape('circle')
    setExtent('farthest-corner')
    setStops([makeStop('#3B82F6', 0), makeStop('#9FE3BE', 100)])
    setError(null)
  }

  const cssBlock = `background: ${css};`

  return (
    <ToolShell
      inputTitle="Gradient"
      outputTitle="Preview & CSS"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Gradient type"
            htmlFor="gg-type"
            value={type}
            onChange={setType}
            options={GRADIENT_TYPES}
          />

          {type === 'linear' && (
            <RangeField
              label="Angle"
              htmlFor="gg-angle"
              min={0}
              max={360}
              value={angle}
              onChange={setAngle}
              suffix="°"
            />
          )}

          {type === 'radial' && (
            <>
              <SelectField
                label="Shape"
                htmlFor="gg-shape"
                value={shape}
                onChange={setShape}
                options={[
                  { value: 'circle', label: 'Circle' },
                  { value: 'ellipse', label: 'Ellipse' },
                ]}
              />
              <SelectField
                label="Size"
                htmlFor="gg-extent"
                value={extent}
                onChange={setExtent}
                options={[
                  { value: 'farthest-corner', label: 'Farthest corner' },
                  { value: 'farthest-side', label: 'Farthest side' },
                  { value: 'closest-corner', label: 'Closest corner' },
                  { value: 'closest-side', label: 'Closest side' },
                ]}
              />
            </>
          )}

          {type === 'conic' && (
            <RangeField
              label="Start angle"
              htmlFor="gg-conic-angle"
              min={0}
              max={360}
              value={angle}
              onChange={setAngle}
              suffix="°"
            />
          )}

          {type === 'linear' && (
            <div>
              <span className="label">Angle presets</span>
              <div className="flex flex-wrap gap-2">
                {ANGLE_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setAngle(preset.value)}
                    className={`border-2 border-ink px-2 py-1 font-display text-xs font-bold ${
                      angle === preset.value ? 'bg-accent-yellow' : 'bg-card hover:bg-accent-mint'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="label mb-0">Colour stops</span>
              <Button variant="secondary" size="sm" onClick={addStop}>
                Add stop
              </Button>
            </div>
            <div className="flex flex-col gap-2">
              {stops.map((stop) => (
                <div
                  key={stop.id}
                  className="flex flex-col gap-2 border-2 border-ink bg-card p-2 sm:flex-row sm:items-end"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label={`Colour for stop at ${stop.position}%`}
                      value={/^#[0-9a-fA-F]{6}$/.test(stop.color) ? stop.color : '#3B82F6'}
                      onChange={(e) => updateStop(stop.id, { color: e.target.value.toUpperCase() })}
                      className="h-10 w-12 shrink-0 cursor-pointer border-2 border-ink bg-card p-0"
                    />
                    <input
                      aria-label={`Hex value for stop at ${stop.position}%`}
                      className="input font-mono text-[13px]"
                      value={stop.color}
                      onChange={(e) => updateStop(stop.id, { color: e.target.value })}
                    />
                  </div>
                  <div className="flex items-center gap-2 sm:flex-1">
                    <label className="hint" htmlFor={`gg-pos-${stop.id}`}>
                      Position
                    </label>
                    <input
                      id={`gg-pos-${stop.id}`}
                      type="range"
                      min={0}
                      max={100}
                      value={stop.position}
                      onChange={(e) => updateStop(stop.id, { position: Number(e.target.value) })}
                      className="h-2 flex-1 cursor-pointer appearance-none border-2 border-ink bg-card"
                    />
                    <span className="w-12 shrink-0 border-2 border-ink bg-card px-1 py-1 text-center font-mono text-[11px] font-bold">
                      {stop.position}%
                    </span>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => removeStop(stop.id)}
                    disabled={stops.length <= 2}
                    aria-label={`Remove colour stop at ${stop.position}%`}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          <div
            className="h-52 w-full border-2 border-ink"
            style={resolvedStops ? { background: css } : undefined}
          />

          {error && <ErrorState title="Invalid colour" message={error} />}

          <StatRow>
            <StatBox label="Type" value={type} tone="yellow" />
            <StatBox label="Stops" value={stops.length} tone="blue" />
            <StatBox
              label={type === 'conic' ? 'Start' : 'Angle'}
              value={`${angle}°`}
              tone="coral"
            />
            <StatBox
              label="Colours"
              value={resolvedStops ? resolvedStops.map((s) => toHex(s.rgb)).join(' → ') : '—'}
              tone="mint"
            />
          </StatRow>

          <div>
            <span className="label" id="gg-css-label">
              CSS
            </span>
            <pre
              aria-labelledby="gg-css-label"
              className="output-area max-h-40 overflow-auto whitespace-pre-wrap break-words"
            >
              {cssBlock}
            </pre>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={css} label="Copy gradient" size="sm" />
            <CopyButton value={cssBlock} label="Copy CSS rule" size="sm" />
            <DownloadButton value={cssBlock} filename="gradient.css" label="Download" size="sm" />
          </div>
        </>
      }
    />
  )
}
