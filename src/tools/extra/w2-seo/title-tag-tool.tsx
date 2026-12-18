import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { checkTitle } from './lib/title-tag'
import { TITLE_MAX_CHARS, TITLE_MIN_CHARS } from './lib/title-tag'
import type { SiteTitle } from './lib/title-tag'
import { CodeBlock, EstimateNote, Field, FindingRow, ScoreMeter, SubHead, levelTone } from './ui'

/**
 * Title tag checker.
 *
 * Checks the title against the length guidance Google publishes, measures its
 * pixel width using the Arial glyph metrics, and reports where the keyword
 * sits, whether the brand is present and whether another page on the site
 * already uses the same title.
 */

const SAMPLE_TITLE =
  'How to Train for a Marathon: A 16-Week Plan for Beginners'
const SAMPLE_OTHER_TITLES = [
  '/blog/half-marathon-training | How to Train for a Half Marathon in 12 Weeks',
  '/blog/strength-training | The Best Strength Training for Runners',
  '/blog/recovery | What to Eat After a Long Run',
]

/** Split the pasted list of other titles into paths and titles. */
export function parseOtherTitles(text: string): SiteTitle[] {
  const entries: SiteTitle[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const separator = line.indexOf('|')
    if (separator === -1) {
      entries.push({ title: line, path: '' })
      continue
    }
    entries.push({
      path: line.slice(0, separator).trim(),
      title: line.slice(separator + 1).trim(),
    })
  }
  return entries
}

export default function TitleTagCheckerTool(_props: ToolComponentProps) {
  const id = useId()
  const [title, setTitle] = useState(SAMPLE_TITLE)
  const [keyword, setKeyword] = useState('marathon training')
  const [brand, setBrand] = useState('Trailhead')
  const [otherTitles, setOtherTitles] = useState(SAMPLE_OTHER_TITLES.join('\n'))

  const result = useMemo(
    () =>
      checkTitle({
        title,
        keyword,
        brand,
        otherTitles: parseOtherTitles(otherTitles),
      }),
    [title, keyword, brand, otherTitles],
  )

  const reset = () => {
    setTitle(SAMPLE_TITLE)
    setKeyword('marathon training')
    setBrand('Trailhead')
    setOtherTitles(SAMPLE_OTHER_TITLES.join('\n'))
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
      inputTitle="Title tag"
      outputTitle="Title report"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Page title"
            htmlFor={`${id}-title`}
            count={title.length}
            max={TITLE_MAX_CHARS}
            warn={title.length > TITLE_MAX_CHARS}
            hint={`Google suggests roughly ${TITLE_MIN_CHARS}–${TITLE_MAX_CHARS} characters.`}
          >
            <ToolTextArea
              id={`${id}-title`}
              value={title}
              onChange={setTitle}
              rows={3}
              placeholder="How to Train for a Marathon"
            />
          </Field>

          <Field
            label="Target keyword"
            htmlFor={`${id}-keyword`}
            hint="The phrase the page should be about."
          >
            <ToolInput
              id={`${id}-keyword`}
              value={keyword}
              onChange={setKeyword}
              placeholder="marathon training"
            />
          </Field>

          <Field label="Brand" htmlFor={`${id}-brand`} hint="Optional. Checked as a whole phrase.">
            <ToolInput
              id={`${id}-brand`}
              value={brand}
              onChange={setBrand}
              placeholder="Trailhead"
            />
          </Field>

          <Field
            label="Other page titles on this site"
            htmlFor={`${id}-others`}
            hint="One per line, as path | title. Used to spot duplicate titles."
          >
            <ToolTextArea
              id={`${id}-others`}
              value={otherTitles}
              onChange={setOtherTitles}
              rows={5}
              placeholder="/blog/other | Another page title"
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
            <StatBox
              label="Pixel width"
              value={`${result.pixels}px`}
              tone="blue"
              hint={`Limit ${result.pixelLimit}px`}
            />
            <StatBox label="Words" value={result.words} tone="mint" />
            <StatBox
              label="Score"
              value={`${result.score}/100`}
              tone={result.score >= 80 ? 'mint' : result.score >= 50 ? 'yellow' : 'coral'}
              hint="This tool's own score"
            />
          </StatRow>

          <ScoreMeter label="Title health" value={result.score} />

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
            <SubHead>Rewritten suggestion</SubHead>
            <p className="mt-1 text-xs text-ink-600">
              The rewrite reorders the parts of your own title — it does not write new copy.
            </p>
            <div className="mt-2 flex flex-col gap-2">
              <CodeBlock>{suggestionOutput}</CodeBlock>
              <div>
                <CopyButton value={result.suggestion} label="Copy the rewritten title" size="sm" />
              </div>
            </div>
          </div>

          <div>
            <SubHead>How it looks in a result</SubHead>
            <div className="mt-1 border-2 border-ink bg-card px-3 py-2">
              <p className="truncate text-xs text-ink-600">example.com › your-page</p>
              <p className="mt-0.5 break-words font-display text-lg leading-snug text-[#1a0dab]">
                {result.preview || 'Your page title'}
              </p>
            </div>
          </div>

          <EstimateNote>
            Pixel widths are calculated from the published Arial glyph metrics, so they are a close
            approximation of a desktop result rather than a measurement of a live search page. Google
            measures its own way and rewrites titles whenever it thinks it has a better one.
          </EstimateNote>
        </div>
      }
    />
  )
}
