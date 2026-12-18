import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { buildSpacingScale, spacingScaleCss } from './lib'
import { LiveRegion, NumberField, SegmentedControl, SelectField } from './shared'

const BASE_UNITS: { value: string; label: string; px: number }[] = [
  { value: '4', label: '4px — tight rhythm', px: 4 },
  { value: '8', label: '8px — common base unit', px: 8 },
  { value: '16', label: '1rem (16px) — roomy rhythm', px: 16 },
  { value: '24', label: '24px — large components', px: 24 },
]

/**
 * Spacing scale generator.
 *
 * Produces a token ramp from a base unit, with px and rem values and a
 * ruler so the rhythm can be judged at a glance.
 */
export default function SpacingScaleTool({ tool }: ToolComponentProps) {
  const [basePx, setBasePx] = useState(8)
  const [mode, setMode] = useState<'linear' | 'geometric'>('linear')
  const [stepCount, setStepCount] = useState(8)
  const [ratio, setRatio] = useState(1.5)

  const steps = useMemo(
    () => buildSpacingScale(basePx, stepCount, mode, ratio),
    [basePx, stepCount, mode, ratio],
  )

  const css = useMemo(() => spacingScaleCss(steps), [steps])

  const largest = steps[steps.length - 1]?.px ?? 0
  const scaleFactor = largest > 360 ? 360 / largest : 1

  const ruler = useMemo(() => {
    const marks: { position: number; label: string }[] = []
    let position = 0
    for (const step of steps) {
      marks.push({ position: position * scaleFactor, label: `${step.px}px` })
      position += step.px
    }
    return marks
  }, [steps, scaleFactor])

  const total = steps.reduce((sum, step) => sum + step.px, 0)

  return (
    <ToolShell
      inputTitle="Scale settings"
      outputTitle={`${tool.name} output`}
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <SelectField
            id="spacing-base"
            label="Base unit"
            value={String(basePx)}
            options={BASE_UNITS.map((unit) => ({
              value: String(unit.px),
              label: unit.label,
            }))}
            onChange={(value) => setBasePx(Number(value))}
            hint="The smallest step in the ramp."
          />
          <SegmentedControl
            id="spacing-mode"
            label="Progression"
            value={mode}
            options={[
              { value: 'linear', label: 'Linear' },
              { value: 'geometric', label: 'Geometric' },
            ]}
            onChange={setMode}
          />
          <NumberField
            id="spacing-steps"
            label="Steps"
            value={stepCount}
            min={1}
            max={24}
            onChange={setStepCount}
            hint="How many tokens the scale holds."
          />
          {mode === 'geometric' && (
            <NumberField
              id="spacing-ratio"
              label="Ratio"
              value={ratio}
              min={1.05}
              max={2.5}
              step={0.05}
              onChange={setRatio}
              hint="Multiplier applied at each step."
            />
          )}
          <Button
            variant="secondary"
            onClick={() => {
              setBasePx(8)
              setMode('linear')
              setStepCount(8)
              setRatio(1.5)
            }}
          >
            Reset
          </Button>
        </div>
      }
      input={
        <div className="flex min-w-0 flex-col gap-3">
          <p className="hint">
            A linear scale multiplies the base unit by 1, 2, 3 … — the classic
            4/8/12/16 rhythm. A geometric scale multiplies by a fixed ratio
            instead, which keeps large gaps proportional.
          </p>
          <div className="flex flex-col gap-1 border-2 border-ink bg-card p-3">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Ruler — {total}px across {steps.length} steps
            </span>
            <div className="relative h-9 w-full overflow-hidden border-2 border-ink-200 bg-paper">
              <div className="absolute inset-y-0 left-0 flex">
                {ruler.map((mark) => (
                  <span
                    key={mark.label}
                    className="absolute top-0 h-full border-l-2 border-ink"
                    style={{ left: `${mark.position}px` }}
                    aria-hidden="true"
                  />
                ))}
              </div>
            </div>
            <ul className="flex flex-col gap-1">
              {steps.map((step) => (
                <li key={step.name} className="flex items-center gap-2">
                  <span className="w-16 shrink-0 font-mono text-[11px] text-ink-600">
                    {step.name}
                  </span>
                  <span
                    className="h-3 shrink-0 border-2 border-ink bg-accent-yellow"
                    style={{ width: `${Math.max(2, step.px * scaleFactor)}px` }}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[11px] text-ink">
                    {step.px}px · {step.rem}rem
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Base unit" value={`${basePx}px`} tone="yellow" />
            <StatBox label="Steps" value={steps.length} tone="blue" />
            <StatBox label="Largest" value={`${largest}px`} tone="mint" />
          </StatRow>
          <ToolOutput
            value={css}
            downloadName="spacing-scale.css"
            mime="text/css"
            emptyMessage="The scale appears here."
          />
          <p className="hint">
            The rem values assume a 16px root font size. Change the root size and
            every step scales with it.
          </p>
        </LiveRegion>
      }
    />
  )
}
