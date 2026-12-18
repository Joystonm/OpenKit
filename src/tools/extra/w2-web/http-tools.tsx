import { useEffect, useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { formatHeaderBlock, parseHeaderBlock } from './lib/headers'
import type { HeaderEntry } from './lib/headers'
import { HTTP_HEADERS } from './data/http-headers'
import { analyzeCors, SAFE_METHODS } from './lib/cors'
import { DetailRow, Field, ProblemList, ProblemRow, Segmented, SubHead, Toggle } from './shared'

/* -------------------------------------------------------------------------- */
/*  Entry point                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The Web Development HTTP tools.
 *
 * One file serves two catalogue entries; each one branches on `tool.id`.
 */
export default function WebHttpTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'web-http-header-parser':
      return <HttpHeaderParserTool />
    case 'web-cors-explainer':
      return <CorsExplainerTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No HTTP tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  1. HTTP Header Parser                                                     */
/* -------------------------------------------------------------------------- */

const SAMPLE_BLOCK = `GET /api/users?page=2 HTTP/1.1
Host: api.example.com
Accept: application/json
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9
Content-Type: application/json; charset=utf-8
X-Request-Id: 7f3a9c12
`

function HttpHeaderParserTool() {
  const baseId = useId()
  const [raw, setRaw] = useState(SAMPLE_BLOCK)
  const [eol, setEol] = useState<'crlf' | 'lf'>('crlf')
  const [includeStartLine, setIncludeStartLine] = useState(true)
  const [search, setSearch] = useState('')

  const parsed = useMemo(() => parseHeaderBlock(raw), [raw])

  const [entries, setEntries] = useState<HeaderEntry[]>(parsed.entries)
  const [lastRaw, setLastRaw] = useState(raw)

  useEffect(() => {
    if (raw === lastRaw) return
    setLastRaw(raw)
    setEntries(parseHeaderBlock(raw).entries)
  }, [lastRaw, raw])

  const formatted = useMemo(() => {
    const body = formatHeaderBlock(entries, eol === 'crlf' ? '\r\n' : '\n')
    if (includeStartLine && parsed.startLine) {
      return `${parsed.startLine}${eol === 'crlf' ? '\r\n' : '\n'}${body}`
    }
    return body
  }, [eol, entries, includeStartLine, parsed.startLine])

  const reference = useMemo(() => {
    const wanted = search.trim().toLowerCase()
    if (wanted === '') return HTTP_HEADERS
    return HTTP_HEADERS.filter(
      (header) =>
        header.name.toLowerCase().includes(wanted) ||
        header.summary.toLowerCase().includes(wanted) ||
        header.category.toLowerCase().includes(wanted),
    )
  }, [search])

  const knownNames = useMemo(
    () => new Set(HTTP_HEADERS.map((header) => header.name.toLowerCase())),
    [],
  )

  const update = (index: number, patch: Partial<HeaderEntry>) =>
    setEntries((current) =>
      current.map((entry, position) => (position === index ? { ...entry, ...patch } : entry)),
    )

  return (
    <ToolShell
      inputTitle="Raw header block"
      outputTitle="Parsed headers"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <ToolTextArea
            id={baseId}
            label="Headers to format"
            value={raw}
            onChange={setRaw}
            rows={12}
            placeholder="GET / HTTP/1.1\nHost: example.com"
            hint="Paste a request or a response. A request or status line is recognised automatically."
          />

          <Segmented
            legend="Line ending"
            value={eol}
            onChange={setEol}
            options={[
              { value: 'crlf', label: 'CRLF (Windows)' },
              { value: 'lf', label: 'LF (Unix)' },
            ]}
          />

          <Toggle
            id={`${baseId}-startline`}
            label="Keep the request or status line"
            checked={includeStartLine}
            onChange={setIncludeStartLine}
          />

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setRaw(SAMPLE_BLOCK)}>
              Load example
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRaw('')} disabled={raw === ''}>
              Clear
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {parsed.errors.length > 0 && (
            <ErrorState
              title="Some lines could not be read"
              message={parsed.errors.join(' ')}
            />
          )}

          <StatRow>
            <StatBox label="Headers" value={entries.length} />
            <StatBox
              label="Unknown"
              value={entries.filter((entry) => !knownNames.has(entry.name.toLowerCase())).length}
              tone="yellow"
              hint="not in the reference"
            />
            <StatBox label="Output length" value={formatted.length} tone="blue" hint="characters" />
            <StatBox
              label="Start line"
              value={parsed.startLine ? 'Yes' : 'None'}
              tone="mint"
            />
          </StatRow>

          {entries.length > 0 && (
            <div>
              <SubHead>Headers</SubHead>
              <div className="mt-2 flex flex-col gap-2">
                {entries.map((entry, index) => (
                  <div key={`${entry.name}-${index}`} className="flex min-w-0 flex-wrap items-end gap-2">
                    <div className="min-w-[8rem] flex-1">
                      <label className="label" htmlFor={`${baseId}-name-${index}`}>
                        Header {index + 1} name
                      </label>
                      <input
                        id={`${baseId}-name-${index}`}
                        className="input font-mono text-[13px]"
                        value={entry.name}
                        onChange={(e) => update(index, { name: e.target.value })}
                      />
                    </div>
                    <div className="min-w-[8rem] flex-1">
                      <label className="label" htmlFor={`${baseId}-value-${index}`}>
                        Header {index + 1} value
                      </label>
                      <input
                        id={`${baseId}-value-${index}`}
                        className="input font-mono text-[13px]"
                        value={entry.value}
                        onChange={(e) => update(index, { value: e.target.value })}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="danger"
                      aria-label={`Remove header ${index + 1}`}
                      onClick={() =>
                        setEntries((current) => current.filter((_, position) => position !== index))
                      }
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
              <div className="mt-2">
                <Button
                  size="sm"
                  onClick={() => setEntries((current) => [...current, { name: '', value: '' }])}
                >
                  Add header
                </Button>
              </div>
            </div>
          )}

          <ToolOutput
            value={formatted}
            emptyMessage="Paste a header block to format it."
            downloadName="headers.txt"
          />

          <div className="border-t-2 border-ink-100 pt-3">
            <SubHead>Standard headers</SubHead>
            <div className="mt-2 flex flex-col gap-2">
              <Field
                label="Search the reference"
                htmlFor={`${baseId}-search`}
                hint={`${reference.length} of ${HTTP_HEADERS.length} headers shown`}
              >
                <input
                  id={`${baseId}-search`}
                  className="input"
                  value={search}
                  placeholder="content-type, cors, cache…"
                  onChange={(e) => setSearch(e.target.value)}
                />
              </Field>
            </div>
            <ul className="mt-2 flex flex-col gap-2">
              {reference.slice(0, 40).map((header) => (
                <li key={header.name} className="border-b border-ink-100 pb-2 last:border-b-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-[13px] font-bold">{header.name}</span>
                    <span className="chip chip-blue">{header.scope}</span>
                    <span className="chip chip-ink">{header.category}</span>
                  </div>
                  <p className="mt-1 text-sm text-ink-600">{header.summary}</p>
                  <p className="mt-1 break-words font-mono text-[12px] text-ink-400">
                    {header.example}
                  </p>
                </li>
              ))}
            </ul>
            {reference.length > 40 && (
              <p className="hint mt-2">Showing the first 40 — narrow the search to see more.</p>
            )}
          </div>
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  2. CORS Explainer                                                         */
/* -------------------------------------------------------------------------- */

const METHOD_OPTIONS = [
  { value: 'GET', label: 'GET' },
  { value: 'POST', label: 'POST' },
  { value: 'PUT', label: 'PUT' },
  { value: 'PATCH', label: 'PATCH' },
  { value: 'DELETE', label: 'DELETE' },
  { value: 'HEAD', label: 'HEAD' },
  { value: 'OPTIONS', label: 'OPTIONS' },
]

function CorsExplainerTool() {
  const baseId = useId()
  const [origin, setOrigin] = useState('https://app.example.com')
  const [method, setMethod] = useState('PUT')
  const [headers, setHeaders] = useState('authorization, content-type')
  const [credentials, setCredentials] = useState(false)
  const [requestUrl, setRequestUrl] = useState('https://api.example.com/v1/orders')

  const analysis = useMemo(
    () =>
      analyzeCors({
        origin,
        method,
        headers,
        credentials,
        requestUrl,
      }),
    [credentials, headers, method, origin, requestUrl],
  )

  const summary = useMemo(
    () =>
      [
        `Requesting origin: ${analysis.origin}`,
        `Request URL: ${requestUrl.trim()}`,
        `Method: ${analysis.method}`,
        `Preflight: ${analysis.preflightRequired ? 'required' : 'not needed'}`,
        ...analysis.preflightReasons.map((reason) => `  - ${reason}`),
        '',
        'Preflight request:',
        analysis.preflightRequest,
        '',
        'Preflight response the server must send:',
        analysis.preflightResponse,
        '',
        'Headers on the real response:',
        analysis.actualResponse,
        '',
        'Notes:',
        ...analysis.problems.map((problem) => `  [${problem.level}] ${problem.message}`),
        '',
        'What is going on:',
        ...analysis.explanation.map((line) => `  - ${line}`),
      ].join('\n'),
    [analysis, requestUrl],
  )

  return (
    <ToolShell
      inputTitle="Request"
      outputTitle="What happens"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <Field
            label="Requesting origin"
            htmlFor={`${baseId}-origin`}
            hint="The origin of the page making the request — scheme, host and port."
          >
            <input
              id={`${baseId}-origin`}
              className="input font-mono text-[13px]"
              value={origin}
              placeholder="https://app.example.com"
              onChange={(e) => setOrigin(e.target.value)}
            />
          </Field>

          <Field label="Request URL" htmlFor={`${baseId}-url`} hint="The address being requested.">
            <input
              id={`${baseId}-url`}
              className="input font-mono text-[13px]"
              value={requestUrl}
              placeholder="https://api.example.com/v1/orders"
              onChange={(e) => setRequestUrl(e.target.value)}
            />
          </Field>

          <Segmented
            legend="Method"
            value={method}
            onChange={setMethod}
            options={METHOD_OPTIONS}
            hint={`Safe methods — sent without a preflight — are ${SAFE_METHODS.join(', ')}.`}
          />

          <Field
            label="Request headers"
            htmlFor={`${baseId}-headers`}
            hint="Comma separated. Only the headers that are not CORS-safelisted trigger a preflight."
          >
            <input
              id={`${baseId}-headers`}
              className="input font-mono text-[13px]"
              value={headers}
              placeholder="authorization, x-custom-header"
              onChange={(e) => setHeaders(e.target.value)}
            />
          </Field>

          <Toggle
            id={`${baseId}-credentials`}
            label="Send credentials (cookies, TLS certificates)"
            checked={credentials}
            onChange={setCredentials}
            hint="With credentials the wildcard origin cannot be used."
          />

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setOrigin('https://app.example.com')
                setMethod('PUT')
                setHeaders('authorization, content-type')
                setCredentials(false)
                setRequestUrl('https://api.example.com/v1/orders')
              }}
            >
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox
              label="Preflight"
              value={analysis.preflightRequired ? 'Required' : 'Not needed'}
              tone={analysis.preflightRequired ? 'coral' : 'mint'}
            />
            <StatBox label="Method" value={analysis.method} tone="blue" />
            <StatBox
              label="Extra headers"
              value={analysis.nonSafelistedHeaders.length}
              tone="yellow"
            />
            <StatBox
              label="Allow-Origin"
              value={analysis.allowOrigin}
              tone={analysis.allowOrigin === '*' ? 'neutral' : 'mint'}
            />
          </StatRow>

          {analysis.preflightReasons.length > 0 && (
            <div>
              <SubHead>Why a preflight is sent</SubHead>
              <div className="mt-2">
                <ProblemList>
                  {analysis.preflightReasons.map((reason, index) => (
                    <ProblemRow key={index} tone="info">
                      {reason}
                    </ProblemRow>
                  ))}
                </ProblemList>
              </div>
            </div>
          )}

          <div>
            <SubHead>Preflight request</SubHead>
            <pre className="output-area mt-2 overflow-auto whitespace-pre-wrap break-words">
              {analysis.preflightRequest}
            </pre>
          </div>

          <div>
            <SubHead>Preflight response</SubHead>
            <pre className="output-area mt-2 overflow-auto whitespace-pre-wrap break-words">
              {analysis.preflightResponse}
            </pre>
          </div>

          <div>
            <SubHead>Response headers</SubHead>
            <pre className="output-area mt-2 overflow-auto whitespace-pre-wrap break-words">
              {analysis.actualResponse}
            </pre>
          </div>

          <div>
            <SubHead>Notes</SubHead>
            <div className="mt-2">
              <ProblemList>
                {analysis.problems.map((problem, index) => (
                  <ProblemRow
                    key={index}
                    tone={problem.level === 'error' ? 'error' : problem.level === 'warning' ? 'warn' : 'info'}
                  >
                    {problem.message}
                  </ProblemRow>
                ))}
              </ProblemList>
            </div>
          </div>

          <div>
            <SubHead>What is going on</SubHead>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-ink-600">
              {analysis.explanation.map((line, index) => (
                <li key={index}>{line}</li>
              ))}
            </ul>
          </div>

          <div>
            <SubHead>Header breakdown</SubHead>
            <div className="mt-2">
              <DetailRow
                label="Safelisted headers"
                value={analysis.safelistedHeaders.length === 0 ? 'None' : analysis.safelistedHeaders.join(', ')}
                mono
              />
              <DetailRow
                label="Preflighted headers"
                value={
                  analysis.nonSafelistedHeaders.length === 0
                    ? 'None'
                    : analysis.nonSafelistedHeaders.join(', ')
                }
                mono
              />
              <DetailRow
                label="Dropped by the browser"
                value={analysis.forbiddenHeaders.length === 0 ? 'None' : analysis.forbiddenHeaders.join(', ')}
                mono
              />
            </div>
          </div>

          <ToolOutput
            value={summary}
            emptyMessage="The full analysis appears here."
            downloadName="cors-analysis.txt"
          />
        </div>
      }
    />
  )
}
