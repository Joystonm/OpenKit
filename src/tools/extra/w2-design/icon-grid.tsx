import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import {
  ICON_GRID_SIZES,
  ICON_SHAPES,
  buildIconGridSpec,
  iconOpticalOffset,
  iconSvgSnippet,
  type IconShapeId,
} from './lib'
import { LiveRegion, NumberField, SegmentedControl, SelectField, SpecList } from './shared'

/**
 * Icon grid builder.
 *
 * Snaps an icon to a pixel grid, works out the optical centring offset for
 * the shape in question and hands over the `viewBox` and SVG to use.
 */
export default function IconGridBuilder({ tool }: ToolComponentProps) {
  const [grid, setGrid] = useState(24)
  const [shape, setShape] = useState<IconShapeId>('square')
  const [manualX, setManualX] = useState(0)
  const [manualY, setManualY] = useState(0)

  const spec = useMemo(() => buildIconGridSpec(shape, grid), [shape, grid])

  const nudge = useMemo(() => iconOpticalOffset(shape, grid), [shape, grid])
  const offsetX = nudge.x + manualX
  const offsetY = nudge.y + manualY

  const inset = spec.inset
  const x0 = inset
  const y0 = inset
  const w = spec.keylineWidth
  const h = spec.keylineHeight

  const shapeNode = useMemo(() => {
    switch (shape) {
      case 'square':
        return <rect x={x0} y={y0} width={w} height={h} fill="#FFE45C" stroke="#171717" strokeWidth={2} />
      case 'rounded-square':
        return (
          <rect
            x={x0}
            y={y0}
            width={w}
            height={h}
            rx={grid * 0.12}
            fill="#FFE45C"
            stroke="#171717"
            strokeWidth={2}
          />
        )
      case 'circle':
        return (
          <circle
            cx={x0 + w / 2}
            cy={y0 + h / 2}
            r={w / 2}
            fill="#FFE45C"
            stroke="#171717"
            strokeWidth={2}
          />
        )
      case 'vertical-rect':
        return <rect x={x0} y={y0} width={w} height={h} fill="#FFE45C" stroke="#171717" strokeWidth={2} />
      case 'horizontal-rect':
        return <rect x={x0} y={y0} width={w} height={h} fill="#FFE45C" stroke="#171717" strokeWidth={2} />
      case 'triangle-up':
        return (
          <polygon
            points={`${x0},${y0 + h} ${x0 + w / 2},${y0} ${x0 + w},${y0 + h}`}
            fill="#FFE45C"
            stroke="#171717"
            strokeWidth={2}
          />
        )
      case 'triangle-right':
        return (
          <polygon
            points={`${x0},${y0} ${x0 + w},${y0 + h / 2} ${x0},${y0 + h}`}
            fill="#FFE45C"
            stroke="#171717"
            strokeWidth={2}
          />
        )
      case 'diamond':
        return (
          <polygon
            points={`${x0 + w / 2},${y0} ${x0 + w},${y0 + h / 2} ${x0 + w / 2},${y0 + h} ${x0},${y0 + h / 2}`}
            fill="#FFE45C"
            stroke="#171717"
            strokeWidth={2}
          />
        )
    }
  }, [shape, x0, y0, w, h, grid])

  const snippet = useMemo(
    () => iconSvgSnippet({ ...spec, offsetX, offsetY }),
    [spec, offsetX, offsetY],
  )

  const shapeNote = ICON_SHAPES.find((entry) => entry.id === shape)?.note ?? ''

  return (
    <ToolShell
      inputTitle="Icon"
      outputTitle={`${tool.name} output`}
      inputAccent="blue"
      outputAccent="yellow"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <SegmentedControl
            id="icon-grid-size"
            label="Pixel grid"
            value={String(grid)}
            options={ICON_GRID_SIZES.map((size) => ({
              value: String(size),
              label: `${size}px`,
            }))}
            onChange={(value) => setGrid(Number(value))}
          />
          <SelectField
            id="icon-shape"
            label="Icon shape"
            value={shape}
            options={ICON_SHAPES.map((entry) => ({
              value: entry.id,
              label: entry.label,
            }))}
            onChange={(value) => setShape(value as IconShapeId)}
            hint={shapeNote}
          />
          <Button
            variant="secondary"
            onClick={() => {
              setGrid(24)
              setShape('square')
              setManualX(0)
              setManualY(0)
            }}
          >
            Reset
          </Button>
        </div>
      }
      input={
        <div className="flex min-w-0 flex-col gap-4">
          <div className="border-2 border-ink bg-card p-3">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              {grid}px grid
            </span>
            <svg
              viewBox={`0 0 ${grid} ${grid}`}
              className="mt-2 h-auto w-full max-w-[260px]"
              role="img"
              aria-label={`${shape} icon on a ${grid} pixel grid, nudged ${offsetX} pixels across and ${offsetY} pixels down`}
            >
              <rect x={0} y={0} width={grid} height={grid} fill="#F7F5EF" stroke="#171717" strokeWidth={0.5} />
              {Array.from({ length: 7 }, (_, index) => (
                <line
                  key={`v${index}`}
                  x1={((index + 1) * grid) / 8}
                  x2={((index + 1) * grid) / 8}
                  y1={0}
                  y2={grid}
                  stroke="#171717"
                  strokeOpacity={0.12}
                  strokeWidth={0.25}
                />
              ))}
              {Array.from({ length: 7 }, (_, index) => (
                <line
                  key={`h${index}`}
                  y1={((index + 1) * grid) / 8}
                  y2={((index + 1) * grid) / 8}
                  x1={0}
                  x2={grid}
                  stroke="#171717"
                  strokeOpacity={0.12}
                  strokeWidth={0.25}
                />
              ))}
              <rect
                x={x0}
                y={y0}
                width={w}
                height={h}
                fill="none"
                stroke="#78A9FF"
                strokeWidth={0.5}
                strokeDasharray="1 1"
              />
              <g transform={`translate(${offsetX} ${offsetY})`}>{shapeNode}</g>
            </svg>
            <p className="hint mt-2">
              The blue dashed box is the keyline area — the space the artwork
              should live in. The shape sits inside it, offset so it looks
              centred rather than merely being centred.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <NumberField
              id="icon-nudge-x"
              label="Manual nudge X (px)"
              value={manualX}
              min={-12}
              max={12}
              step={0.5}
              onChange={setManualX}
            />
            <NumberField
              id="icon-nudge-y"
              label="Manual nudge Y (px)"
              value={manualY}
              min={-12}
              max={12}
              step={0.5}
              onChange={setManualY}
            />
          </div>
        </div>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Grid" value={`${grid}px`} tone="blue" />
            <StatBox
              label="Optical nudge"
              value={`${offsetX}, ${offsetY}`}
              tone="yellow"
              hint="x, y in grid pixels"
            />
            <StatBox label="Stroke" value={`${spec.strokeWidth}px`} tone="mint" />
          </StatRow>
          <SpecList
            items={[
              { label: 'viewBox', value: spec.viewBox },
              { label: 'Keyline box', value: `${spec.keylineWidth} × ${spec.keylineHeight}px` },
              { label: 'Keyline ratio', value: `${Math.round(spec.keylineRatio * 100)}% of grid` },
              { label: 'Padding to edge', value: `${inset}px` },
              { label: 'Stroke width', value: `${spec.strokeWidth}px` },
              { label: 'Optical nudge', value: `x ${offsetX}px, y ${offsetY}px` },
            ]}
          />
          <p className="hint">{spec.reason}</p>
          <ToolOutput
            value={snippet}
            downloadName="icon.svg"
            mime="image/svg+xml"
            emptyMessage="The SVG appears here."
          />
        </LiveRegion>
      }
    />
  )
}
