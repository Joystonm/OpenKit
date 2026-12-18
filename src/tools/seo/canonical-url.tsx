import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, Toggle, escapeHtml } from './shared'

/**
 * Canonical URL generator.
 *
 * Normalises a URL — strips tracking parameters, forces https, lowercases the
 * host, optionally removes "www.", removes the trailing slash, drops the
 * fragment, removes default ports and sorts the remaining query parameters —
 * then shows exactly what changed.
 */

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'utm_source_platform',
  'utm_creative_format',
  'utm_marketing_tactic',
  'gclid',
  'dclid',
  'gbraid',
  'wbraid',
  'fbclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'yclid',
  'igshid',
  'ttclid',
  'twclid',
  'srsltid',
  'si',
  'ref',
  'ref_src',
  'referrer',
  '_ga',
  '_gl',
  'yclid',
  'pk_campaign',
  'pk_kwd',
  'pk_source',
  'mtm_campaign',
  'mtm_medium',
  'mtm_source',
  'hsa_campaign',
  'hsa_grp',
  '_hsenc',
  '_hsmi',
  'vero_conv',
  'vero_id',
  'wickedid',
  'rb_clickid',
  's_kwcid',
  'campaign',
  'campaignid',
  'adgroupid',
])

interface Change {
  label: string
  before: string
  after: string
}

interface Result {
  normalised: string
  changes: Change[]
  removedParams: string[]
  error: string | null
}

function normaliseUrl(input: string, keepWww: boolean): Result {
  const raw = input.trim()
  if (!raw) {
    return { normalised: '', changes: [], removedParams: [], error: null }
  }

  const changes: Change[] = []
  const removedParams: string[] = []

  let candidate = raw
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    candidate = `https://${candidate}`
    changes.push({ label: 'Added protocol', before: raw, after: candidate })
  }

  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    return {
      normalised: '',
      changes: [],
      removedParams: [],
      error: 'That is not a valid URL. Check for typos, spaces or a missing domain.',
    }
  }

  if (url.protocol === 'http:') {
    url.protocol = 'https:'
    changes.push({ label: 'Scheme', before: 'http', after: 'https' })
  } else if (url.protocol !== 'https:') {
    return {
      normalised: '',
      changes: [],
      removedParams: [],
      error: 'Only http:// and https:// URLs can be used as a canonical target.',
    }
  }

  const originalHost = url.hostname
  const lowerHost = url.hostname.toLowerCase()
  if (lowerHost !== originalHost) {
    url.hostname = lowerHost
    changes.push({ label: 'Host case', before: originalHost, after: lowerHost })
  }

  if (!keepWww && url.hostname.startsWith('www.')) {
    const without = url.hostname.slice(4)
    url.hostname = without
    changes.push({ label: 'www prefix', before: `www.${without}`, after: without })
  }

  // The URL parser already drops the default port for the scheme it was
  // given, so look at the raw string to report an explicit :80 or :443.
  const rawAuthority = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/([^/?#]*)/.exec(candidate)?.[1] ?? ''
  const rawPort = /:(\d+)$/.exec(rawAuthority)?.[1]
  if (rawPort === '80' || rawPort === '443') {
    changes.push({ label: 'Default port', before: `:${rawPort}`, after: 'removed' })
  }
  // A port that only became default after the scheme switch is dropped too.
  if (url.port === '443') {
    url.port = ''
  }

  if (url.hash) {
    const hash = url.hash
    url.hash = ''
    changes.push({ label: 'Fragment', before: hash, after: 'removed' })
  }

  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    const trimmed = url.pathname.replace(/\/+$/, '')
    url.pathname = trimmed
    changes.push({ label: 'Trailing slash', before: `${trimmed}/`, after: trimmed })
  }

  const originalParams = [...url.searchParams.keys()]
  for (const key of originalParams) {
    const lower = key.toLowerCase()
    if (TRACKING_PARAMS.has(lower) || lower.startsWith('utm_')) {
      removedParams.push(key)
      url.searchParams.delete(key)
    }
  }

  if (removedParams.length > 0) {
    changes.push({
      label: 'Tracking parameters',
      before: removedParams.join(', '),
      after: 'removed',
    })
  }

  const keptKeys = [...url.searchParams.keys()].join(',')
  url.searchParams.sort()
  const sortedKeys = [...url.searchParams.keys()].join(',')
  if (keptKeys !== sortedKeys) {
    changes.push({ label: 'Query order', before: keptKeys || '(none)', after: sortedKeys || '(none)' })
  }

  // Rebuild the query string with percent-encoding rather than the
  // form-encoding the URL object would otherwise use (space → "+").
  const query = [...url.searchParams.entries()]
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&')

  const normalised = `${url.origin}${url.pathname}${query ? `?${query}` : ''}`

  return { normalised, changes, removedParams, error: null }
}

export default function CanonicalUrlTool(_props: ToolComponentProps) {
  const id = useId()
  const [url, setUrl] = useState('http://www.example.com/products/shoes/?utm_source=google&utm_campaign=sale&gclid=abc123&size=42&color=blue#reviews')
  const [keepWww, setKeepWww] = useState(false)

  const result = useMemo(() => normaliseUrl(url, keepWww), [url, keepWww])

  const tag = result.error || !result.normalised
    ? ''
    : `<link rel="canonical" href="${escapeHtml(result.normalised)}" />`

  return (
    <ToolShell
      inputTitle="URL"
      outputTitle="Canonical"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field label="Page URL" htmlFor={`${id}-url`} hint="Paste the URL exactly as it appears.">
            <ToolInput
              id={`${id}-url`}
              value={url}
              onChange={setUrl}
              placeholder="https://www.example.com/page?utm_source=google"
            />
          </Field>

          <Toggle
            id={`${id}-www`}
            label="Keep the www prefix"
            checked={keepWww}
            onChange={setKeepWww}
            hint="Most sites prefer one form only — pick www or bare domain and stick to it."
          />

          <Button
            variant="secondary"
            onClick={() => {
              setUrl('http://www.example.com/products/shoes/?utm_source=google&utm_campaign=sale&gclid=abc123&size=42&color=blue#reviews')
              setKeepWww(false)
            }}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          {result.error && (
            <ErrorState
              title="Cannot normalise that URL"
              message={result.error}
              onRetry={() => setUrl('')}
            />
          )}

          <StatRow>
            <StatBox label="Changes" value={result.changes.length} tone="yellow" />
            <StatBox label="Params removed" value={result.removedParams.length} tone="coral" />
            <StatBox label="Length" value={`${result.normalised.length} ch`} tone="blue" />
            <StatBox label="Scheme" value={result.normalised ? result.normalised.split(':')[0] : '—'} tone="mint" />
          </StatRow>

          <div className="border-2 border-ink bg-paper p-3">
            <p className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-600">
              Before
            </p>
            <p className="mt-1 font-mono text-[13px] break-all text-ink-600">{url || '(empty)'}</p>
          </div>

          <div className="border-2 border-ink bg-accent-mint/40 p-3">
            <p className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-600">
              After
            </p>
            <p className="mt-1 font-mono text-[13px] break-all">
              {result.normalised || 'Enter a URL to see the normalised version.'}
            </p>
          </div>

          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
              What changed
            </h3>
            {result.changes.length === 0 ? (
              <p className="mt-2 text-sm text-ink-400">
                {result.error ? 'No changes — the URL could not be parsed.' : 'The URL was already normalised.'}
              </p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-ink text-left">
                      <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Change</th>
                      <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Before</th>
                      <th className="py-1.5 font-display text-xs uppercase tracking-wide">After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.changes.map((change) => (
                      <tr key={change.label} className="border-b border-ink-200 align-top">
                        <td className="py-1 pr-3 font-display font-bold">{change.label}</td>
                        <td className="py-1 pr-3 font-mono break-all text-ink-600">{change.before}</td>
                        <td className="py-1 font-mono break-all">{change.after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <ToolOutput
            value={tag}
            downloadName="canonical.html"
            mime="text/html;charset=utf-8"
            copyLabel="Copy tag"
            emptyMessage="Enter a URL to build the canonical link."
          />
        </>
      }
    />
  )
}
