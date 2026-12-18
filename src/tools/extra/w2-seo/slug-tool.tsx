import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { SLUG_MAX_CHARS, checkSlug } from './lib/slug'
import { CodeBlock, EstimateNote, Field, FindingRow, ScoreMeter, SubHead, levelTone } from './ui'

/**
 * URL slug checker.
 *
 * Validates the slug against the conventions that keep URLs short, readable
 * and consistent, and rewrites a messy slug into a clean one.
 */

const SAMPLE_SLUG = '/blog/the-ultimate-guide-to-training-for-your-first-marathon'
const SAMPLE_KEYWORD = 'marathon training'

export default function SlugCheckerTool(_props: ToolComponentProps) {
  const id = useId()
  const [slug, setSlug] = useState(SAMPLE_SLUG)
  const [keyword, setKeyword] = useState(SAMPLE_KEYWORD)

  const result = useMemo(() => checkSlug({ slug, keyword }), [slug, keyword])

  const reset = () => {
    setSlug(SAMPLE_SLUG)
    setKeyword(SAMPLE_KEYWORD)
  }

  const suggestionOutput = result.suggestion
    ? [
        result.suggestion,
        '',
        `Length: ${result.suggestion.length} characters`,
        ...result.suggestionNotes.map((note) => `- ${note}`),
      ].join('\n')
    : ''

  return (
    <ToolShell
      inputTitle="Slug"
      outputTitle="Slug report"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="URL slug"
            htmlFor={`${id}-slug`}
            count={result.chars}
            max={SLUG_MAX_CHARS}
            warn={result.chars > SLUG_MAX_CHARS}
            hint="The last part of the path, such as /blog/my-page."
          >
            <ToolInput
              id={`${id}-slug`}
              value={slug}
              onChange={setSlug}
              placeholder="my-page-slug"
            />
          </Field>

          <Field
            label="Target keyword"
            htmlFor={`${id}-keyword`}
            hint="Optional. Checks that the slug carries the keyword."
          >
            <ToolInput
              id={`${id}-keyword`}
              value={keyword}
              onChange={setKeyword}
              placeholder="marathon training"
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
            <StatBox label="Characters" value={result.chars} tone="yellow" />
            <StatBox label="Words" value={result.words.length} tone="blue" />
            <StatBox
              label="Stop words"
              value={result.stopWords.length}
              tone={result.stopWords.length > 0 ? 'coral' : 'mint'}
            />
            <StatBox
              label="Score"
              value={`${result.score}/100`}
              tone={result.score >= 80 ? 'mint' : result.score >= 50 ? 'yellow' : 'coral'}
              hint="This tool's own score"
            />
          </StatRow>

          <ScoreMeter label="Slug health" value={result.score} />

          <div>
            <SubHead>Checks</SubHead>
            <ul className="mt-1">
              {result.checks.map((check) => (
                <FindingRow key={check.id} tone={levelTone(check.level)} title={check.label}>
                  {check.detail}
                </FindingRow>
              ))}
            </ul>
          </div>

          <div>
            <SubHead>Cleaned slug</SubHead>
            <div className="mt-2 flex flex-col gap-2">
              <CodeBlock>{suggestionOutput}</CodeBlock>
              <div>
                <CopyButton value={result.suggestion} label="Copy the cleaned slug" size="sm" />
              </div>
            </div>
          </div>

          <EstimateNote>
            The length and stop-word rules are the conventions most sites and CMSs follow. Google
            will happily index a long or awkward slug, but it does not help the page rank and it can
            make the address harder to share.
          </EstimateNote>
        </div>
      }
    />
  )
}
