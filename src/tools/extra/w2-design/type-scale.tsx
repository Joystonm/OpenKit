import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { buildTypeScale, typeScaleCss } from './lib'
import { LiveRegion, NumberField, SelectField } from './shared'

const RATIOS: { value: string; label: string }[] = [
  { value: '1.125', label: '1.125 — major second (subtle)' },
  { value: '1.2', label: '1.2 — minor third (compact UI)' },
  { value: '1.25', label: '1.25 — major third (classic web)' },
  { value: '1.333', label: '1.333 — perfect fourth (editorial)' },
  { value: '1.5', label: '1.5 — perfect fifth (dramatic)' },
  { value: '1.618', label: '1.618 — golden ratio (display)' },
]

const SAMPLE = 'The quick brown fox jumps over the lazy dog'

/**
 * Type scale generator.
 *
 * Builds a modular scale from a base size and a ratio, then labels the steps
 * with the roles they are normally used for.
 */
export default function TypeScaleTool({ tool }: ToolComponentProps) {
  const [basePx, setBasePx] = useState(16)
  const [ratio, setRatio] = useState('1.25')
  const [below, setBelow] = useState(2)
  const [above, setAbove] = useState(6)

  const steps = useMemo(
    () => buildTypeScale(basePx, Number(ratio), below, above),
    [basePx, ratio, below, above],
  )

  const css = useMemo(() => typeScaleCss(steps), [steps])

  const headings = steps.filter((step) => step.role.startsWith('h'))
  const largest = steps[steps.length - 1]

  return (
    <ToolShell
      inputTitle="Scale settings"
      outputTitle={`${tool.name} output`}
      inputAccent="blue"
      outputAccent="yellow"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <NumberField
            id="type-base"
            label="Base size (px)"
            value={basePx}
            min={8}
            max={32}
            onChange={setBasePx}
            hint="The size of body copy."
          />
          <SelectField
            id="type-ratio"
            label="Scale ratio"
            value={ratio}
            options={RATIOS}
            onChange={setRatio}
            hint="Each step is this much larger than the one below."
          />
          <NumberField
            id="type-below"
            label="Steps below"
            value={below}
            min={0}
            max={4}
            onChange={setBelow}
            hint="Captions and small labels."
          />
          <NumberField
            id="type-above"
            label="Steps above"
            value={above}
            min={1}
            max={8}
            onChange={setAbove}
            hint="Heading sizes — the largest becomes h1."
          />
          <Button
            variant="secondary"
            onClick={() => {
              setBasePx(16)
              setRatio('1.25')
              setBelow(2)
              setAbove(6)
            }}
          >
            Reset
          </Button>
        </div>
      }
      input={
        <div className="flex min-w-0 flex-col gap-3">
          <p className="hint">
            A modular scale multiplies the base size by the ratio at every step.
            The steps above the base become the heading sizes, so the largest
            step is h1 and the smallest heading is h6.
          </p>
          <div className="flex min-w-0 flex-col gap-3 border-2 border-ink bg-card p-3">
            {steps
              .slice()
              .reverse()
              .map((step) => (
                <div key={step.name} className="flex min-w-0 flex-col gap-1">
                  <span className="font-mono text-[11px] text-ink-600">
                    {step.role} · --text-{step.name} · {step.sizePx}px /{' '}
                    {step.rem}rem · lh {step.lineHeight}
                  </span>
                  <span
                    className="font-display leading-tight text-ink"
                    style={{
                      fontSize: `${Math.min(step.sizePx, 48)}px`,
                      lineHeight: step.lineHeight,
                      fontWeight: step.weight,
                    }}
                  >
                    {SAMPLE.slice(0, Math.max(8, 34 - step.offset * 4))}
                  </span>
                </div>
              ))}
          </div>
        </div>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Base" value={`${basePx}px`} tone="blue" />
            <StatBox label="Ratio" value={ratio} tone="yellow" />
            <StatBox
              label="Largest"
              value={largest ? `${largest.sizePx}px` : '—'}
              tone="mint"
              hint={largest ? `used for ${largest.role}` : undefined}
            />
          </StatRow>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                Type scale steps with role, size, line height and weight
              </caption>
              <thead>
                <tr className="border-b-2 border-ink">
                  <th scope="col" className="py-1 pr-3 font-display text-xs uppercase tracking-wider text-ink-600">
                    Step
                  </th>
                  <th scope="col" className="py-1 pr-3 font-display text-xs uppercase tracking-wider text-ink-600">
                    Role
                  </th>
                  <th scope="col" className="py-1 pr-3 font-display text-xs uppercase tracking-wider text-ink-600">
                    Size
                  </th>
                  <th scope="col" className="py-1 pr-3 font-display text-xs uppercase tracking-wider text-ink-600">
                    Line height
                  </th>
                  <th scope="col" className="py-1 font-display text-xs uppercase tracking-wider text-ink-600">
                    Weight
                  </th>
                </tr>
              </thead>
              <tbody>
                {steps.map((step) => (
                  <tr key={step.name} className="border-b border-ink-200">
                    <td className="py-1 pr-3 font-mono text-xs">{step.name}</td>
                    <td className="py-1 pr-3">{step.role}</td>
                    <td className="py-1 pr-3 font-mono text-xs">
                      {step.sizePx}px / {step.rem}rem
                    </td>
                    <td className="py-1 pr-3 font-mono text-xs">{step.lineHeight}</td>
                    <td className="py-1 font-mono text-xs">{step.weight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ToolOutput
            value={css}
            downloadName="type-scale.css"
            mime="text/css"
            emptyMessage="The scale appears here."
          />
          <p className="hint">
            {headings.length} heading sizes are generated. Headings use a tighter
            line height than body copy, because large text needs less leading.
          </p>
        </LiveRegion>
      }
    />
  )
}
