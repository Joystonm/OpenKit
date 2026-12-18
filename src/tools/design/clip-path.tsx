import { useCallback, useMemo, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { SelectField } from './ui'

type Point = { x: number; y: number }

interface Preset {
  label: string
  points: Point[]
}

/**
 * Clip-path presets expressed as normalised (0–100) polygon vertices.
 */
const PRESETS: Preset[] = [
  {
    label: 'Rectangle',
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ],
  },
  {
    label: 'Circle (12-gon)',
    points: Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * Math.PI * 2 - Math.PI / 2
      return { x: 50 + 48 * Math.cos(angle), y: 50 + 48 * Math.sin(angle) }
    }),
  },
  {
    label: 'Ellipse (16-gon)',
    points: Array.from({ length: 16 }, (_, i) => {
      const angle = (i / 16) * Math.PI * 2 - Math.PI / 2
      return { x: 50 + 48 * Math.cos(angle), y: 50 + 36 * Math.sin(angle) }
    }),
  },
  {
    label: '5-point star',
    points: Array.from({ length: 10 }, (_, i) => {
      const angle = (i / 10) * Math.PI * 2 - Math.PI / 2
      const radius = i % 2 === 0 ? 48 : 20
      return { x: 50 + radius * Math.cos(angle), y: 50 + radius * Math.sin(angle) }
    }),
  },
  {
    label: 'Arrow',
    points: [
      { x: 0, y: 35 },
      { x: 60, y: 35 },
      { x: 60, y: 10 },
      { x: 100, y: 50 },
      { x: 60, y: 90 },
      { x: 60, y: 65 },
      { x: 0, y: 65 },
    ],
  },
  {
    label: 'Hexagon',
    points: Array.from({ length: 6 }, (_, i) => {
      const angle = (i / 6) * Math.PI * 2 - Math.PI / 2
      return { x: 50 + 48 * Math.cos(angle), y: 50 + 48 * Math.sin(angle) }
    }),
  },
  {
    label: 'Heart',
    points: [
      { x: 50, y: 92 },
      { x: 12, y: 55 },
      { x: 12, y: 32 },
      { x: 30, y: 18 },
      { x: 50, y: 32 },
      { x: 70, y: 18 },
      { x: 88, y: 32 },
      { x: 88, y: 55 },
    ],
  },
  {
    label: 'Cross',
    points: [
      { x: 36, y: 0 },
      { x: 64, y: 0 },
      { x: 64, y: 36 },
      { x: 100, y: 36 },
      { x: 100, y: 64 },
      { x: 64, y: 64 },
      { x: 64, y: 100 },
      { x: 36, y: 100 },
      { x: 36, y: 64 },
      { x: 0, y: 64 },
      { x: 0, y: 36 },
      { x: 36, y: 36 },
    ],
  },
  {
    label: 'Chevron',
    points: [
      { x: 0, y: 0 },
      { x: 70, y: 0 },
      { x: 100, y: 50 },
      { x: 70, y: 100 },
      { x: 0, y: 100 },
      { x: 30, y: 50 },
    ],
  },
  {
    label: 'Triangle',
    points: [
      { x: 50, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ],
  },
]

const VIEW = 100

function round(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * Interactive polygon editor for `clip-path: polygon(...)`.
 * Drag the vertices on the canvas and copy the CSS.
 */
export default function ClipPathTool(_props: ToolComponentProps) {
  const [points, setPoints] = useState<Point[]>(PRESETS[4].points)
  const [preset, setPreset] = useState('Arrow')
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const polygon = useMemo(
    () => points.map((p) => `${round(p.x)}% ${round(p.y)}%`).join(', '),
    [points],
  )

  const css = `clip-path: polygon(${polygon});`

  const pointFromEvent = useCallback((event: React.PointerEvent<SVGSVGElement>): Point | null => {
    const svg = svgRef.current
    if (!svg) return null
    const rect = svg.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    const x = ((event.clientX - rect.left) / rect.width) * VIEW
    const y = ((event.clientY - rect.top) / rect.height) * VIEW
    return {
      x: Math.max(0, Math.min(VIEW, x)),
      y: Math.max(0, Math.min(VIEW, y)),
    }
  }, [])

  const onPointerDown = (index: number, event: React.PointerEvent<SVGCircleElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragIndex(index)
  }

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (dragIndex === null) return
    const next = pointFromEvent(event)
    if (!next) return
    setPoints((prev) => prev.map((p, i) => (i === dragIndex ? next : p)))
  }

  const onPointerUp = () => setDragIndex(null)

  const addPoint = () => {
    setPoints((prev) => [...prev, { x: 50, y: 50 }])
  }

  const removePoint = (index: number) => {
    setPoints((prev) => (prev.length <= 3 ? prev : prev.filter((_, i) => i !== index)))
  }

  const applyPreset = (label: string) => {
    const found = PRESETS.find((p) => p.label === label)
    if (!found) return
    setPreset(label)
    setPoints(found.points.map((p) => ({ ...p })))
  }

  const reset = () => {
    setPreset('Arrow')
    setPoints(PRESETS[4].points.map((p) => ({ ...p })))
  }

  return (
    <ToolShell
      inputTitle="Shape"
      outputTitle="Preview & CSS"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Preset"
            htmlFor="cp-preset"
            value={preset}
            onChange={applyPreset}
            options={PRESETS.map((p) => ({ value: p.label, label: p.label }))}
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={addPoint}>
              Add point
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <p className="hint">
            {points.length} point{points.length === 1 ? '' : 's'}. Drag a handle on the canvas to
            reshape it. {points.length <= 3 ? 'A polygon needs at least 3 points.' : ''}
          </p>

          <div className="max-h-64 overflow-auto border-2 border-ink">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-ink bg-accent-yellow text-left">
                  <th className="px-2 py-1.5 font-display text-xs uppercase tracking-wide">Point</th>
                  <th className="px-2 py-1.5 font-display text-xs uppercase tracking-wide">X %</th>
                  <th className="px-2 py-1.5 font-display text-xs uppercase tracking-wide">Y %</th>
                  <th className="px-2 py-1.5" />
                </tr>
              </thead>
              <tbody>
                {points.map((p, i) => (
                  <tr key={i} className="border-b border-ink-200 last:border-b-0">
                    <td className="px-2 py-1 font-display text-xs font-bold">{i + 1}</td>
                    <td className="px-2 py-1">
                      <input
                        aria-label={`X percentage for point ${i + 1}`}
                        type="number"
                        min={0}
                        max={100}
                        step={0.1}
                        value={round(p.x)}
                        onChange={(e) =>
                          setPoints((prev) =>
                            prev.map((q, j) =>
                              j === i
                                ? { ...q, x: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }
                                : q,
                            ),
                          )
                        }
                        className="input w-20 px-2 py-1 font-mono text-[12px]"
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        aria-label={`Y percentage for point ${i + 1}`}
                        type="number"
                        min={0}
                        max={100}
                        step={0.1}
                        value={round(p.y)}
                        onChange={(e) =>
                          setPoints((prev) =>
                            prev.map((q, j) =>
                              j === i
                                ? { ...q, y: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }
                                : q,
                            ),
                          )
                        }
                        className="input w-20 px-2 py-1 font-mono text-[12px]"
                      />
                    </td>
                    <td className="px-2 py-1 text-right">
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => removePoint(i)}
                        disabled={points.length <= 3}
                        aria-label={`Remove point ${i + 1}`}
                      >
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      }
      output={
        <>
          <div className="flex min-h-[280px] items-center justify-center border-2 border-ink bg-[#F7F5EF] p-6">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${VIEW} ${VIEW}`}
              className="h-64 w-64 touch-none border-2 border-ink bg-card"
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              role="img"
              aria-label="Polygon editor — drag the square handles to reshape the clip path"
            >
              <polygon
                points={points.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="#9FE3BE"
                stroke="#171717"
                strokeWidth={1.5}
              />
              {points.map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={3.2}
                  fill="#FFE45C"
                  stroke="#171717"
                  strokeWidth={1.2}
                  className="cursor-grab"
                  onPointerDown={(e) => onPointerDown(i, e)}
                />
              ))}
            </svg>
          </div>

          <div className="flex min-h-[140px] items-center justify-center border-2 border-ink bg-card">
            <div
              className="flex h-28 w-44 items-center justify-center bg-accent-blue px-3 text-center font-display text-sm font-bold"
              style={{ clipPath: `polygon(${polygon})` }}
            >
              Clipped
            </div>
          </div>

          <StatRow>
            <StatBox label="Points" value={points.length} tone="yellow" />
            <StatBox label="Preset" value={preset} tone="blue" />
            <StatBox label="X range" value={`${round(minX(points))}–${round(maxX(points))}%`} tone="coral" />
            <StatBox label="Y range" value={`${round(minY(points))}–${round(maxY(points))}%`} tone="mint" />
          </StatRow>

          <div>
            <span className="label" id="cpath-css-label">
              CSS
            </span>
            <pre aria-labelledby="cpath-css-label" className="output-area whitespace-pre-wrap break-words">
              {css}
            </pre>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={css} label="Copy CSS" size="sm" />
            <DownloadButton value={css} filename="clip-path.css" label="Download" size="sm" />
          </div>
        </>
      }
    />
  )
}

function minX(points: Point[]): number {
  return points.length ? Math.min(...points.map((p) => p.x)) : 0
}
function maxX(points: Point[]): number {
  return points.length ? Math.max(...points.map((p) => p.x)) : 0
}
function minY(points: Point[]): number {
  return points.length ? Math.min(...points.map((p) => p.y)) : 0
}
function maxY(points: Point[]): number {
  return points.length ? Math.max(...points.map((p) => p.y)) : 0
}
