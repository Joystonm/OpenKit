import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { classifyIntent, intentLabel } from './lib/search-intent'
import { CodeBlock, EstimateNote, Field, FindingRow, ScoreMeter, SubHead, ToneBadge } from './ui'

/**
 * Search intent classifier.
 *
 * Looks for the modifier patterns people put in queries and adds up their
 * weights per intent. Every signal that fired is listed, so the verdict can
 * be checked rather than trusted.
 */

const SAMPLES = [
  'best running shoes for beginners',
  'how to train for a marathon',
  'nike login',
  'buy marathon training plan',
]

export default function SearchIntentClassifierTool(_props: ToolComponentProps) {
  const id = useId()
  const [query, setQuery] = useState(SAMPLES[0])

  const result = useMemo(() => classifyIntent(query), [query])

  const reset = () => setQuery(SAMPLES[0])

  const report = [
    `Query: ${result.query}`,
    `Intent: ${intentLabel(result.intent)}`,
    result.secondary ? `Secondary intent: ${intentLabel(result.secondary)}` : '',
    '',
    'Scores',
    `  Informational: ${result.scores.informational}`,
    `  Navigational:  ${result.scores.navigational}`,
    `  Commercial:    ${result.scores.commercial}`,
    `  Transactional: ${result.scores.transactional}`,
    '',
    `Recommended page format: ${result.recommendedFormat}`,
    ...(result.notes.length > 0 ? ['', 'Notes', ...result.notes.map((note) => `  - ${note}`)] : []),
  ]
    .filter((line) => line !== '')
    .join('\n')

  return (
    <ToolShell
      inputTitle="Keyword or headline"
      outputTitle="Intent report"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Keyword or headline"
            htmlFor={`${id}-query`}
            hint="A short phrase, the way someone would type it into a search box."
          >
            <ToolInput
              id={`${id}-query`}
              value={query}
              onChange={setQuery}
              placeholder="best running shoes for beginners"
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            {SAMPLES.map((sample) => (
              <Button key={sample} size="sm" variant="secondary" onClick={() => setQuery(sample)}>
                {sample}
              </Button>
            ))}
          </div>

          <Button onClick={reset} variant="secondary" size="sm">
            Reset to the example
          </Button>
        </>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox
              label="Intent"
              value={intentLabel(result.intent)}
              tone={result.intent ? 'mint' : 'coral'}
            />
            <StatBox
              label="Confidence"
              value={`${Math.round(result.confidence * 100)}%`}
              tone="blue"
              hint="Gap between the top two scores"
            />
            <StatBox label="Signals fired" value={result.signals.length} tone="yellow" />
            <StatBox
              label="Secondary"
              value={intentLabel(result.secondary)}
              tone={result.secondary ? 'yellow' : 'neutral'}
            />
          </StatRow>

          <ScoreMeter
            label={`${intentLabel(result.intent)} score`}
            value={result.scores[result.intent ?? 'informational']}
            max={12}
            tone="mint"
          />

          <div>
            <SubHead>Signals that fired</SubHead>
            {result.signals.length === 0 ? (
              <p className="mt-1 text-sm text-ink-600">
                No modifier pattern matched, so the intent could not be read from the query.
              </p>
            ) : (
              <ul className="mt-1">
                {result.signals.map((signal, index) => (
                  <FindingRow
                    key={`${signal.pattern}-${index}`}
                    tone={
                      signal.intent === 'informational'
                        ? 'info'
                        : signal.intent === 'navigational'
                          ? 'ok'
                          : signal.intent === 'commercial'
                            ? 'warn'
                            : 'error'
                    }
                    title={intentLabel(signal.intent)}
                  >
                    <span className="font-mono text-[12px]">{signal.matched}</span> — {signal.label}{' '}
                    (weight {signal.weight})
                  </FindingRow>
                ))}
              </ul>
            )}
          </div>

          <div>
            <SubHead>Score breakdown</SubHead>
            <ul className="mt-1 flex flex-wrap gap-2">
              {(['informational', 'navigational', 'commercial', 'transactional'] as const).map(
                (intent) => (
                  <li key={intent}>
                    <ToneBadge tone={result.intent === intent ? 'ok' : 'info'}>
                      {intentLabel(intent)}: {result.scores[intent]}
                    </ToneBadge>
                  </li>
                ),
              )}
            </ul>
          </div>

          <div>
            <SubHead>Suggested page format</SubHead>
            <p className="mt-1 text-sm">{result.recommendedFormat}</p>
          </div>

          <div>
            <SubHead>Copyable summary</SubHead>
            <div className="mt-2 flex flex-col gap-2">
              <CodeBlock>{report}</CodeBlock>
              <div>
                <CopyButton value={report} label="Copy the intent report" size="sm" />
              </div>
            </div>
          </div>

          <EstimateNote>
            This is a transparent pattern matcher, not a search engine. It knows the modifier words
            that signal each intent and adds up their weights — the weights are this tool&apos;s own
            judgement, and a query with no modifier can only be read as unclear.
          </EstimateNote>
        </div>
      }
    />
  )
}
