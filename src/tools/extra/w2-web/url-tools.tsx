import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  buildUrl,
  encodeQueryPairs,
  parseQueryString,
  parseUrl,
} from './lib/urlkit'
import type { UrlPartsInput } from './lib/urlkit'
import { buildAnchorHref, dedupeSlugs, slugifyHeading } from './lib/anchor'
import type { SlugCase, SlugEncoding, SlugOptions, SlugSeparator } from './lib/anchor'
import { DetailRow, Field, ProblemList, ProblemRow, Segmented, SelectField, SubHead, Toggle } from './shared'

/* -------------------------------------------------------------------------- */
/*  Entry point                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The Web Development URL tools.
 *
 * One file serves four catalogue entries; each one branches on `tool.id`.
 */
export default function WebUrlTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'web-url-parser':
      return <UrlParserTool />
    case 'web-url-builder':
      return <UrlBuilderTool />
    case 'web-query-string-editor':
      return <QueryStringEditorTool />
    case 'web-anchor-link-builder':
      return <AnchorLinkBuilderTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No URL tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  1. URL Parser                                                             */
/* -------------------------------------------------------------------------- */

function UrlParserTool() {
  const inputId = useId()
  const [url, setUrl] = useState('https://www.example.com:8443/docs/guide?q=hello%20world&page=2#section-3')

  const parsed = useMemo(() => parseUrl(url), [url])

  const report = useMemo(() => {
    if (!parsed.ok) return ''
    const lines: string[] = []
    for (const slice of parsed.slices) {
      lines.push(`${slice.label}: ${slice.raw === '' ? '(empty)' : slice.raw}`)
      if (slice.raw !== slice.decoded) {
        lines.push(`  decoded: ${slice.decoded}`)
      }
    }
    lines.push('')
    lines.push(`Origin: ${parsed.origin}`)
    if (parsed.params.length > 0) {
      lines.push('')
      lines.push('Query parameters:')
      for (const pair of parsed.params) {
        lines.push(`  ${pair.key} = ${pair.value === '' ? '(empty)' : pair.value}`)
      }
    }
    return lines.join('\n')
  }, [parsed])

  return (
    <ToolShell
      inputTitle="URL to break down"
      outputTitle="Parts"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <ToolTextArea
            id={inputId}
            label="URL"
            value={url}
            onChange={setUrl}
            rows={4}
            placeholder="https://example.com/page?a=1#top"
            hint="The scheme is optional — https:// is assumed when it is missing."
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => setUrl('')} disabled={url === ''}>
              Clear
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {url.trim() !== '' && !parsed.ok && (
            <ErrorState title="That URL cannot be read" message={parsed.error ?? 'Unknown error.'} />
          )}
          {parsed.ok && (
            <>
              <StatRow>
                <StatBox label="Length" value={parsed.full.length} hint="characters" />
                <StatBox label="Path depth" value={parsed.pathname.split('/').filter(Boolean).length} tone="blue" />
                <StatBox label="Query params" value={parsed.params.length} tone="yellow" />
                <StatBox
                  label="Fragment"
                  value={parsed.hash === '' ? 'None' : 'Yes'}
                  tone="mint"
                />
              </StatRow>

              <div>
                <SubHead>Raw and decoded</SubHead>
                <div className="mt-2">
                  {parsed.slices.map((slice) => (
                    <DetailRow
                      key={slice.label}
                      label={slice.label}
                      value={
                        slice.raw === '' ? (
                          <span className="text-ink-400">(empty)</span>
                        ) : slice.raw === slice.decoded ? (
                          <span className="font-mono text-[13px]">{slice.raw}</span>
                        ) : (
                          <span className="flex flex-col gap-0.5">
                            <span className="font-mono text-[13px]">{slice.raw}</span>
                            <span className="font-mono text-[13px] text-ink-600">
                              → {slice.decoded}
                            </span>
                          </span>
                        )
                      }
                    />
                  ))}
                </div>
              </div>

              {parsed.warnings.length > 0 && (
                <div>
                  <SubHead>Notes</SubHead>
                  <div className="mt-2">
                    <ProblemList>
                      {parsed.warnings.map((warning, index) => (
                        <ProblemRow key={index} tone={warning.level === 'error' ? 'error' : warning.level === 'warn' ? 'warn' : 'info'}>
                          {warning.message}
                        </ProblemRow>
                      ))}
                    </ProblemList>
                  </div>
                </div>
              )}

              <ToolOutput
                value={report}
                emptyMessage="The breakdown appears here once a valid URL is entered."
                downloadName="url-breakdown.txt"
              />
            </>
          )}
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  2. URL Builder                                                            */
/* -------------------------------------------------------------------------- */

const SCHEME_OPTIONS = [
  { value: 'https', label: 'https://' },
  { value: 'http', label: 'http://' },
  { value: 'ftp', label: 'ftp://' },
  { value: 'ws', label: 'ws://' },
  { value: 'wss', label: 'wss://' },
]

function UrlBuilderTool() {
  const baseId = useId()
  const [parts, setParts] = useState<UrlPartsInput>({
    scheme: 'https',
    hostname: 'example.com',
    port: '',
    pathname: '/docs/guide',
    search: 'utm_source=newsletter&utm_medium=email',
    hash: 'installation',
    username: '',
    password: '',
  })
  const [showCredentials, setShowCredentials] = useState(false)

  const built = useMemo(() => buildUrl(parts), [parts])

  const update = (patch: Partial<UrlPartsInput>) =>
    setParts((current) => ({ ...current, ...patch }))

  return (
    <ToolShell
      inputTitle="URL parts"
      outputTitle="Assembled URL"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <SelectField
            label="Protocol"
            htmlFor={`${baseId}-scheme`}
            value={parts.scheme}
            options={SCHEME_OPTIONS}
            onChange={(value) => update({ scheme: value })}
          />

          <Field label="Host" htmlFor={`${baseId}-host`} hint="The domain name, without a scheme.">
            <input
              id={`${baseId}-host`}
              className="input font-mono text-[13px]"
              value={parts.hostname}
              placeholder="example.com"
              onChange={(e) => update({ hostname: e.target.value })}
            />
          </Field>

          <Field label="Port" htmlFor={`${baseId}-port`} hint="Leave empty to use the default for the protocol.">
            <input
              id={`${baseId}-port`}
              className="input font-mono text-[13px]"
              value={parts.port}
              placeholder="443"
              inputMode="numeric"
              onChange={(e) => update({ port: e.target.value })}
            />
          </Field>

          <Field label="Path" htmlFor={`${baseId}-path`} hint="A leading slash is added if you leave it out.">
            <input
              id={`${baseId}-path`}
              className="input font-mono text-[13px]"
              value={parts.pathname}
              placeholder="/docs/guide"
              onChange={(e) => update({ pathname: e.target.value })}
            />
          </Field>

          <Field label="Query string" htmlFor={`${baseId}-query`} hint="Without the leading question mark.">
            <input
              id={`${baseId}-query`}
              className="input font-mono text-[13px]"
              value={parts.search}
              placeholder="a=1&b=2"
              onChange={(e) => update({ search: e.target.value })}
            />
          </Field>

          <Field label="Hash" htmlFor={`${baseId}-hash`} hint="Without the leading #.">
            <input
              id={`${baseId}-hash`}
              className="input font-mono text-[13px]"
              value={parts.hash}
              placeholder="section"
              onChange={(e) => update({ hash: e.target.value })}
            />
          </Field>

          <Toggle
            id={`${baseId}-show-credentials`}
            label="Include a username and password"
            checked={showCredentials}
            onChange={setShowCredentials}
            hint="Credentials in a URL are visible to anyone the link is shared with."
          />

          {showCredentials && (
            <div className="flex flex-col gap-3">
              <Field label="Username" htmlFor={`${baseId}-user`}>
                <input
                  id={`${baseId}-user`}
                  className="input font-mono text-[13px]"
                  value={parts.username}
                  onChange={(e) => update({ username: e.target.value })}
                />
              </Field>
              <Field label="Password" htmlFor={`${baseId}-pass`}>
                <input
                  id={`${baseId}-pass`}
                  className="input font-mono text-[13px]"
                  type="password"
                  value={parts.password}
                  onChange={(e) => update({ password: e.target.value })}
                />
              </Field>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setParts({
                  scheme: 'https',
                  hostname: 'example.com',
                  port: '',
                  pathname: '/docs/guide',
                  search: 'utm_source=newsletter&utm_medium=email',
                  hash: 'installation',
                  username: '',
                  password: '',
                })
              }
            >
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {built.issues.length > 0 && (
            <div>
              <SubHead>Checks</SubHead>
              <div className="mt-2">
                <ProblemList>
                  {built.issues.map((issue, index) => (
                    <ProblemRow
                      key={index}
                      tone={issue.level === 'error' ? 'error' : issue.level === 'warning' ? 'warn' : 'info'}
                    >
                      {issue.message}
                    </ProblemRow>
                  ))}
                </ProblemList>
              </div>
            </div>
          )}

          {built.ok && (
            <StatRow>
              <StatBox label="Length" value={built.url.length} hint="characters" />
              <StatBox label="Scheme" value={parts.scheme.toUpperCase()} tone="blue" />
              <StatBox
                label="Port"
                value={parts.port.trim() === '' ? 'Default' : parts.port.trim()}
                tone="yellow"
              />
              <StatBox
                label="Status"
                value={built.issues.length === 0 ? 'Clean' : 'Check it'}
                tone={built.issues.length === 0 ? 'mint' : 'coral'}
              />
            </StatRow>
          )}

          <ToolOutput
            value={built.url}
            emptyMessage="Fill in the host to assemble a URL."
            downloadName="built-url.txt"
          />
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  3. Query String Editor                                                    */
/* -------------------------------------------------------------------------- */

interface EditablePair {
  id: number
  key: string
  value: string
}

let pairCounter = 0

function makePair(key = '', value = ''): EditablePair {
  pairCounter += 1
  return { id: pairCounter, key, value }
}

function QueryStringEditorTool() {
  const baseId = useId()
  const [pairs, setPairs] = useState<EditablePair[]>(() => [
    makePair('utm_source', 'newsletter'),
    makePair('utm_medium', 'email'),
    makePair('page', '2'),
  ])
  const [source, setSource] = useState('utm_source=newsletter&utm_medium=email&page=2')
  const [baseUrl, setBaseUrl] = useState('')
  const [encode, setEncode] = useState(true)
  const [sort, setSort] = useState(false)
  const [separator, setSeparator] = useState<'&' | ';'>('&')

  const list = useMemo(() => pairs.map((pair) => ({ key: pair.key, value: pair.value })), [pairs])

  const encoded = useMemo(
    () => encodeQueryPairs(list, { encode, sort, separator }),
    [encode, list, separator, sort],
  )

  const fullUrl = useMemo(() => {
    if (baseUrl.trim() === '') return ''
    const base = baseUrl.trim().replace(/[?#].*$/, '')
    return encoded === '' ? base : `${base}?${encoded}`
  }, [baseUrl, encoded])

  const update = (id: number, patch: Partial<Omit<EditablePair, 'id'>>) =>
    setPairs((current) => current.map((pair) => (pair.id === id ? { ...pair, ...patch } : pair)))

  const load = () => {
    const parsed = parseQueryString(source)
    if (parsed.length === 0) return
    setPairs(parsed.map((pair) => makePair(pair.key, pair.value)))
  }

  const duplicateKeys = useMemo(() => {
    const seen = new Map<string, number>()
    for (const pair of list) {
      if (pair.key === '') continue
      seen.set(pair.key, (seen.get(pair.key) ?? 0) + 1)
    }
    return [...seen.entries()].filter(([, count]) => count > 1).map(([key]) => key)
  }, [list])

  return (
    <ToolShell
      inputTitle="Parameters"
      outputTitle="Query string"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            {pairs.map((pair, index) => (
              <div key={pair.id} className="flex min-w-0 flex-wrap items-end gap-2">
                <div className="min-w-[7rem] flex-1">
                  <label className="label" htmlFor={`${baseId}-key-${pair.id}`}>
                    Key {index + 1}
                  </label>
                  <input
                    id={`${baseId}-key-${pair.id}`}
                    className="input font-mono text-[13px]"
                    value={pair.key}
                    placeholder="parameter"
                    onChange={(e) => update(pair.id, { key: e.target.value })}
                  />
                </div>
                <div className="min-w-[7rem] flex-1">
                  <label className="label" htmlFor={`${baseId}-value-${pair.id}`}>
                    Value {index + 1}
                  </label>
                  <input
                    id={`${baseId}-value-${pair.id}`}
                    className="input font-mono text-[13px]"
                    value={pair.value}
                    placeholder="value"
                    onChange={(e) => update(pair.id, { value: e.target.value })}
                  />
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  aria-label={`Remove parameter ${index + 1}`}
                  onClick={() => setPairs((current) => current.filter((item) => item.id !== pair.id))}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setPairs((current) => [...current, makePair()])}>
              Add parameter
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPairs([makePair()])}>
              Reset
            </Button>
          </div>

          <Segmented
            legend="Separator"
            value={separator}
            onChange={setSeparator}
            options={[
              { value: '&', label: '& (standard)' },
              { value: ';', label: '; (legacy)' },
            ]}
            hint="& is what every modern browser and server expects."
          />

          <div className="flex flex-col gap-2">
            <Toggle
              id={`${baseId}-encode`}
              label="Percent-encode keys and values"
              checked={encode}
              onChange={setEncode}
              hint="Spaces become %20 and reserved characters are escaped."
            />
            <Toggle
              id={`${baseId}-sort`}
              label="Sort parameters alphabetically"
              checked={sort}
              onChange={setSort}
            />
          </div>

          <div className="border-t-2 border-ink-100 pt-3">
            <SubHead>Load from an existing query string</SubHead>
            <div className="mt-2 flex flex-col gap-2">
              <ToolInput
                id={`${baseId}-source`}
                label="Paste a query string"
                value={source}
                onChange={setSource}
                placeholder="a=1&b=2"
                hint="Existing parameters replace the rows above."
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={load}
                disabled={parseQueryString(source).length === 0}
              >
                Load parameters
              </Button>
            </div>
          </div>

          <Field label="Base URL (optional)" htmlFor={`${baseId}-base`} hint="Used to show the finished link.">
            <input
              id={`${baseId}-base`}
              className="input font-mono text-[13px]"
              value={baseUrl}
              placeholder="https://example.com/page"
              onChange={(e) => setBaseUrl(e.target.value)}
            />
          </Field>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox label="Parameters" value={list.filter((p) => p.key !== '' || p.value !== '').length} />
            <StatBox label="Query length" value={encoded.length} tone="blue" hint="characters" />
            <StatBox
              label="Encoding"
              value={encode ? 'Percent' : 'Raw'}
              tone="yellow"
            />
            <StatBox
              label="Duplicates"
              value={duplicateKeys.length === 0 ? 'None' : duplicateKeys.length}
              tone={duplicateKeys.length === 0 ? 'mint' : 'coral'}
              hint={duplicateKeys.length === 0 ? undefined : duplicateKeys.join(', ')}
            />
          </StatRow>

          {duplicateKeys.length > 0 && (
            <ProblemList>
              <ProblemRow tone="warn">
                The key {duplicateKeys.join(', ')} appears more than once. Servers usually take the
                last value, so check that is what you meant.
              </ProblemRow>
            </ProblemList>
          )}

          <ToolOutput
            value={encoded}
            emptyMessage="Add a parameter to build a query string."
            downloadName="query-string.txt"
          />

          {fullUrl !== '' && (
            <div>
              <SubHead>Full link</SubHead>
              <pre className="output-area mt-2 overflow-auto whitespace-pre-wrap break-words">
                {fullUrl}
              </pre>
            </div>
          )}
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  4. Anchor Link Builder                                                    */
/* -------------------------------------------------------------------------- */

const CASE_OPTIONS: { value: SlugCase; label: string }[] = [
  { value: 'kebab', label: 'kebab-case' },
  { value: 'snake', label: 'snake_case' },
  { value: 'camel', label: 'camelCase' },
  { value: 'preserve', label: 'Keep case' },
]

const SEPARATOR_OPTIONS: { value: SlugSeparator; label: string }[] = [
  { value: '-', label: 'Hyphen (-)' },
  { value: '_', label: 'Underscore (_)' },
  { value: ' ', label: 'Space' },
  { value: '', label: 'Nothing' },
]

const ENCODING_OPTIONS: { value: SlugEncoding; label: string }[] = [
  { value: 'none', label: 'Leave as-is' },
  { value: 'percent', label: 'Percent-encode' },
]

function AnchorLinkBuilderTool() {
  const baseId = useId()
  const [headings, setHeadings] = useState(
    'Getting started\nInstallation & setup\nTroubleshooting: common errors\nGetting started',
  )
  const [pageUrl, setPageUrl] = useState('')
  const [options, setOptions] = useState<SlugOptions>({
    case: 'kebab',
    separator: '-',
    encoding: 'none',
    prefix: '',
  })

  const lines = useMemo(
    () => headings.split('\n').map((line) => line.trim()).filter((line) => line !== ''),
    [headings],
  )

  const slugs = useMemo(() => lines.map((line) => slugifyHeading(line, options)), [lines, options])
  const unique = useMemo(() => dedupeSlugs(slugs), [slugs])

  const first = unique[0] ?? ''
  const href = buildAnchorHref(first, pageUrl)

  const setOption = <K extends keyof SlugOptions>(key: K, value: SlugOptions[K]) =>
    setOptions((current) => ({ ...current, [key]: value }))

  return (
    <ToolShell
      inputTitle="Headings"
      outputTitle="Anchor links"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <ToolTextArea
            id={baseId}
            label="Headings, one per line"
            value={headings}
            onChange={setHeadings}
            rows={6}
            placeholder="Getting started"
            hint="Each line becomes one anchor. Repeated headings get a numbered suffix, the way GitHub does it."
          />

          <Field label="Page URL (optional)" htmlFor={`${baseId}-page`} hint="Leave empty for a link to the current page.">
            <input
              id={`${baseId}-page`}
              className="input font-mono text-[13px]"
              value={pageUrl}
              placeholder="https://example.com/docs"
              onChange={(e) => setPageUrl(e.target.value)}
            />
          </Field>

          <Segmented
            legend="Letter case"
            value={options.case}
            onChange={(value) => setOption('case', value)}
            options={CASE_OPTIONS}
          />

          <Segmented
            legend="Word separator"
            value={options.separator}
            onChange={(value) => setOption('separator', value)}
            options={SEPARATOR_OPTIONS}
          />

          <Segmented
            legend="Encoding"
            value={options.encoding}
            onChange={(value) => setOption('encoding', value)}
            options={ENCODING_OPTIONS}
          />

          <Field
            label="Prefix"
            htmlFor={`${baseId}-prefix`}
            hint={'Added to the front of every slug, for example "user-".'}
          >
            <input
              id={`${baseId}-prefix`}
              className="input font-mono text-[13px]"
              value={options.prefix}
              onChange={(e) => setOption('prefix', e.target.value)}
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setHeadings('')
                setPageUrl('')
                setOptions({ case: 'kebab', separator: '-', encoding: 'none', prefix: '' })
              }}
            >
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {unique.length === 0 ? (
            <EmptyState
              title="No headings yet"
              description="Type one or more headings on the left and the matching anchors appear here."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Headings" value={unique.length} />
                <StatBox label="Duplicates" value={slugs.filter((slug, index) => slugs.indexOf(slug) !== index).length} tone="yellow" />
                <StatBox label="Slug length" value={first.length} tone="blue" hint="characters" />
                <StatBox label="Case" value={options.case} tone="mint" />
              </StatRow>

              <div>
                <SubHead>First anchor</SubHead>
                <div className="mt-2">
                  <DetailRow label="Slug" value={first} mono />
                  <DetailRow label="Link" value={href} mono />
                </div>
              </div>

              {unique.length > 1 && (
                <div>
                  <SubHead>Every anchor</SubHead>
                  <ul className="mt-2 flex flex-col gap-1">
                    {unique.map((slug, index) => (
                      <li
                        key={`${slug}-${index}`}
                        className="flex min-w-0 flex-wrap items-baseline gap-2 border-b border-ink-100 py-1 last:border-b-0"
                      >
                        <span className="min-w-0 flex-1 break-words font-mono text-[13px]">
                          {buildAnchorHref(slug, pageUrl)}
                        </span>
                        {slug !== slugs[index] && (
                          <span className="chip chip-yellow">duplicate</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <ToolOutput
                value={unique.map((slug) => buildAnchorHref(slug, pageUrl)).join('\n')}
                emptyMessage="The anchor links appear here."
                downloadName="anchor-links.txt"
              />
            </>
          )}
        </div>
      }
    />
  )
}
