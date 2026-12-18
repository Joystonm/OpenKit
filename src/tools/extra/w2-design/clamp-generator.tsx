import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { buildClamp, clampDeclaration, clampValueAt } from './lib'
import { LiveRegion, NumberField, SegmentedControl, SelectField, SpecList } from './shared'

const PROPERTIES = [
  { value: 'font-size', label: 'font-size' },
  { value: 'padding', label: 'padding' },
  { value: 'gap', label: 'gap' },
  { value: 'width', label: 'width' },
  { value: 'border-radius', label: 'border-radius' },
  { value: 'line-height', label: 'line-height' },
]

const SAMPLE_WIDTHS = [320, 480, 768, 1024, 1280, 1440, 1920]

/**
 * CSS clamp() generator.
 *
 * Interpolates a size between a minimum and a maximum across a viewport
 * range and writes the fluid `clamp()` value.
 */
export default function ClampGenerator({ tool }: ToolComponentProps) {
  const [minPx, setMinPx] = useState(16)
  const [maxPx, setMaxPx] = useState(48)
  const [minViewport, setMinViewport] = useState(320)
  const [maxViewport, setMaxViewport] = useState(1280)
  const [property, setProperty] = useState('font-size')
  const [useRem, setUseRem] = useState(true)

  const result = useMemo(
    () =>
      buildClamp({
        minPx,
        maxPx,
        minViewportPx: minViewport,
        maxViewportPx: maxViewport,
        useRem,
      }),
    [minPx, maxPx, minViewport, maxViewport, useRem],
  )

  const declaration = useMemo(
    () => clampDeclaration(result, property),
    [result, property],
  )

  const samples = useMemo(
    () =>
      SAMPLE_WIDTHS.map((width) => ({
        width,
        value: clampValueAt(result, width),
      })),
    [result],
  )

  const graphWidth = 320
  const graphHeight = 140
  const graphPoints = useMemo(() => {
    const span = result.maxViewportPx - result.minViewportPx
    const sizeSpan = Math.max(1, result.maxPx - result.minPx)
    const points: string[] = []
    for (let step = 0; step <= 40; step += 1) {
      const viewport = result.minViewportPx + (span * step) / 40
      const value = result.intercept + result.slope * viewport
      const x = (step / 40) * graphWidth
      const y = graphHeight - ((value - result.minPx) / sizeSpan) * graphHeight
      points.push(`${x.toFixed(1)},${y.toFixed(1)}`)
    }
    return points.join(' ')
  }, [result])

  return (
    <ToolShell
      inputTitle="Fluid range"
      outputTitle={`${tool.name} output`}
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <NumberField
            id="clamp-min"
            label="Minimum size (px)"
            value={minPx}
            min={1}
            max={400}
            onChange={setMinPx}
          />
          <NumberField
            id="clamp-max"
            label="Maximum size (px)"
            value={maxPx}
            min={1}
            max={600}
            onChange={setMaxPx}
          />
          <NumberField
            id="clamp-min-vw"
            label="Smallest viewport (px)"
            value={minViewport}
            min={120}
            max={2560}
            onChange={setMinViewport}
          />
          <NumberField
            id="clamp-max-vw"
            label="Largest viewport (px)"
            value={maxViewport}
            min={320}
            max={3840}
            onChange={setMaxViewport}
          />
          <SelectField
            id="clamp-property"
            label="CSS property"
            value={property}
            options={PROPERTIES}
            onChange={setProperty}
          />
          <SegmentedControl
            id="clamp-unit"
            label="Unit"
            value={useRem ? 'rem' : 'px'}
            options={[
              { value: 'rem', label: 'rem' },
              { value: 'px', label: 'px' },
            ]}
            onChange={(value) => setUseRem(value === 'rem')}
          />
          <Button
            variant="secondary"
            onClick={() => {
              setMinPx(16)
              setMaxPx(48)
              setMinViewport(320)
              setMaxViewport(1280)
              setProperty('font-size')
              setUseRem(true)
            }}
          >
            Reset
          </Button>
        </div>
      }
      input={
        <div className="flex min-w-0 flex-col gap-3">
          <p className="hint">
            The size moves linearly from the minimum at the smallest viewport to
            the maximum at the largest. Below the range the minimum applies,
            above it the maximum does.
          </p>
          <div className="border-2 border-ink bg-card p-3">
            <svg
              viewBox={`0 0 ${graphWidth} ${graphHeight}`}
              className="h-auto w-full max-w-[340px]"
              role="img"
              aria-label={`Size rises from ${result.minPx} pixels at ${result.minViewportPx} pixels wide to ${result.maxPx} pixels at ${result.maxViewportPx} pixels wide`}
            >
              <rect x={0} y={0} width={graphWidth} height={graphHeight} fill="#F7F5EF" stroke="#171717" strokeWidth={1} />
              <polyline points={graphPoints} fill="none" stroke="#171717" strokeWidth={2} />
              <circle
                cx={0}
                cy={graphHeight}
                r={4}
                fill="#FFE45C"
                stroke="#171717"
                strokeWidth={1.5}
              />
              <circle
                cx={graphWidth}
                cy={0}
                r={4}
                fill="#9FE3BE"
                stroke="#171717"
                strokeWidth={1.5}
              />
              <text x={6} y={16} fontSize={11} fontFamily="monospace" fill="#171717">
                {result.maxPx}px
              </text>
              <text x={6} y={graphHeight - 6} fontSize={11} fontFamily="monospace" fill="#171717">
                {result.minPx}px
              </text>
            </svg>
            <p className="hint mt-2">
              Left edge: {result.minViewportPx}px viewport. Right edge:{' '}
              {result.maxViewportPx}px viewport.
            </p>
          </div>
        </div>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Slope" value={result.slope.toFixed(4)} tone="blue" hint="px per px" />
            <StatBox label="Intercept" value={`${result.intercept}px`} tone="yellow" />
            <StatBox label="vw term" value={`${result.vwTerm}vw`} tone="mint" />
          </StatRow>
          <SpecList
            items={[
              { label: 'Minimum', value: `${result.minPx}px at ${result.minViewportPx}px viewport` },
              { label: 'Maximum', value: `${result.maxPx}px at ${result.maxViewportPx}px viewport` },
              { label: 'clamp() value', value: result.css },
            ]}
          />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">Resolved size at common viewport widths</caption>
              <thead>
                <tr className="border-b-2 border-ink">
                  <th scope="col" className="py-1 pr-3 font-display text-xs uppercase tracking-wider text-ink-600">
                    Viewport
                  </th>
                  <th scope="col" className="py-1 pr-3 font-display text-xs uppercase tracking-wider text-ink-600">
                    Size
                  </th>
                  <th scope="col" className="py-1 font-display text-xs uppercase tracking-wider text-ink-600">
                    In rem
                  </th>
                </tr>
              </thead>
              <tbody>
                {samples.map((sample) => (
                  <tr key={sample.width} className="border-b border-ink-200">
                    <td className="py-1 pr-3 font-mono text-xs">{sample.width}px</td>
                    <td className="py-1 pr-3 font-mono text-xs">{sample.value}px</td>
                    <td className="py-1 font-mono text-xs">
                      {Math.round((sample.value / 16) * 1000) / 1000}rem
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ToolOutput
            value={declaration}
            downloadName="clamp.css"
            mime="text/css"
            emptyMessage="The CSS appears here."
          />
          <p className="hint">
            The first declaration is a static fallback for browsers without
            clamp(); the second one is the fluid value.
          </p>
        </LiveRegion>
      }
    />
  )
}
