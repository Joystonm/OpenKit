import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, truncate, urlError } from './shared'

/**
 * SERP preview.
 *
 * Renders a mock Google result with realistic truncation, reports the raw
 * lengths and flags over-length values. The limits are guidelines — Google
 * measures in pixels and rewrites snippets — and the tool says so.
 */

const TITLE_LIMIT = 60
const DESC_LIMIT = 155

interface State {
  title: string
  description: string
  url: string
}

const DEFAULTS: State = {
  title: 'The Ultimate Guide to Trail Running Shoes for 2026',
  description:
    'We tested 22 pairs of trail shoes over 400 miles. Here is what actually matters when you are running on trail.',
  url: 'https://example.com/blog/trail-running-shoes-2026',
}

function breadcrumb(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) return 'example.com › page'
  try {
    const parsed = new URL(trimmed)
    const segments = parsed.pathname.split('/').filter(Boolean)
    return [parsed.hostname.replace(/^www\./, ''), ...segments].join(' › ')
  } catch {
    return trimmed.replace(/^https?:\/\//, '').replace(/\//g, ' › ')
  }
}

export default function SerpPreviewTool(_props: ToolComponentProps) {
  const id = useId()
  const [state, setState] = useState<State>(DEFAULTS)

  const set = <K extends keyof State>(key: K, value: State[K]) =>
    setState((prev) => ({ ...prev, [key]: value }))

  const urlProblem = urlError(state.url)
  const titleOver = state.title.length > TITLE_LIMIT
  const descOver = state.description.length > DESC_LIMIT

  const shownTitle = useMemo(() => truncate(state.title, TITLE_LIMIT), [state.title])
  const shownDesc = useMemo(() => truncate(state.description, DESC_LIMIT), [state.description])

  const previewText = useMemo(
    () =>
      [
        `URL: ${state.url}`,
        `Title (${state.title.length} chars): ${state.title}`,
        `Description (${state.description.length} chars): ${state.description}`,
        '',
        'As it would appear (approximate):',
        shownTitle,
        shownDesc,
      ].join('\n'),
    [state, shownTitle, shownDesc],
  )

  const result = (
    <div className="w-full">
      <p className="truncate text-xs text-ink-600">{breadcrumb(state.url)}</p>
      <p className="mt-0.5 font-display text-lg leading-snug text-[#1a0dab]">
        {shownTitle || 'Your page title'}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-ink-700">
        {shownDesc || 'Your meta description will appear here.'}
      </p>
    </div>
  )

  return (
    <ToolShell
      inputTitle="Page details"
      outputTitle="Search preview"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Title"
            htmlFor={`${id}-title`}
            count={state.title.length}
            max={TITLE_LIMIT}
            warn={titleOver}
            hint="Roughly 50–60 characters before Google truncates it."
          >
            <ToolInput id={`${id}-title`} value={state.title} onChange={(v) => set('title', v)} />
          </Field>
          <Field
            label="Description"
            htmlFor={`${id}-desc`}
            count={state.description.length}
            max={DESC_LIMIT}
            warn={descOver}
            hint="Roughly 150–160 characters before Google truncates it."
          >
            <ToolInput
              id={`${id}-desc`}
              value={state.description}
              onChange={(v) => set('description', v)}
            />
          </Field>
          <Field label="URL" htmlFor={`${id}-url`} hint="The page address, including the path.">
            <ToolInput id={`${id}-url`} value={state.url} onChange={(v) => set('url', v)} />
          </Field>
          <Button variant="secondary" onClick={() => setState(DEFAULTS)}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          {urlProblem && (
            <ErrorState
              title="Check the URL"
              message={urlProblem}
              onRetry={() => set('url', '')}
            />
          )}

          <StatRow>
            <StatBox label="Title length" value={`${state.title.length} ch`} tone="yellow" hint={`target ${TITLE_LIMIT}`} />
            <StatBox label="Description length" value={`${state.description.length} ch`} tone="blue" hint={`target ${DESC_LIMIT}`} />
            <StatBox
              label="Title status"
              value={titleOver ? 'Too long' : 'OK'}
              tone="coral"
              hint={titleOver ? 'will be cut' : 'fits the guideline'}
            />
            <StatBox
              label="Description status"
              value={descOver ? 'Too long' : 'OK'}
              tone="mint"
              hint={descOver ? 'will be cut' : 'fits the guideline'}
            />
          </StatRow>

          <div className="border-2 border-ink bg-card p-4">{result}</div>

          <div className="border-2 border-ink bg-card p-3">
            <p className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-400">
              Mobile width
            </p>
            <div className="mx-auto mt-2 max-w-[320px]">{result}</div>
          </div>

          {titleOver && (
            <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
              The title is {state.title.length - TITLE_LIMIT} characters over the guideline — Google will
              likely replace the tail with its own text.
            </p>
          )}
          {descOver && (
            <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
              The description is {state.description.length - DESC_LIMIT} characters over the guideline — the
              snippet will be shortened.
            </p>
          )}

          <p className="border-2 border-ink bg-accent-blue/20 px-3 py-2 text-sm">
            These are guidelines, not the real limits. Google measures in pixels, varies the cut-off with
            the query and the screen width, and frequently rewrites the snippet from the page body
            instead of using your meta description.
          </p>

          <CopyButton value={previewText} label="Copy preview text" size="sm" />
        </>
      }
    />
  )
}
