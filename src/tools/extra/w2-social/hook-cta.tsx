import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Send, Zap } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import {
  CTA_GOALS,
  CTA_TONES,
  HOOK_TYPES,
  PLATFORM_LIMITS,
  POST_FORMATS,
  buildCtas,
  buildHooks,
  countPostCharacters,
  postFormat,
  type CtaGoal,
  type CtaTone,
  type HookType,
  type PostFormat,
} from './lib'
import {
  DetailRow,
  Field,
  Segmented,
  SelectField,
  SubHead,
  Tag,
  TemplateNotice,
  TextField,
} from './ui'

/**
 * The hook and call-to-action tools.
 *
 * One file serves two catalogue entries; each one branches on `tool.id`.
 */
export default function SocialCopyTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'soc-hook-generator':
      return <HookGeneratorTool />
    case 'soc-cta-generator':
      return <CtaGeneratorTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No social copy tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  Hook generator                                                              */
/* -------------------------------------------------------------------------- */

function HookGeneratorTool() {
  const [topic, setTopic] = useState('cold brew coffee')
  const [detail, setDetail] = useState('')
  const [hookType, setHookType] = useState<HookType>('question')
  const [format, setFormat] = useState<PostFormat>('linkedin')
  const [count, setCount] = useState('3')

  const hooks = useMemo(
    () => buildHooks(hookType, topic, detail, Number(count) || 3),
    [hookType, topic, detail, count],
  )

  const target = postFormat(format)
  const average = useMemo(() => {
    if (hooks.length === 0) return 0
    return Math.round(hooks.reduce((sum, hook) => sum + hook.length, 0) / hooks.length)
  }, [hooks])

  const reset = () => {
    setTopic('cold brew coffee')
    setDetail('')
    setHookType('question')
    setFormat('linkedin')
    setCount('3')
  }

  return (
    <ToolShell
      inputTitle="Your topic"
      outputTitle="Hooks"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <TextField
            id="soc-hook-topic"
            label="Topic"
            value={topic}
            onChange={setTopic}
            placeholder="cold brew coffee"
            hint="The one thing the post is about. It is slotted into every template."
          />

          {hookType === 'statistic' && (
            <TextField
              id="soc-hook-detail"
              label="Number for the statistic"
              value={detail}
              onChange={setDetail}
              placeholder="68"
              hint="Left empty, the hook keeps an obvious [your number] placeholder rather than inventing a figure."
            />
          )}

          <SelectField<HookType>
            label="Hook type"
            htmlFor="soc-hook-type"
            value={hookType}
            onChange={setHookType}
            options={HOOK_TYPES.map((entry) => ({ value: entry.id, label: entry.label }))}
            hint={HOOK_TYPES.find((entry) => entry.id === hookType)?.hint}
          />

          <SelectField<PostFormat>
            label="Post format"
            htmlFor="soc-hook-format"
            value={format}
            onChange={setFormat}
            options={POST_FORMATS.map((entry) => ({ value: entry.id, label: entry.label }))}
            hint={target.note}
          />

          <Field label="How many hooks" htmlFor="soc-hook-count">
            <input
              id="soc-hook-count"
              type="number"
              min={1}
              max={4}
              className="input"
              value={count}
              onChange={(event) => setCount(event.target.value)}
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <TemplateNotice>
            These hooks are assembled from reusable sentence templates. They are starting points
            to rewrite in your own voice, not original writing.
          </TemplateNotice>

          {hooks.length === 0 ? (
            <EmptyState
              icon={<Zap className="h-6 w-6" aria-hidden />}
              title="No hooks yet"
              description="Type a topic and the hooks appear here, with a character count for every platform."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Hooks" value={hooks.length} tone="yellow" />
                <StatBox label="Average length" value={average} hint="characters" tone="blue" />
                <StatBox
                  label="Format target"
                  value={target.hookTarget}
                  hint={target.label}
                  tone="mint"
                />
                <StatBox
                  label="Type"
                  value={HOOK_TYPES.find((entry) => entry.id === hookType)?.label ?? ''}
                  tone="coral"
                />
              </StatRow>

              <ol className="flex flex-col gap-3">
                {hooks.map((hook, index) => (
                  <li key={`${hook}-${index}`} className="border-2 border-ink bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-xs font-bold uppercase tracking-widest">
                        Hook {index + 1}
                      </span>
                      <Tag tone={hook.length <= target.hookTarget ? 'mint' : 'coral'}>
                        {hook.length} / {target.hookTarget}
                      </Tag>
                    </div>
                    <pre className="output-area mt-2 whitespace-pre-wrap break-words">{hook}</pre>

                    <div className="mt-2">
                      <SubHead>Character count per platform</SubHead>
                      <div className="mt-1">
                        {PLATFORM_LIMITS.map((platform) => {
                          const used = countPostCharacters(hook, platform.id)
                          const over = used > platform.limit
                          return (
                            <DetailRow
                              key={platform.id}
                              label={platform.label}
                              value={
                                <span className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-[13px]">{used}</span>
                                  <span className="text-ink-400">of {platform.limit}</span>
                                  <Tag tone={over ? 'coral' : 'mint'}>{over ? 'over' : 'fits'}</Tag>
                                </span>
                              }
                            />
                          )
                        })}
                      </div>
                    </div>

                    <div className="mt-2">
                      <CopyButton value={hook} label="Copy this hook" size="sm" />
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  CTA generator                                                                */
/* -------------------------------------------------------------------------- */

function CtaGeneratorTool() {
  const [topic, setTopic] = useState('cold brew coffee')
  const [goal, setGoal] = useState<CtaGoal>('comment')
  const [tone, setTone] = useState<CtaTone>('friendly')

  const ctas = useMemo(() => buildCtas(goal, tone, topic), [goal, tone, topic])

  const reset = () => {
    setTopic('cold brew coffee')
    setGoal('comment')
    setTone('friendly')
  }

  return (
    <ToolShell
      inputTitle="Your post"
      outputTitle="Calls to action"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <TextField
            id="soc-cta-topic"
            label="What the post is about"
            value={topic}
            onChange={setTopic}
            placeholder="cold brew coffee"
          />

          <SelectField<CtaGoal>
            label="Goal"
            htmlFor="soc-cta-goal"
            value={goal}
            onChange={setGoal}
            options={CTA_GOALS.map((entry) => ({ value: entry.id, label: entry.label }))}
            hint={CTA_GOALS.find((entry) => entry.id === goal)?.hint}
          />

          <Segmented<CtaTone>
            legend="Tone"
            value={tone}
            onChange={setTone}
            options={CTA_TONES.map((entry) => ({ value: entry.id, label: entry.label }))}
            hint="The tone adds a lead-in and a sign-off around the same core wording."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <TemplateNotice>
            Calls to action are built from templates written for each goal and tone. Rewrite them so
            they sound like your account.
          </TemplateNotice>

          {ctas.length === 0 ? (
            <EmptyState
              icon={<Send className="h-6 w-6" aria-hidden />}
              title="No calls to action yet"
              description="Describe what your post is about and pick a goal."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Options" value={ctas.length} tone="yellow" />
                <StatBox
                  label="Goal"
                  value={CTA_GOALS.find((entry) => entry.id === goal)?.label ?? ''}
                  tone="blue"
                />
                <StatBox
                  label="Tone"
                  value={CTA_TONES.find((entry) => entry.id === tone)?.label ?? ''}
                  tone="mint"
                />
                <StatBox
                  label="Shortest"
                  value={Math.min(...ctas.map((cta) => cta.length))}
                  hint="characters"
                  tone="coral"
                />
              </StatRow>

              <ol className="flex flex-col gap-2">
                {ctas.map((cta, index) => (
                  <li key={`${cta}-${index}`} className="border-2 border-ink bg-card p-3">
                    <pre className="output-area whitespace-pre-wrap break-words">{cta}</pre>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Tag tone="neutral">{cta.length} characters</Tag>
                      <CopyButton value={cta} label="Copy this CTA" size="sm" />
                    </div>
                  </li>
                ))}
              </ol>

              <div className="flex flex-wrap gap-2">
                <CopyButton
                  value={ctas.join('\n\n')}
                  label="Copy all"
                  size="sm"
                  variant="secondary"
                />
              </div>
            </>
          )}
        </div>
      }
    />
  )
}
