import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { buildCardSpec, type CardShadow, type CardVariant } from './lib'
import { ColorField, LiveRegion, NumberField, SegmentedControl, SelectField, SpecList } from './shared'

const SHADOW_OPTIONS: { value: CardShadow; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'subtle', label: 'Subtle' },
  { value: 'medium', label: 'Medium' },
  { value: 'bold', label: 'Bold' },
  { value: 'custom', label: 'Custom' },
]

/**
 * Card layout spec generator.
 *
 * Turns a handful of design decisions into the exact padding, radius, border
 * and shadow a card component should use, plus the CSS to paste in.
 */
export default function CardSpecGenerator({ tool }: ToolComponentProps) {
  const [variant, setVariant] = useState<CardVariant>('regular')
  const [scale, setScale] = useState(1)
  const [radius, setRadius] = useState(12)
  const [borderWidth, setBorderWidth] = useState(2)
  const [borderColor, setBorderColor] = useState('#171717')
  const [background, setBackground] = useState('#FFFFFF')
  const [shadow, setShadow] = useState<CardShadow>('medium')
  const [shadowX, setShadowX] = useState(0)
  const [shadowY, setShadowY] = useState(8)
  const [shadowBlur, setShadowBlur] = useState(24)
  const [shadowSpread, setShadowSpread] = useState(-4)
  const [shadowColor, setShadowColor] = useState('rgba(16, 24, 40, 0.12)')
  const [gap, setGap] = useState<number | null>(null)
  const [maxWidth, setMaxWidth] = useState(360)

  const spec = useMemo(
    () =>
      buildCardSpec({
        variant,
        scale,
        radius,
        borderWidth,
        borderColor,
        background,
        shadow,
        shadowOffsetX: shadowX,
        shadowOffsetY: shadowY,
        shadowBlur,
        shadowSpread,
        shadowColor,
        gap,
        maxWidth,
      }),
    [
      variant,
      scale,
      radius,
      borderWidth,
      borderColor,
      background,
      shadow,
      shadowX,
      shadowY,
      shadowBlur,
      shadowSpread,
      shadowColor,
      gap,
      maxWidth,
    ],
  )

  return (
    <ToolShell
      inputTitle="Card"
      outputTitle={`${tool.name} output`}
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <SegmentedControl
            id="card-variant"
            label="Density"
            value={variant}
            options={[
              { value: 'compact', label: 'Compact' },
              { value: 'regular', label: 'Regular' },
              { value: 'spacious', label: 'Spacious' },
            ]}
            onChange={setVariant}
          />
          <NumberField
            id="card-scale"
            label="Scale"
            value={scale}
            min={0.5}
            max={2}
            step={0.05}
            onChange={setScale}
            hint="Multiplies the density's padding and gap."
          />
          <NumberField
            id="card-radius"
            label="Radius (px)"
            value={radius}
            min={0}
            max={64}
            onChange={setRadius}
          />
          <NumberField
            id="card-border"
            label="Border (px)"
            value={borderWidth}
            min={0}
            max={8}
            onChange={setBorderWidth}
          />
          <SelectField
            id="card-shadow"
            label="Shadow"
            value={shadow}
            options={SHADOW_OPTIONS}
            onChange={(value) => setShadow(value as CardShadow)}
          />
          <Button
            variant="secondary"
            onClick={() => {
              setVariant('regular')
              setScale(1)
              setRadius(12)
              setBorderWidth(2)
              setBorderColor('#171717')
              setBackground('#FFFFFF')
              setShadow('medium')
              setShadowX(0)
              setShadowY(8)
              setShadowBlur(24)
              setShadowSpread(-4)
              setShadowColor('rgba(16, 24, 40, 0.12)')
              setGap(null)
              setMaxWidth(360)
            }}
          >
            Reset
          </Button>
        </div>
      }
      input={
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <ColorField
              id="card-bg"
              label="Background"
              value={background}
              onChange={setBackground}
            />
            <ColorField
              id="card-border-color"
              label="Border colour"
              value={borderColor}
              onChange={setBorderColor}
            />
          </div>
          {shadow === 'custom' && (
            <div className="flex flex-wrap items-end gap-4">
              <NumberField id="card-shadow-x" label="Offset X" value={shadowX} min={-64} max={64} onChange={setShadowX} />
              <NumberField id="card-shadow-y" label="Offset Y" value={shadowY} min={-64} max={64} onChange={setShadowY} />
              <NumberField id="card-shadow-blur" label="Blur" value={shadowBlur} min={0} max={128} onChange={setShadowBlur} />
              <NumberField id="card-shadow-spread" label="Spread" value={shadowSpread} min={-64} max={64} onChange={setShadowSpread} />
              <TextShadowColor value={shadowColor} onChange={setShadowColor} />
            </div>
          )}
          <div className="flex flex-wrap items-end gap-4">
            <NumberField
              id="card-gap"
              label="Gap override (px)"
              value={gap ?? -1}
              min={-1}
              max={64}
              onChange={(value) => setGap(value < 0 ? null : value)}
              hint="-1 keeps the density's gap."
            />
            <NumberField
              id="card-max"
              label="Max width (px)"
              value={maxWidth}
              min={120}
              max={1200}
              onChange={setMaxWidth}
            />
          </div>
        </div>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Padding" value={`${spec.padding}px`} tone="coral" />
            <StatBox label="Gap" value={`${spec.gap}px`} tone="yellow" />
            <StatBox label="Radius" value={`${spec.radius}px`} tone="mint" />
          </StatRow>
          <div className="border-2 border-ink bg-paper p-4">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Preview
            </span>
            <div
              className="mt-2 flex flex-col"
              style={{
                maxWidth: `${spec.maxWidth}px`,
                padding: `${spec.padding}px`,
                gap: `${spec.gap}px`,
                background: spec.background,
                border: spec.borderWidth > 0 ? `${spec.borderWidth}px solid ${spec.borderColor}` : 'none',
                borderRadius: `${spec.radius}px`,
                boxShadow: spec.shadow,
              }}
            >
              <span className="font-display text-base font-bold text-ink">
                Card title
              </span>
              <span className="text-sm text-ink-600">
                Body copy sits at {spec.gap}px from the title, padded by{' '}
                {spec.padding}px on every side.
              </span>
              <span className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-sm btn-default">
                  Primary action
                </button>
                <button type="button" className="btn btn-sm btn-secondary">
                  Secondary
                </button>
              </span>
            </div>
          </div>
          <SpecList
            items={[
              { label: 'Padding', value: `${spec.padding}px` },
              { label: 'Gap', value: `${spec.gap}px` },
              { label: 'Radius', value: `${spec.radius}px` },
              { label: 'Border', value: spec.borderWidth > 0 ? `${spec.borderWidth}px solid ${spec.borderColor}` : 'none' },
              { label: 'Background', value: spec.background },
              { label: 'Shadow', value: spec.shadow },
              { label: 'Max width', value: `${spec.maxWidth}px` },
            ]}
          />
          <ToolOutput
            value={spec.css}
            downloadName="card.css"
            mime="text/css"
            emptyMessage="The CSS appears here."
          />
          <p className="hint">
            The density presets set the padding and gap; every other value stays
            under your control. The preview is rendered with the exact values in
            the spec.
          </p>
        </LiveRegion>
      }
    />
  )
}

/** The shadow colour is often an rgba() value, so it needs its own field. */
function TextShadowColor({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor="card-shadow-color">
        Shadow colour
      </label>
      <input
        id="card-shadow-color"
        type="text"
        className="input w-48 font-mono"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
      />
      <p className="hint mt-1">Any CSS colour, including rgba().</p>
    </div>
  )
}
