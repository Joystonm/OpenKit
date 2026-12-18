import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'

import { buildObjectionResponse, OBJECTION_CATEGORIES } from './helpers'
import { LiveRegion, ResultBlock, SelectField, Tag, TextAreaField, TextField } from './ui'

/**
 * Turn a customer objection into a structured reply using the LAER
 * framework — Listen, Acknowledge, Explore, Respond — plus a next step.
 *
 * The wording comes from a fixed template chosen by matching keywords in the
 * objection. It assembles a framework, it does not invent facts: bracketed
 * slots are where your own evidence belongs.
 */
export default function CustomerObjectionHandlerTool({ tool }: ToolComponentProps) {
  void tool

  const [objection, setObjection] = useState('')
  const [product, setProduct] = useState('')
  const [proof, setProof] = useState('')
  const [category, setCategory] = useState('auto')

  const result = useMemo(
    () =>
      buildObjectionResponse(
        objection,
        product,
        proof,
        category === 'auto' ? undefined : category,
      ),
    [objection, product, proof, category],
  )

  const reset = () => {
    setObjection('')
    setProduct('')
    setProof('')
    setCategory('auto')
  }

  const spoken =
    result.script
      .split('\n\n')
      .map((part) => part.replace(/^\d\.\s[A-Za-z]+ — /, ''))
      .join('\n\n') || ''

  return (
    <ToolShell
      inputTitle="The objection"
      outputTitle="Structured response"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            id="biz-obj-text"
            label="What the customer said"
            value={objection}
            onChange={setObjection}
            rows={4}
            placeholder="It is too expensive, especially with our current budget."
            hint="Paste the objection as close to their words as you can."
          />
          <TextField
            id="biz-obj-product"
            label="Your product or offer"
            value={product}
            onChange={setProduct}
            placeholder="Acme Analytics"
            hint="Optional — it names your product inside the reply."
          />
          <TextAreaField
            id="biz-obj-proof"
            label="Your proof point"
            value={proof}
            onChange={setProof}
            rows={3}
            placeholder="Acme paid for itself in seven weeks for 320 shops."
            hint="Optional, but the reply is much stronger with one. Leave it blank and a bracketed slot is left for you."
          />
          <SelectField
            id="biz-obj-category"
            label="Objection type"
            value={category}
            onChange={setCategory}
            options={[
              { value: 'auto', label: 'Detect automatically' },
              ...OBJECTION_CATEGORIES.map((entry) => ({ value: entry.id, label: entry.label })),
            ]}
            hint={
              category === 'auto'
                ? 'Detected from the wording of the objection.'
                : 'Override the detected type.'
            }
          />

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
            <StatBox label="Detected type" value={result.category.label} tone="coral" />
            <StatBox label="Keywords matched" value={result.matched.length} tone="yellow" />
            <StatBox label="Steps" value={4} tone="blue" hint="LAER + next step" />
            <StatBox
              label="Evidence"
              value={proof.trim() ? 'included' : 'missing'}
              tone={proof.trim() ? 'mint' : 'coral'}
            />
          </StatRow>

          {result.matched.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {result.matched.map((keyword) => (
                <Tag key={keyword} tone="yellow">
                  {keyword}
                </Tag>
              ))}
            </div>
          )}

          <ResultBlock label="1. Acknowledge — listen and show you understood" tone="mint">
            {result.acknowledge}
          </ResultBlock>
          <ResultBlock label="2. Diagnose — explore the real objection" tone="blue">
            {result.diagnose}
          </ResultBlock>
          <ResultBlock label="3. Address — respond with evidence" tone="yellow">
            {result.address}
          </ResultBlock>
          <ResultBlock label="4. Next step — move it forward" tone="coral">
            {result.nextStep}
          </ResultBlock>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={spoken} label="Copy reply" size="sm" />
            <CopyButton value={result.script} label="Copy full framework" size="sm" />
          </div>

          <p className="hint">
            This tool assembles the LAER framework (Listen, Acknowledge, Explore, Respond) from a
            template matched to your objection. It does not generate facts about your business —
            replace any bracketed slot with your own evidence before you use it.
          </p>
        </LiveRegion>
      }
    />
  )
}
