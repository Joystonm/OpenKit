import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import {
  DESCRIPTION_MAX_CHARS,
  DESCRIPTION_MIN_CHARS,
  checkDescription,
} from './lib/meta-description'
import { CodeBlock, EstimateNote, Field, FindingRow, ScoreMeter, SubHead, levelTone } from './ui'

/**
 * Meta description checker.
 *
 * Checks the description length, shows how the snippet would be cut on
 * desktop and on mobile, reports which keywords it covers, and looks for a
 * call to action.
 */

const SAMPLE_DESCRIPTION =
  'We trained 40 runners for 16 weeks and tracked every injury. Here is the plan that worked, with the weekly mileage you need to finish strong.'
const SAMPLE_KEYWORD = 'marathon training plan'
const SAMPLE_SECONDARY = 'marathon schedule, beginner marathon, race prep'

export default function MetaDescriptionCheckerTool(_props: ToolComponentProps) {
  const id = useId()
  const [description, setDescription] = useState(SAMPLE_DESCRIPTION)
  const [keyword, setKeyword] = useState(SAMPLE_KEYWORD)
  const [secondary, setSecondary] = useState(SAMPLE_SECONDARY)
  const [title, setTitle] = useState('How to Train for a Marathon: A 16-Week Plan')

  const result = useMemo(
    () =>
      checkDescription({
        description,
        keyword,
        secondaryKeywords: secondary.split(',').map((entry) => entry.trim()),
        title,
      }),
    [description, keyword, secondary, title],
  )

  const reset = () => {
    setDescription(SAMPLE_DESCRIPTION)
    setKeyword(SAMPLE_KEYWORD)
    setSecondary(SAMPLE_SECONDARY)
    setTitle('How to Train for a Marathon: A 16-Week Plan')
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
      inputTitle="Meta description"
      outputTitle="Description report"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Meta description"
            htmlFor={`${id}-desc`}
            count={description.length}
            max={DESCRIPTION_MAX_CHARS}
            warn={description.length > DESCRIPTION_MAX_CHARS}
            hint={`Google suggests roughly ${DESCRIPTION_MIN_CHARS}–${DESCRIPTION_MAX_CHARS} characters.`}
          >
            <ToolTextArea
              id={`${id}-desc`}
              value={description}
              onChange={setDescription}
              rows={4}
              placeholder="A short summary of the page."
            />
          </Field>

          <Field label="Target keyword" htmlFor={`${id}-keyword`}>
            <ToolInput
              id={`${id}-keyword`}
              value={keyword}
              onChange={setKeyword}
              placeholder="marathon training plan"
            />
          </Field>

          <Field
            label="Secondary keywords"
            htmlFor={`${id}-secondary`}
            hint="Comma separated. Each one is checked against the description."
          >
            <ToolInput
              id={`${id}-secondary`}
              value={secondary}
              onChange={setSecondary}
              placeholder="marathon schedule, race prep"
            />
          </Field>

          <Field
            label="Page title"
            htmlFor={`${id}-title`}
            hint="Optional. Used to spot a description that repeats the title."
          >
            <ToolInput
              id={`${id}-title`}
              value={title}
              onChange={setTitle}
              placeholder="How to Train for a Marathon"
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
            <StatBox
              label="Call to action"
              value={result.hasCta ? 'Yes' : 'None'}
              tone={result.hasCta ? 'mint' : 'coral'}
            />
            <StatBox
              label="Score"
              value={`${result.score}/100`}
              tone={result.score >= 80 ? 'mint' : result.score >= 50 ? 'yellow' : 'coral'}
              hint="This tool's own score"
            />
          </StatRow>

          <ScoreMeter label="Description health" value={result.score} />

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

          {result.secondaryCoverage.length > 0 && (
            <div>
              <SubHead>Keyword coverage</SubHead>
              <ul className="mt-1">
                {result.secondaryCoverage.map((entry) => (
                  <FindingRow
                    key={entry.keyword}
                    tone={entry.found ? 'ok' : 'warn'}
                    title={entry.keyword}
                  >
                    {entry.found ? 'Present in the description.' : 'Not found in the description.'}
                  </FindingRow>
                ))}
              </ul>
            </div>
          )}

          <div>
            <SubHead>Truncation preview</SubHead>
            <div className="mt-1 flex flex-col gap-2">
              <div className="border-2 border-ink bg-card px-3 py-2">
                <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                  Desktop
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink-700">
                  {result.desktopPreview || 'Your description appears here.'}
                </p>
              </div>
              <div className="border-2 border-ink bg-card px-3 py-2">
                <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                  Mobile
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink-700">
                  {result.mobilePreview || 'Your description appears here.'}
                </p>
              </div>
            </div>
          </div>

          <div>
            <SubHead>Rewritten suggestion</SubHead>
            <p className="mt-1 text-xs text-ink-600">
              The rewrite reorders and trims your own text and adds a call to action when one is
              missing. It does not invent new claims.
            </p>
            <div className="mt-2 flex flex-col gap-2">
              <CodeBlock>{suggestionOutput}</CodeBlock>
              <div>
                <CopyButton
                  value={result.suggestion}
                  label="Copy the rewritten description"
                  size="sm"
                />
              </div>
            </div>
          </div>

          <EstimateNote>
            Google rewrites meta descriptions often, choosing text from the page when it thinks that
            will work better. This tool checks what you wrote, not what Google will show.
          </EstimateNote>
        </div>
      }
    />
  )
}
