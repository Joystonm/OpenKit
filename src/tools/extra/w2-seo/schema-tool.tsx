import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { SCHEMA_SPECS, validateStructuredData } from './lib/structured-data'
import { CodeBlock, EstimateNote, Field, FindingRow, SubHead } from './ui'

/**
 * Structured data validator.
 *
 * Checks a JSON-LD block against the required and recommended properties
 * Google publishes for Article, Product, Organization, FAQPage,
 * BreadcrumbList and LocalBusiness.
 */

const SAMPLE = `{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "How to Train for a Marathon: A 16-Week Plan",
  "image": ["https://example.com/marathon-plan.jpg"],
  "datePublished": "2026-03-04",
  "author": {
    "@type": "Person",
    "name": "Ada Fairweather"
  },
  "publisher": {
    "@type": "Organization",
    "name": "Trailhead",
    "logo": {
      "@type": "ImageObject",
      "url": "https://example.com/logo.png"
    }
  }
}`

export default function StructuredDataValidatorTool(_props: ToolComponentProps) {
  const id = useId()
  const [text, setText] = useState(SAMPLE)

  const result = useMemo(() => validateStructuredData(text), [text])

  const reset = () => setText(SAMPLE)

  const missingRequired = result.required.filter((entry) => !entry.present || entry.empty)
  const missingRecommended = result.recommended.filter((entry) => !entry.present || entry.empty)
  const wrongTypes = [...result.required, ...result.recommended].filter((entry) => entry.wrongType)

  return (
    <ToolShell
      inputTitle="JSON-LD block"
      outputTitle="Validation report"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="JSON-LD"
            htmlFor={`${id}-json`}
            hint="Paste the block from a script tag with type application/ld+json."
          >
            <ToolTextArea
              id={`${id}-json`}
              value={text}
              onChange={setText}
              rows={16}
              placeholder='{ "@context": "https://schema.org", "@type": "Article" }'
            />
          </Field>

          <Button onClick={reset} variant="secondary" size="sm">
            Reset to the example
          </Button>
        </>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox
              label="Type"
              value={result.types.length ? result.types.join(', ') : 'Unknown'}
              tone="yellow"
            />
            <StatBox
              label="Required missing"
              value={missingRequired.length}
              tone={missingRequired.length > 0 ? 'coral' : 'mint'}
            />
            <StatBox
              label="Recommended missing"
              value={missingRecommended.length}
              tone="blue"
            />
            <StatBox
              label="Wrong types"
              value={wrongTypes.length}
              tone={wrongTypes.length > 0 ? 'yellow' : 'mint'}
            />
          </StatRow>

          {result.issues.length > 0 && (
            <div>
              <SubHead>Document checks</SubHead>
              <ul className="mt-1">
                {result.issues.map((issue, index) => (
                  <FindingRow
                    key={`${issue.level}-${index}`}
                    tone={issue.level === 'error' ? 'error' : issue.level === 'warn' ? 'warn' : 'info'}
                    title={issue.level}
                  >
                    {issue.message}
                  </FindingRow>
                ))}
              </ul>
            </div>
          )}

          {result.spec && (
            <>
              <div>
                <SubHead>Required for {result.spec.label}</SubHead>
                <ul className="mt-1">
                  {result.required.map((entry) => (
                    <FindingRow
                      key={entry.spec.path}
                      tone={
                        !entry.present || entry.empty
                          ? 'error'
                          : entry.wrongType
                            ? 'warn'
                            : 'ok'
                      }
                      title={entry.spec.path}
                    >
                      {entry.spec.note}
                      {entry.wrongType && (
                        <span className="block text-[11px] text-ink-600">
                          Expected {entry.spec.type}, found{' '}
                          {Array.isArray(entry.value) ? 'array' : typeof entry.value}.
                        </span>
                      )}
                    </FindingRow>
                  ))}
                </ul>
              </div>

              <div>
                <SubHead>Recommended for {result.spec.label}</SubHead>
                <ul className="mt-1">
                  {result.recommended.map((entry) => (
                    <FindingRow
                      key={entry.spec.path}
                      tone={
                        !entry.present || entry.empty ? 'warn' : entry.wrongType ? 'warn' : 'ok'
                      }
                      title={entry.spec.path}
                    >
                      {entry.spec.note}
                    </FindingRow>
                  ))}
                </ul>
              </div>
            </>
          )}

          {result.extra.length > 0 && (
            <div>
              <SubHead>Properties outside the specification</SubHead>
              <p className="mt-1 font-mono text-[12px] break-words">{result.extra.join(', ')}</p>
              <p className="mt-1 text-xs text-ink-600">
                Extra properties are allowed. Google simply ignores the ones it does not use.
              </p>
            </div>
          )}

          <div>
            <SubHead>Copyable report</SubHead>
            <div className="mt-2 flex flex-col gap-2">
              <CodeBlock>{result.summary}</CodeBlock>
              <div>
                <CopyButton value={result.summary} label="Copy the report" size="sm" />
              </div>
            </div>
          </div>

          <div>
            <SubHead>Types this validator knows</SubHead>
            <p className="mt-1 text-xs text-ink-600">
              {SCHEMA_SPECS.map((spec) => spec.type).join(' · ')}
            </p>
          </div>

          <EstimateNote>
            The property lists follow Google&apos;s published structured data guidelines. Rich
            results also depend on the quality of the page and on how the data is crawled, so a
            clean report here is a necessary step rather than a guarantee of a rich result.
          </EstimateNote>
        </div>
      }
    />
  )
}
