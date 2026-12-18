import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'

import { buildValueStatement, CANVAS_FIELDS, formatPercent, type ValueCanvas } from './helpers'
import { LiveRegion, Meter, ResultBlock, Tag, TextAreaField } from './ui'

const EMPTY_CANVAS: ValueCanvas = {
  customer: '',
  problem: '',
  solution: '',
  benefit: '',
  differentiator: '',
}

/**
 * Fill the customer / problem / solution / benefit / differentiator canvas and
 * get a single-paragraph value statement back.
 *
 * The paragraph is assembled from your five cells — it is a template, not
 * generated copy.
 */
export default function ValuePropositionTool({ tool }: ToolComponentProps) {
  void tool

  const [canvas, setCanvas] = useState<ValueCanvas>(EMPTY_CANVAS)

  const result = useMemo(() => buildValueStatement(canvas), [canvas])

  const update = (key: keyof ValueCanvas, value: string) => {
    setCanvas((current) => ({ ...current, [key]: value }))
  }

  const reset = () => setCanvas(EMPTY_CANVAS)

  return (
    <ToolShell
      inputTitle="Canvas"
      outputTitle="Value statement"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          {CANVAS_FIELDS.map((field) => (
            <TextAreaField
              key={field.key}
              id={`biz-vpc-${field.key}`}
              label={field.label}
              value={canvas[field.key]}
              onChange={(value) => update(field.key, value)}
              rows={3}
              placeholder={field.prompt}
              hint={field.prompt}
            />
          ))}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={reset}
              icon={<RotateCcw className="h-4 w-4" aria-hidden />}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox
              label="Cells filled"
              value={`${result.filled.length}/${CANVAS_FIELDS.length}`}
              tone="blue"
            />
            <StatBox
              label="Completeness"
              value={formatPercent(result.completeness * 100)}
              tone="mint"
            />
            <StatBox
              label="Missing"
              value={result.missing.length}
              tone={result.missing.length > 0 ? 'coral' : 'mint'}
            />
            <StatBox label="Words" value={result.statement.split(/\s+/).filter(Boolean).length} tone="yellow" />
          </StatRow>

          <div className="min-w-0">
            <div className="label">Canvas coverage</div>
            <Meter
              value={result.completeness * 100}
              label="Percentage of the canvas filled"
              tone={result.completeness === 1 ? 'mint' : 'yellow'}
            />
          </div>

          <ResultBlock label="Value statement" tone="mint">
            {result.statement || 'Fill in the canvas to assemble a value statement.'}
          </ResultBlock>

          <div className="min-w-0">
            <div className="label">Cell status</div>
            <ul className="flex flex-wrap gap-2">
              {CANVAS_FIELDS.map((field) => {
                const filled = canvas[field.key].trim().length > 0
                return (
                  <li key={field.key}>
                    <Tag tone={filled ? 'mint' : 'coral'}>
                      {field.label}: {filled ? 'filled' : 'empty'}
                    </Tag>
                  </li>
                )
              })}
            </ul>
          </div>

          {result.hints.length > 0 && (
            <ResultBlock label="Notes" tone="coral">
              {result.hints.join('\n')}
            </ResultBlock>
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.statement} label="Copy value statement" size="sm" />
          </div>

          <p className="hint">
            The statement is assembled from your five cells using a fixed sentence pattern. It does
            not invent positioning, evidence or customer names.
          </p>
        </LiveRegion>
      }
    />
  )
}
