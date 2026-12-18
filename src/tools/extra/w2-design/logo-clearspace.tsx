import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { computeClearspace, type ClearspaceUnit } from './lib'
import { LiveRegion, NumberField, SegmentedControl, SelectField, SpecList } from './shared'

const DPI_OPTIONS = [
  { value: '72', label: '72 dpi — screen' },
  { value: '96', label: '96 dpi — web' },
  { value: '150', label: '150 dpi — retina' },
  { value: '300', label: '300 dpi — print' },
]

/**
 * Logo clearspace planner.
 *
 * Works out how much empty space must surround a logo, what unit that
 * space is measured in, and the smallest size the logo may still be used at.
 */
export default function LogoClearspacePlanner({ tool }: ToolComponentProps) {
  const [logoHeight, setLogoHeight] = useState(64)
  const [aspect, setAspect] = useState(2)
  const [unit, setUnit] = useState<ClearspaceUnit>('x-height')
  const [multiplier, setMultiplier] = useState(2)
  const [xHeightRatio, setXHeightRatio] = useState(0.5)
  const [minClear, setMinClear] = useState(16)
  const [minXHeight, setMinXHeight] = useState(9)
  const [dpi, setDpi] = useState('96')

  const result = useMemo(
    () =>
      computeClearspace({
        logoHeightPx: logoHeight,
        aspect,
        unit,
        multiplier,
        xHeightRatio,
        minClearPx: minClear,
        minXHeightPx: minXHeight,
        dpi: Number(dpi),
      }),
    [logoHeight, aspect, unit, multiplier, xHeightRatio, minClear, minXHeight, dpi],
  )

  const rules = useMemo(() => {
    const unitName = unit === 'x-height' ? 'x-height' : 'logo height'
    const lines = [
      `CLEARSPACE — ${tool.name.toUpperCase()}`,
      '',
      `Measure the logo's ${unitName}. The clearspace around the logo must be at least`,
      `${multiplier} × ${unitName} (${result.unitPx}px for a ${logoHeight}px tall logo).`,
      'Keep that distance on all four sides — top, bottom, left and right.',
      'Nothing enters the clearspace: no text, no rules, no other logos, no page edges.',
      '',
      'MINIMUM SIZE',
      `Smallest logo height: ${result.minLogoHeightPx}px (${result.minLogoHeightMm}mm at ${dpi}dpi)`,
      `Smallest logo width: ${result.minLogoWidthPx}px (${result.minLogoWidthMm}mm at ${dpi}dpi)`,
      `Binding constraint: ${result.bindingConstraint === 'clearspace' ? 'the clearspace must stay at least ' + minClear + 'px' : 'the x-height must stay at least ' + minXHeight + 'px'}`,
      '',
      'Below that size the clearspace — or the letterforms themselves — stop being legible.',
    ]
    return lines.join('\n')
  }, [tool.name, unit, multiplier, result, logoHeight, minClear, minXHeight, dpi])

  const logoWidth = Math.max(1, logoHeight * aspect)
  const diagramWidth = logoWidth + result.clearspacePx * 2
  const diagramHeight = logoHeight + result.clearspacePx * 2

  return (
    <ToolShell
      inputTitle="Logo"
      outputTitle={`${tool.name} rules`}
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <NumberField
            id="clearspace-height"
            label="Logo height (px)"
            value={logoHeight}
            min={8}
            max={1000}
            onChange={setLogoHeight}
          />
          <NumberField
            id="clearspace-aspect"
            label="Width ÷ height"
            value={aspect}
            min={0.1}
            max={10}
            step={0.1}
            onChange={setAspect}
            hint="Width of the artwork over its height."
          />
          <SegmentedControl
            id="clearspace-unit"
            label="Unit"
            value={unit}
            options={[
              { value: 'x-height', label: 'x-height' },
              { value: 'logo-height', label: 'Logo height' },
            ]}
            onChange={setUnit}
          />
          <NumberField
            id="clearspace-multiplier"
            label="Clearspace (× unit)"
            value={multiplier}
            min={0.25}
            max={6}
            step={0.25}
            onChange={setMultiplier}
          />
          <SelectField
            id="clearspace-dpi"
            label="Resolution"
            value={dpi}
            options={DPI_OPTIONS}
            onChange={setDpi}
          />
          <Button
            variant="secondary"
            onClick={() => {
              setLogoHeight(64)
              setAspect(2)
              setUnit('x-height')
              setMultiplier(2)
              setXHeightRatio(0.5)
              setMinClear(16)
              setMinXHeight(9)
              setDpi('96')
            }}
          >
            Reset
          </Button>
        </div>
      }
      input={
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <NumberField
              id="clearspace-xheight"
              label="x-height ÷ logo height"
              value={xHeightRatio}
              min={0.1}
              max={1}
              step={0.01}
              onChange={setXHeightRatio}
              hint="Used when the unit is the x-height."
            />
            <NumberField
              id="clearspace-min-clear"
              label="Minimum clearspace (px)"
              value={minClear}
              min={0}
              max={200}
              onChange={setMinClear}
            />
            <NumberField
              id="clearspace-min-x"
              label="Minimum x-height (px)"
              value={minXHeight}
              min={0}
              max={40}
              onChange={setMinXHeight}
            />
          </div>
          <div className="border-2 border-ink bg-card p-3">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Clearspace diagram
            </span>
            <svg
              viewBox={`0 0 ${diagramWidth} ${diagramHeight}`}
              className="mt-2 h-auto w-full max-w-[420px]"
              role="img"
              aria-label={`Logo with ${result.clearspacePx} pixels of clearspace on every side`}
            >
              <rect
                x={0}
                y={0}
                width={diagramWidth}
                height={diagramHeight}
                fill="none"
                stroke="#171717"
                strokeWidth={2}
                strokeDasharray="6 4"
              />
              <rect
                x={result.clearspacePx}
                y={result.clearspacePx}
                width={logoWidth}
                height={logoHeight}
                fill="#FFE45C"
                stroke="#171717"
                strokeWidth={2}
              />
              <text
                x={diagramWidth / 2}
                y={diagramHeight / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={Math.max(10, logoHeight * 0.22)}
                fill="#171717"
                fontFamily="monospace"
              >
                logo
              </text>
              <text
                x={result.clearspacePx / 2}
                y={diagramHeight / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={Math.max(9, result.clearspacePx * 0.6)}
                fill="#171717"
                fontFamily="monospace"
              >
                {result.clearspacePx}
              </text>
            </svg>
            <p className="hint mt-2">
              The dashed area is the clearspace. The number on the left is the
              distance to keep between the logo edge and anything else.
            </p>
          </div>
        </div>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Clearspace" value={`${result.clearspacePx}px`} tone="yellow" />
            <StatBox
              label="Min height"
              value={`${result.minLogoHeightPx}px`}
              tone="mint"
              hint={`${result.minLogoHeightMm}mm at ${dpi}dpi`}
            />
            <StatBox
              label="Min width"
              value={`${result.minLogoWidthPx}px`}
              tone="blue"
              hint={`${result.minLogoWidthMm}mm at ${dpi}dpi`}
            />
          </StatRow>
          <SpecList
            items={[
              { label: 'Unit', value: unit === 'x-height' ? 'x-height' : 'logo height' },
              { label: 'Unit size', value: `${result.unitPx}px` },
              { label: 'Clearspace', value: `${result.clearspacePx}px` },
              { label: 'Minimum logo height', value: `${result.minLogoHeightPx}px` },
              { label: 'Minimum logo width', value: `${result.minLogoWidthPx}px` },
              { label: 'Binding constraint', value: result.bindingConstraint },
            ]}
          />
          <ToolOutput
            value={rules}
            downloadName="logo-clearspace-rules.txt"
            emptyMessage="The clearspace rules appear here."
          />
        </LiveRegion>
      }
    />
  )
}
