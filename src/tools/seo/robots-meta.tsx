import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Field, SubHead, Toggle } from './shared'

/**
 * Robots meta tag generator.
 *
 * Builds the `content` value for `<meta name="robots">` (and the optional
 * `googlebot` variant) from individual directives, with a plain-English
 * explanation of what each one does.
 */

interface State {
  index: boolean
  follow: boolean
  noarchive: boolean
  nosnippet: boolean
  noimageindex: boolean
  notranslate: boolean
  noindex: boolean
  nofollow: boolean
  maxSnippet: string
  maxImagePreview: string
  maxVideoPreview: string
  googlebot: boolean
}

const DEFAULTS: State = {
  index: true,
  follow: true,
  noarchive: false,
  nosnippet: false,
  noimageindex: false,
  notranslate: false,
  noindex: false,
  nofollow: false,
  maxSnippet: '',
  maxImagePreview: '',
  maxVideoPreview: '',
  googlebot: false,
}

const SNIPPET_OPTIONS = [
  { value: '', label: 'Not set' },
  { value: '-1', label: '-1 (no limit)' },
  { value: '0', label: '0 (no snippet)' },
  { value: '50', label: '50 characters' },
  { value: '100', label: '100 characters' },
  { value: '150', label: '150 characters' },
]

const IMAGE_PREVIEW_OPTIONS = [
  { value: '', label: 'Not set' },
  { value: 'standard', label: 'standard' },
  { value: 'none', label: 'none (no image preview)' },
  { value: '2', label: '2 seconds' },
  { value: '5', label: '5 seconds' },
  { value: '10', label: '10 seconds' },
  { value: '20', label: '20 seconds' },
]

const VIDEO_PREVIEW_OPTIONS = [
  { value: '', label: 'Not set' },
  { value: '1', label: '1 second' },
  { value: '2', label: '2 seconds' },
  { value: '5', label: '5 seconds' },
  { value: '10', label: '10 seconds' },
  { value: '30', label: '30 seconds' },
]

interface Directive {
  key: keyof State
  label: string
  explanation: string
}

const DIRECTIVES: Directive[] = [
  {
    key: 'index',
    label: 'index',
    explanation: 'Allows the page to appear in search results. This is the default.',
  },
  {
    key: 'noindex',
    label: 'noindex',
    explanation: 'Stops the page appearing in search results. Use it for thin or private pages.',
  },
  {
    key: 'follow',
    label: 'follow',
    explanation: 'Lets the crawler follow links on the page and pass ranking signals onward.',
  },
  {
    key: 'nofollow',
    label: 'nofollow',
    explanation: 'Asks the crawler not to follow the links on this page.',
  },
  {
    key: 'noarchive',
    label: 'noarchive',
    explanation: 'Stops search engines showing a cached copy of the page.',
  },
  {
    key: 'nosnippet',
    label: 'nosnippet',
    explanation: 'Stops search engines showing a text snippet (or a video preview) for the page.',
  },
  {
    key: 'noimageindex',
    label: 'noimageindex',
    explanation: 'Stops images on the page from being indexed and shown in image search.',
  },
  {
    key: 'notranslate',
    label: 'notranslate',
    explanation: 'Asks search engines not to offer a translated version of the page.',
  },
]

export default function RobotsMetaTool(_props: ToolComponentProps) {
  const id = useId()
  const [state, setState] = useState<State>(DEFAULTS)

  const set = <K extends keyof State>(key: K, value: State[K]) =>
    setState((prev) => ({ ...prev, [key]: value }))

  // General directives — understood by every crawler.
  const general = useMemo(() => {
    const parts: string[] = []
    if (state.noindex) parts.push('noindex')
    else if (state.index) parts.push('index')
    if (state.nofollow) parts.push('nofollow')
    else if (state.follow) parts.push('follow')
    if (state.noarchive) parts.push('noarchive')
    if (state.nosnippet) parts.push('nosnippet')
    if (state.noimageindex) parts.push('noimageindex')
    if (state.notranslate) parts.push('notranslate')
    return parts
  }, [state])

  // Preview limits — these are Google-specific directives.
  const googleSpecific = useMemo(() => {
    const parts: string[] = []
    if (state.maxSnippet) parts.push(`max-snippet:${state.maxSnippet}`)
    if (state.maxImagePreview) parts.push(`max-image-preview:${state.maxImagePreview}`)
    if (state.maxVideoPreview) parts.push(`max-video-preview:${state.maxVideoPreview}`)
    return parts
  }, [state.maxSnippet, state.maxImagePreview, state.maxVideoPreview])

  const content = useMemo(
    () =>
      [...general, ...(state.googlebot ? [] : googleSpecific)].join(', '),
    [general, googleSpecific, state.googlebot],
  )

  const googlebotContent = useMemo(
    () => (state.googlebot ? [...general, ...googleSpecific].join(', ') : ''),
    [general, googleSpecific, state.googlebot],
  )

  const tags = useMemo(() => {
    const lines: string[] = []
    if (content) lines.push(`<meta name="robots" content="${content}" />`)
    if (state.googlebot && googlebotContent) {
      lines.push(`<meta name="googlebot" content="${googlebotContent}" />`)
    }
    return lines.join('\n')
  }, [content, state.googlebot, googlebotContent])

  const conflict =
    state.index && state.noindex
      ? 'index and noindex are both on — noindex wins.'
      : state.follow && state.nofollow
        ? 'follow and nofollow are both on — nofollow wins.'
        : null

  return (
    <ToolShell
      inputTitle="Directives"
      outputTitle="Meta tag"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SubHead>Indexing</SubHead>
          <div className="flex flex-wrap gap-4">
            <Toggle id={`${id}-index`} label="index" checked={state.index} onChange={(v) => set('index', v)} />
            <Toggle
              id={`${id}-noindex`}
              label="noindex"
              checked={state.noindex}
              onChange={(v) => set('noindex', v)}
            />
          </div>

          <SubHead>Links</SubHead>
          <div className="flex flex-wrap gap-4">
            <Toggle id={`${id}-follow`} label="follow" checked={state.follow} onChange={(v) => set('follow', v)} />
            <Toggle
              id={`${id}-nofollow`}
              label="nofollow"
              checked={state.nofollow}
              onChange={(v) => set('nofollow', v)}
            />
          </div>

          <SubHead>Other directives</SubHead>
          <div className="flex flex-wrap gap-4">
            <Toggle
              id={`${id}-noarchive`}
              label="noarchive"
              checked={state.noarchive}
              onChange={(v) => set('noarchive', v)}
            />
            <Toggle
              id={`${id}-nosnippet`}
              label="nosnippet"
              checked={state.nosnippet}
              onChange={(v) => set('nosnippet', v)}
            />
            <Toggle
              id={`${id}-noimageindex`}
              label="noimageindex"
              checked={state.noimageindex}
              onChange={(v) => set('noimageindex', v)}
            />
            <Toggle
              id={`${id}-notranslate`}
              label="notranslate"
              checked={state.notranslate}
              onChange={(v) => set('notranslate', v)}
            />
          </div>

          <SubHead>Snippet and preview limits</SubHead>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="max-snippet" htmlFor={`${id}-snippet`}>
              <select
                id={`${id}-snippet`}
                className="select"
                value={state.maxSnippet}
                onChange={(e) => set('maxSnippet', e.target.value)}
              >
                {SNIPPET_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="max-image-preview" htmlFor={`${id}-image`}>
              <select
                id={`${id}-image`}
                className="select"
                value={state.maxImagePreview}
                onChange={(e) => set('maxImagePreview', e.target.value)}
              >
                {IMAGE_PREVIEW_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="max-video-preview" htmlFor={`${id}-video`}>
              <select
                id={`${id}-video`}
                className="select"
                value={state.maxVideoPreview}
                onChange={(e) => set('maxVideoPreview', e.target.value)}
              >
                {VIDEO_PREVIEW_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <SubHead>Also apply to Google</SubHead>
          <Toggle
            id={`${id}-googlebot`}
            label="Emit a googlebot variant"
            checked={state.googlebot}
            onChange={(v) => set('googlebot', v)}
            hint="Moves the preview limits into a second, Google-only meta tag."
          />

          <Button variant="secondary" onClick={() => setState(DEFAULTS)}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Directives" value={content ? content.split(', ').length : 0} tone="yellow" />
            <StatBox label="Indexing" value={state.noindex ? 'noindex' : state.index ? 'index' : 'none'} tone="blue" />
            <StatBox label="Links" value={state.nofollow ? 'nofollow' : state.follow ? 'follow' : 'none'} tone="coral" />
            <StatBox label="Googlebot tag" value={state.googlebot ? 'yes' : 'no'} tone="mint" />
          </StatRow>

          {conflict && (
            <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-sm">
              <span className="font-display text-[11px] font-bold uppercase tracking-wide">WARN —</span>{' '}
              {conflict}
            </p>
          )}

          <div className="border-2 border-ink bg-paper p-3">
            <p className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-600">
              Content value
            </p>
            <p className="mt-1 font-mono text-[13px] break-all">{content || '(empty)'}</p>
          </div>

          <SubHead>What each directive does</SubHead>
          <ul className="flex flex-col gap-2">
            {DIRECTIVES.map((directive) => {
              const active = Boolean(state[directive.key])
              return (
                <li key={directive.key} className="flex items-start gap-2 text-sm">
                  <span
                    className={`shrink-0 font-display text-[11px] font-bold uppercase tracking-wide ${
                      active ? 'text-ink' : 'text-ink-400'
                    }`}
                  >
                    {active ? 'ON —' : 'OFF —'}
                  </span>
                  <span className="min-w-0">
                    <span className="font-mono font-bold">{directive.label}</span>
                    <span className="text-ink-600"> — {directive.explanation}</span>
                  </span>
                </li>
              )
            })}
          </ul>

          <ToolOutput
            value={tags}
            downloadName="robots-meta.html"
            mime="text/html;charset=utf-8"
            copyLabel="Copy tag"
            emptyMessage="Turn on at least one directive to build the tag."
          />
        </>
      }
    />
  )
}
