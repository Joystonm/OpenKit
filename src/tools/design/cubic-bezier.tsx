import { useCallback, useMemo, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { RangeField } from './ui'

interface BezierPoint {
  x: number
  y: number
}

const VIEW = 100

const PRESETS: { label: string; value: string; p1: BezierPoint; p2: BezierPoint }[] = [
  { label: 'ease', value: 'ease', p1: { x: 0.25, y: 0.1 }, p2: { x: 0.25, y: 1 } },
  { label: 'ease-in', value: 'ease-in', p1: { x: 0.42, y: 0 }, p2: { x: 1, y: 1 } },
  { label: 'ease-out', value: 'ease-out', p1: { x: 0, y: 0 }, p2: { x: 0.58, y: 1 } },
  { label: 'ease-in-out', value: 'ease-in-out', p1: { x: 0.42, y: 0 }, p2: { x: 0.58, y: 1 } },
  { label: 'linear', value: 'linear', p1: { x: 0, y: 0 }, p2: { x: 1, y: 1 } },
]

/** Sample a cubic bezier at t, returning the x and y coordinates. */
function cubicBezierAt(t: number, p1: BezierPoint, p2: BezierPoint): { x: number; y: number } {
  const mt = 1 - t
  const b = 3 * mt * mt * t
  const c = 3 * mt * t * t
  const d = t * t * t
  return {
    x: b * p1.x + c * p2.x + d,
    y: b * p1.y + c * p2.y + d,
  }
}

function fmt(n: number): string {
  return String(Math.round(n * 1000) / 1000)
}

/**
 * Drag the two control points of a CSS `cubic-bezier()` timing function and
 * watch the animation curve it produces.
 */
export default function CubicBezierTool(_props: ToolComponentProps) {
  const [p1, setP1] = useState<BezierPoint>({ x: 0.42, y: 0 })
  const [p2, setP2] = useState<BezierPoint>({ x: 0.58, y: 1 })
  const [dragTarget, setDragTarget] = useState<'p1' | 'p2' | null>(null)
  const [duration, setDuration] = useState(1500)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const css = useMemo(
    () => `cubic-bezier(${fmt(p1.x)}, ${fmt(p1.y)}, ${fmt(p2.x)}, ${fmt(p2.y)})`,
    [p1, p2],
  )

  const path = useMemo(() => {
    const toPx = (v: number) => v * VIEW
    return `M 0 ${VIEW} C ${toPx(p1.x)} ${toPx(1 - p1.y)}, ${toPx(p2.x)} ${toPx(1 - p2.y)}, ${VIEW} 0`
  }, [p1, p2])

  const pointFromEvent = useCallback(
    (event: React.PointerEvent<SVGSVGElement>): BezierPoint | null => {
      const svg = svgRef.current
      if (!svg) return null
      const rect = svg.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return null
      const x = (event.clientX - rect.left) / rect.width
      const y = 1 - (event.clientY - rect.top) / rect.height
      return {
        x: Math.max(0, Math.min(1, x)),
        y: Math.max(0, Math.min(1, y)),
      }
    },
    [],
  )

  const onPointerDown = (target: 'p1' | 'p2', event: React.PointerEvent<SVGCircleElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragTarget(target)
  }

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTarget) return
    const next = pointFromEvent(event)
    if (!next) return
    if (dragTarget === 'p1') setP1(next)
    else setP2(next)
  }

  const onPointerUp = () => setDragTarget(null)

  const applyPreset = (label: string) => {
    const found = PRESETS.find((p) => p.label === label)
    if (!found) return
    setP1(found.p1)
    setP2(found.p2)
  }

  const reset = () => {
    setP1({ x: 0.42, y: 0 })
    setP2({ x: 0.58, y: 1 })
    setDuration(1500)
  }

  const toPx = (v: number) => v * VIEW

  // Sample the curve so the preview shows where the animation actually spends
  // its time rather than only the drawn path.
  const samples = useMemo(
    () =>
      Array.from({ length: 21 }, (_, i) => {
        const t = i / 20
        const pt = cubicBezierAt(t, p1, p2)
        return { x: toPx(pt.x), y: toPx(1 - pt.y) }
      }),
    [p1, p2],
  )

  return (
    <ToolShell
      inputTitle="Control points"
      outputTitle="Curve & CSS"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <div>
            <span className="label" id="cb-preset-label">
              Presets
            </span>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="cb-preset-label">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset.label)}
                  className="border-2 border-ink bg-card px-2 py-1 font-mono text-[11px] hover:bg-accent-yellow"
                >
                  {preset.value}
                </button>
              ))}
            </div>
          </div>

          <RangeField
            label="P1 x"
            htmlFor="cb-p1x"
            min={0}
            max={100}
            value={Math.round(p1.x * 100)}
            onChange={(v) => setP1((prev) => ({ ...prev, x: v / 100 }))}
          />
          <RangeField
            label="P1 y"
            htmlFor="cb-p1y"
            min={0}
            max={100}
            value={Math.round(p1.y * 100)}
            onChange={(v) => setP1((prev) => ({ ...prev, y: v / 100 }))}
          />
          <RangeField
            label="P2 x"
            htmlFor="cb-p2x"
            min={0}
            max={100}
            value={Math.round(p2.x * 100)}
            onChange={(v) => setP2((prev) => ({ ...prev, x: v / 100 }))}
          />
          <RangeField
            label="P2 y"
            htmlFor="cb-p2y"
            min={0}
            max={100}
            value={Math.round(p2.y * 100)}
            onChange={(v) => setP2((prev) => ({ ...prev, y: v / 100 }))}
          />

          <RangeField
            label="Preview duration"
            htmlFor="cb-duration"
            min={200}
            max={4000}
            step={100}
            value={duration}
            onChange={setDuration}
            suffix="ms"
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
          <div className="flex flex-col items-center gap-2 border-2 border-ink bg-card p-4">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${VIEW} ${VIEW}`}
              className="h-64 w-full touch-none"
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              role="img"
              aria-label="Cubic bezier editor — drag the coloured control points to change the curve"
            >
              <rect x={0} y={0} width={VIEW} height={VIEW} fill="#FFFDF7" />
              {[25, 50, 75].map((v) => (
                <g key={v}>
                  <line x1={v} y1={0} x2={v} y2={VIEW} stroke="#D9D5CB" strokeWidth={0.6} />
                  <line x1={0} y1={v} x2={VIEW} y2={v} stroke="#D9D5CB" strokeWidth={0.6} />
                </g>
              ))}
              <line x1={0} y1={VIEW} x2={VIEW} y2={0} stroke="#D9D5CB" strokeWidth={0.8} strokeDasharray="4 4" />
              <line
                x1={0}
                y1={VIEW}
                x2={toPx(p1.x)}
                y2={toPx(1 - p1.y)}
                stroke="#78A9FF"
                strokeWidth={0.8}
              />
              <line
                x1={VIEW}
                y1={0}
                x2={toPx(p2.x)}
                y2={toPx(1 - p2.y)}
                stroke="#FF8066"
                strokeWidth={0.8}
              />
              <path d={path} fill="none" stroke="#171717" strokeWidth={2} />
              {samples.map((s, i) => (
                <circle key={i} cx={s.x} cy={s.y} r={0.9} fill="#171717" opacity={0.55} />
              ))}
              <circle cx={0} cy={VIEW} r={3} fill="#171717" />
              <circle cx={VIEW} cy={0} r={3} fill="#171717" />
              <circle
                cx={toPx(p1.x)}
                cy={toPx(1 - p1.y)}
                r={4}
                fill="#78A9FF"
                stroke="#171717"
                strokeWidth={1.2}
                className="cursor-grab"
                onPointerDown={(e) => onPointerDown('p1', e)}
              />
              <circle
                cx={toPx(p2.x)}
                cy={toPx(1 - p2.y)}
                r={4}
                fill="#FF8066"
                stroke="#171717"
                strokeWidth={1.2}
                className="cursor-grab"
                onPointerDown={(e) => onPointerDown('p2', e)}
              />
            </svg>
            <p className="hint">
              Drag the blue (P1) and coral (P2) handles. Blue starts at 0,0 · coral ends at 1,1.
            </p>
          </div>

          <div className="border-2 border-ink bg-paper p-4">
            <span className="label">Timing preview</span>
            <div className="mt-1 w-64 overflow-hidden border-2 border-ink bg-card">
              <div
                className="h-12 w-12 rounded-full border-2 border-ink bg-accent-blue"
                style={{
                  animation: `openkit-bezier-preview ${duration}ms ${css} infinite alternate`,
                }}
              />
            </div>
            <style>{`@keyframes openkit-bezier-preview { from { transform: translateX(0); } to { transform: translateX(208px); } }`}</style>
            <p className="hint mt-2">
              The square travels across the track using your curve at {duration}ms per cycle.
            </p>
          </div>

          <StatRow>
            <StatBox label="P1" value={`${fmt(p1.x)}, ${fmt(p1.y)}`} tone="blue" />
            <StatBox label="P2" value={`${fmt(p2.x)}, ${fmt(p2.y)}`} tone="coral" />
            <StatBox label="Duration" value={`${duration}ms`} tone="yellow" />
            <StatBox label="Value" value={css} tone="mint" />
          </StatRow>

          <div>
            <span className="label" id="cb-css-label">
              CSS
            </span>
            <pre aria-labelledby="cb-css-label" className="output-area whitespace-pre-wrap break-words">
              {`transition-timing-function: ${css};`}
            </pre>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={css} label="Copy timing function" size="sm" />
            <DownloadButton
              value={`transition-timing-function: ${css};`}
              filename="cubic-bezier.css"
              label="Download"
              size="sm"
            />
          </div>
        </>
      }
    />
  )
}
