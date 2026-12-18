import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, Toggle, urlError } from './shared'

/**
 * UTM campaign builder.
 *
 * The base URL keeps its own query string; UTM parameters are appended (or
 * replaced) and every value is percent-encoded with `encodeURIComponent`.
 */

interface Preset {
  label: string
  source: string
  medium: string
}

const PRESETS: Preset[] = [
  { label: 'Google (organic)', source: 'google', medium: 'organic' },
  { label: 'Google Ads', source: 'google', medium: 'cpc' },
  { label: 'Newsletter', source: 'newsletter', medium: 'email' },
  { label: 'LinkedIn', source: 'linkedin', medium: 'social' },
  { label: 'Instagram', source: 'instagram', medium: 'social' },
  { label: 'Email', source: 'email', medium: 'newsletter' },
  { label: 'Partner referral', source: 'partner', medium: 'referral' },
]

interface UtmState {
  base: string
  source: string
  medium: string
  campaign: string
  term: string
  content: string
  includeSource: boolean
  includeMedium: boolean
  includeCampaign: boolean
  includeTerm: boolean
  includeContent: boolean
}

const DEFAULTS: UtmState = {
  base: 'https://example.com/products/running-shoes',
  source: 'google',
  medium: 'cpc',
  campaign: 'spring-shoe-sale',
  term: 'trail running shoes',
  content: 'banner-a',
  includeSource: true,
  includeMedium: true,
  includeCampaign: true,
  includeTerm: false,
  includeContent: false,
}

export default function UtmBuilderTool(_props: ToolComponentProps) {
  const id = useId()
  const [state, setState] = useState<UtmState>(DEFAULTS)

  const set = <K extends keyof UtmState>(key: K, value: UtmState[K]) =>
    setState((prev) => ({ ...prev, [key]: value }))

  const baseProblem = urlError(state.base)

  const built = useMemo(() => {
    if (baseProblem) return ''
    const base = state.base.trim()
    if (!base) return ''

    const hashIndex = base.indexOf('#')
    const hash = hashIndex === -1 ? '' : base.slice(hashIndex)
    const withoutHash = hashIndex === -1 ? base : base.slice(0, hashIndex)
    const queryStart = withoutHash.indexOf('?')
    const origin = queryStart === -1 ? withoutHash : withoutHash.slice(0, queryStart)
    const existingQuery = queryStart === -1 ? '' : withoutHash.slice(queryStart + 1)

    const pairs: string[] = []
    if (existingQuery) {
      for (const chunk of existingQuery.split('&')) {
        if (!chunk) continue
        const [key] = chunk.split('=')
        if (key.toLowerCase().startsWith('utm_')) continue
        pairs.push(chunk)
      }
    }

    const add = (key: string, value: string, enabled: boolean) => {
      if (!enabled) return
      const trimmed = value.trim()
      if (!trimmed) return
      pairs.push(`${key}=${encodeURIComponent(trimmed)}`)
    }

    add('utm_source', state.source, state.includeSource)
    add('utm_medium', state.medium, state.includeMedium)
    add('utm_campaign', state.campaign, state.includeCampaign)
    add('utm_term', state.term, state.includeTerm)
    add('utm_content', state.content, state.includeContent)

    const query = pairs.length ? `?${pairs.join('&')}` : ''
    return `${origin}${query}${hash}`
  }, [state, baseProblem])

  const applied = [
    state.includeSource && state.source.trim() ? 'utm_source' : null,
    state.includeMedium && state.medium.trim() ? 'utm_medium' : null,
    state.includeCampaign && state.campaign.trim() ? 'utm_campaign' : null,
    state.includeTerm && state.term.trim() ? 'utm_term' : null,
    state.includeContent && state.content.trim() ? 'utm_content' : null,
  ].filter((v): v is string => v !== null)

  return (
    <ToolShell
      inputTitle="Campaign"
      outputTitle="Tagged URL"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field label="Base URL" htmlFor={`${id}-base`} hint="Your destination page, with or without a query string.">
            <ToolInput
              id={`${id}-base`}
              value={state.base}
              onChange={(v) => set('base', v)}
              placeholder="https://example.com/page"
            />
          </Field>

          <div>
            <h3 className="label">Presets</h3>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    set('source', preset.source)
                    set('medium', preset.medium)
                    set('includeSource', true)
                    set('includeMedium', true)
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <Toggle
              id={`${id}-inc-source`}
              label="Include utm_source"
              checked={state.includeSource}
              onChange={(v) => set('includeSource', v)}
              hint="Where the traffic comes from, e.g. google."
            />
            <Field label="utm_source" htmlFor={`${id}-source`}>
              <ToolInput
                id={`${id}-source`}
                value={state.source}
                onChange={(v) => set('source', v)}
                placeholder="google"
              />
            </Field>

            <Toggle
              id={`${id}-inc-medium`}
              label="Include utm_medium"
              checked={state.includeMedium}
              onChange={(v) => set('includeMedium', v)}
              hint="The marketing channel, e.g. cpc or email."
            />
            <Field label="utm_medium" htmlFor={`${id}-medium`}>
              <ToolInput
                id={`${id}-medium`}
                value={state.medium}
                onChange={(v) => set('medium', v)}
                placeholder="cpc"
              />
            </Field>

            <Toggle
              id={`${id}-inc-campaign`}
              label="Include utm_campaign"
              checked={state.includeCampaign}
              onChange={(v) => set('includeCampaign', v)}
              hint="Names the specific promotion or campaign."
            />
            <Field label="utm_campaign" htmlFor={`${id}-campaign`}>
              <ToolInput
                id={`${id}-campaign`}
                value={state.campaign}
                onChange={(v) => set('campaign', v)}
                placeholder="spring-sale"
              />
            </Field>

            <Toggle
              id={`${id}-inc-term`}
              label="Include utm_term"
              checked={state.includeTerm}
              onChange={(v) => set('includeTerm', v)}
              hint="The paid keyword, if you are running search ads."
            />
            <Field label="utm_term" htmlFor={`${id}-term`}>
              <ToolInput
                id={`${id}-term`}
                value={state.term}
                onChange={(v) => set('term', v)}
                placeholder="trail running shoes"
              />
            </Field>

            <Toggle
              id={`${id}-inc-content`}
              label="Include utm_content"
              checked={state.includeContent}
              onChange={(v) => set('includeContent', v)}
              hint="Distinguishes similar links or creative."
            />
            <Field label="utm_content" htmlFor={`${id}-content`}>
              <ToolInput
                id={`${id}-content`}
                value={state.content}
                onChange={(v) => set('content', v)}
                placeholder="banner-a"
              />
            </Field>
          </div>

          <Button variant="secondary" onClick={() => setState(DEFAULTS)}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          {baseProblem && (
            <ErrorState
              title="Check the base URL"
              message={baseProblem}
              onRetry={() => set('base', '')}
            />
          )}

          <StatRow>
            <StatBox label="Parameters" value={applied.length} tone="yellow" />
            <StatBox label="URL length" value={`${built.length} ch`} tone="blue" />
            <StatBox label="Source" value={state.includeSource ? state.source || '—' : 'off'} tone="mint" />
            <StatBox label="Medium" value={state.includeMedium ? state.medium || '—' : 'off'} tone="coral" />
          </StatRow>

          <div className="border-2 border-ink bg-paper p-3">
            <p className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-600">
              Final URL
            </p>
            <p className="mt-1 font-mono text-[13px] break-all">{built || 'Enter a base URL to preview it.'}</p>
          </div>

          {applied.length === 0 && !baseProblem && state.base.trim() && (
            <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
              No UTM parameters are included — the tagged URL is the same as the base URL.
            </p>
          )}

          <ToolOutput
            value={built}
            downloadName="campaign-url.txt"
            mime="text/plain;charset=utf-8"
            copyLabel="Copy URL"
            emptyMessage="Enter a base URL to build the tagged link."
          />
        </>
      }
    />
  )
}
