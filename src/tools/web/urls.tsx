import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  analyzeUrl,
  buildQuery,
  formatJson,
  jsonToQuery,
  parseQuery,
  queryToJson,
  transformUrl,
} from './lib/urlkit'
import type { EncodeMode, EncodeScope, JsonOptions } from './lib/urlkit'
import {
  DetailRow,
  Field,
  ProblemList,
  ProblemRow,
  Segmented,
  SubHead,
  Toggle,
} from './shared'

/* -------------------------------------------------------------------------- */
/*  Entry point                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The Web category's URL tools.
 *
 * One file serves four catalogue entries; each one branches on `tool.id`.
 */
export default function WebUrlTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'url-encoder-decoder':
      return <UrlEncoderDecoderTool />
    case 'url-analyzer':
      return <UrlAnalyzerTool />
    case 'query-string-builder':
      return <QueryStringBuilderTool />
    case 'query-json-converter':
      return <QueryJsonConverterTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No web URL tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  1. URL Encoder / Decoder                                                   */
/* -------------------------------------------------------------------------- */

const SCOPE_OPTIONS: { value: EncodeScope; label: string }[] = [
  { value: 'full', label: 'Full URL' },
  { value: 'component', label: 'Component' },
  { value: 'query', label: 'Query string' },
]

const ENCODE_DIRECTIONS: { value: EncodeMode; label: string }[] = [
  { value: 'encode', label: 'Encode' },
  { value: 'decode', label: 'Decode' },
]

function UrlEncoderDecoderTool() {
  const inputId = useId()
  const [input, setInput] = useState('')
  const [mode, setMode] = useState<EncodeMode>('encode')
  const [scope, setScope] = useState<EncodeScope>('full')

  const result = useMemo(() => transformUrl(input, mode, scope), [input, mode, scope])

  const stats = useMemo(() => {
    const encoded = (input.match(/%[0-9A-Fa-f]{2}/g) ?? []).length
    return {
      inputLength: input.length,
      outputLength: result.output.length,
      encodedTriplets: encoded,
      grew: result.delta,
    }
  }, [input, result.delta, result.output.length])

  const scopeHint =
    scope === 'full'
      ? 'encodeURI keeps :, / ? # & = + $ and reserved characters intact.'
      : scope === 'component'
        ? 'encodeURIComponent escapes everything except A–Z a–z 0–9 - _ . ! ~ * \' ( ).'
        : 'Each key and value in the query string is escaped separately.'

  return (
    <ToolShell
      inputTitle="Text to convert"
      outputTitle="Result"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <Segmented
            legend="Direction"
            value={mode}
            onChange={setMode}
            options={ENCODE_DIRECTIONS}
          />
          <Segmented
            legend="Scope"
            value={scope}
            onChange={setScope}
            options={SCOPE_OPTIONS}
            hint={scopeHint}
          />
          <ToolTextArea
            id={inputId}
            label="Input"
            value={input}
            onChange={setInput}
            rows={8}
            placeholder={
              mode === 'encode'
                ? 'https://example.com/search?q=hello world&tags=a,b'
                : 'https%3A%2F%2Fexample.com%2Fsearch%3Fq%3Dhello%20world'
            }
            hint="Everything is processed locally in your browser."
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => {
                if (!result.error) {
                  setInput(result.output)
                  setMode(mode === 'encode' ? 'decode' : 'encode')
                }
              }}
              disabled={result.output === '' || result.error !== null}
            >
              Use result as input
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setInput('')} disabled={input === ''}>
              Clear
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {result.error && <ErrorState title="Cannot convert that text" message={result.error} />}
          <StatRow>
            <StatBox label="Input length" value={stats.inputLength} />
            <StatBox label="Output length" value={stats.outputLength} tone="blue" />
            <StatBox
              label="Percent triplets"
              value={stats.encodedTriplets}
              tone="yellow"
              hint="%XX sequences in the output"
            />
            <StatBox
              label="Size change"
              value={`${stats.grew >= 0 ? '+' : ''}${stats.grew}`}
              tone={stats.grew > 0 ? 'coral' : 'mint'}
            />
          </StatRow>
          <ToolOutput
            value={result.output}
            emptyMessage="The converted text appears here."
            downloadName="url-encoded.txt"
          />
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  2. URL Analyzer                                                            */
/* -------------------------------------------------------------------------- */

function UrlAnalyzerTool() {
  const inputId = useId()
  const [url, setUrl] = useState('https://www.example.com/docs/guide?tab=usage&page=2#section-3')

  const parts = useMemo(() => analyzeUrl(url), [url])

  const report = useMemo(() => {
    if (!parts.valid) return ''
    const lines: string[] = []
    lines.push(`Scheme:      ${parts.scheme}`)
    lines.push(`Host:        ${parts.hostname}`)
    lines.push(`Port:        ${parts.port === '' ? '(default)' : parts.port}`)
    lines.push(`Path:        ${parts.path}`)
    lines.push(`Query:       ${parts.query === '' ? '(none)' : parts.query}`)
    lines.push(`Fragment:    ${parts.fragment === '' ? '(none)' : parts.fragment}`)
    lines.push(`Origin:      ${parts.origin}`)
    lines.push(`Length:      ${parts.length} characters`)
    lines.push('')
    lines.push('Query parameters:')
    if (parts.params.length === 0) {
      lines.push('  (none)')
    } else {
      for (const param of parts.params) {
        lines.push(`  ${param.key} = ${param.value}`)
      }
    }
    lines.push('')
    lines.push('Path segments:')
    if (parts.pathSegments.length === 0) {
      lines.push('  (root)')
    } else {
      parts.pathSegments.forEach((segment, index) => {
        lines.push(`  ${index + 1}. ${segment}`)
      })
    }
    if (parts.hostIssues.length > 0) {
      lines.push('')
      lines.push('Notes:')
      for (const issue of parts.hostIssues) lines.push(`  - ${issue}`)
    }
    return lines.join('\n')
  }, [parts])

  const warnings = useMemo(() => {
    const list: { tone: 'warn' | 'error' | 'info'; text: string }[] = []
    if (!parts.valid) return list

    if (parts.scheme === 'http') {
      list.push({ tone: 'warn', text: 'The URL uses plain http:// — switch to https:// for secure delivery.' })
    }
    if (parts.username !== '') {
      list.push({ tone: 'warn', text: 'The URL contains a username.' })
    }
    if (parts.password !== '') {
      list.push({ tone: 'error', text: 'The URL contains a password — anyone with the link can read it.' })
    }
    if (parts.length > 2000) {
      list.push({ tone: 'warn', text: 'The URL is over 2,000 characters and may be truncated by some browsers and servers.' })
    }
    if (parts.pathSegments.some((segment) => segment.toLowerCase().endsWith('.pdf'))) {
      list.push({ tone: 'info', text: 'The path points at a PDF file.' })
    }
    if (parts.fragment !== '' && !parts.fragment.startsWith('!')) {
      list.push({ tone: 'info', text: 'The fragment is never sent to the server — it only works client-side.' })
    }
    for (const issue of parts.hostIssues) {
      list.push({ tone: 'warn', text: issue })
    }
    return list
  }, [parts])

  return (
    <ToolShell
      inputTitle="URL"
      outputTitle="Breakdown"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <ToolTextArea
            id={inputId}
            label="URL to analyse"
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
        <div className="flex flex-col gap-3">
          {parts.error && <ErrorState title="That URL cannot be read" message={parts.error} />}
          {parts.valid && (
            <>
              <StatRow>
                <StatBox label="Length" value={parts.length} hint="characters" />
                <StatBox
                  label="Path depth"
                  value={parts.pathSegments.length}
                  tone="blue"
                  hint="segments"
                />
                <StatBox
                  label="Query params"
                  value={parts.params.length}
                  tone="yellow"
                />
                <StatBox
                  label="Fragment"
                  value={parts.fragment === '' ? 'None' : 'Yes'}
                  tone="mint"
                />
              </StatRow>

              {parts.assumedScheme && (
                <ProblemList>
                  <ProblemRow tone="info">
                    No scheme was supplied, so <code className="font-mono">https://</code> was assumed.
                  </ProblemRow>
                </ProblemList>
              )}

              <div>
                <SubHead>Parts</SubHead>
                <div className="mt-2">
                  <DetailRow label="Scheme" value={parts.scheme} mono />
                  <DetailRow label="Hostname" value={parts.hostname} mono />
                  <DetailRow
                    label="Port"
                    value={parts.port === '' ? 'default' : parts.port}
                    mono
                  />
                  <DetailRow label="Path" value={parts.path} mono />
                  <DetailRow
                    label="Query"
                    value={parts.query === '' ? '—' : parts.query}
                    mono
                  />
                  <DetailRow
                    label="Fragment"
                    value={parts.fragment === '' ? '—' : parts.fragment}
                    mono
                  />
                  <DetailRow label="Origin" value={parts.origin} mono />
                </div>
              </div>

              {parts.params.length > 0 && (
                <div>
                  <SubHead>Query parameters</SubHead>
                  <ul className="mt-2 flex flex-col gap-1">
                    {parts.params.map((param, index) => (
                      <li
                        key={`${param.key}-${index}`}
                        className="flex min-w-0 flex-wrap items-baseline gap-2 border-b border-ink-100 py-1 last:border-b-0"
                      >
                        <span className="font-mono text-[13px] font-bold">{param.key}</span>
                        <span className="text-ink-400">=</span>
                        <span className="min-w-0 break-words font-mono text-[13px]">
                          {param.value === '' ? '(empty)' : param.value}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {warnings.length > 0 && (
                <div>
                  <SubHead>Notes</SubHead>
                  <div className="mt-2">
                    <ProblemList>
                      {warnings.map((warning, index) => (
                        <ProblemRow key={index} tone={warning.tone}>
                          {warning.text}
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
/*  3. Query String Builder                                                    */
/* -------------------------------------------------------------------------- */

interface QueryRow {
  id: number
  key: string
  value: string
}

let queryRowCounter = 0

function makeQueryRow(key = '', value = ''): QueryRow {
  queryRowCounter += 1
  return { id: queryRowCounter, key, value }
}

const QUERY_SEPARATORS: { value: '&' | ';'; label: string }[] = [
  { value: '&', label: '& (standard)' },
  { value: ';', label: '; (legacy)' },
]

function QueryStringBuilderTool() {
  const loadId = useId()
  const [rows, setRows] = useState<QueryRow[]>(() => [
    makeQueryRow('utm_source', 'newsletter'),
    makeQueryRow('utm_medium', 'email'),
    makeQueryRow('utm_campaign', 'spring_sale'),
  ])
  const [encode, setEncode] = useState(true)
  const [sort, setSort] = useState(false)
  const [separator, setSeparator] = useState<'&' | ';'>('&')
  const [paste, setPaste] = useState('')

  const pairs = useMemo(
    () => rows.map((row) => ({ key: row.key, value: row.value })),
    [rows],
  )

  const query = useMemo(() => {
    const built = buildQuery(pairs, { encode, sort })
    if (separator === '&') return built
    return built.split('&').join(';')
  }, [encode, pairs, separator, sort])

  const stats = useMemo(() => {
    const used = pairs.filter((pair) => pair.key !== '' || pair.value !== '')
    const longestKey = used.reduce((max, pair) => Math.max(max, pair.key.length), 0)
    const longestValue = used.reduce((max, pair) => Math.max(max, pair.value.length), 0)
    return {
      count: used.length,
      length: query.length,
      longestKey,
      longestValue,
    }
  }, [pairs, query.length])

  const updateRow = (id: number, patch: Partial<Omit<QueryRow, 'id'>>) => {
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    )
  }

  const loadFromText = () => {
    const parsed = parseQuery(paste)
    if (parsed.length === 0) return
    setRows(parsed.map((pair) => makeQueryRow(pair.key, pair.value)))
  }

  return (
    <ToolShell
      inputTitle="Parameters"
      outputTitle="Query string"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            {rows.map((row, index) => (
              <div key={row.id} className="flex min-w-0 flex-wrap items-end gap-2">
                <div className="min-w-[8rem] flex-1">
                  <label className="label" htmlFor={`${loadId}-key-${row.id}`}>
                    Key {index + 1}
                  </label>
                  <input
                    id={`${loadId}-key-${row.id}`}
                    className="input font-mono text-[13px]"
                    value={row.key}
                    placeholder="parameter"
                    onChange={(e) => updateRow(row.id, { key: e.target.value })}
                  />
                </div>
                <div className="min-w-[8rem] flex-1">
                  <label className="label" htmlFor={`${loadId}-value-${row.id}`}>
                    Value {index + 1}
                  </label>
                  <input
                    id={`${loadId}-value-${row.id}`}
                    className="input font-mono text-[13px]"
                    value={row.value}
                    placeholder="value"
                    onChange={(e) => updateRow(row.id, { value: e.target.value })}
                  />
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                  aria-label={`Remove parameter ${index + 1}`}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setRows((current) => [...current, makeQueryRow()])}>
              Add parameter
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setRows((current) => current.slice(0, 1))}
              disabled={rows.length <= 1}
            >
              Keep first only
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRows([makeQueryRow()])}>
              Reset
            </Button>
          </div>

          <Segmented
            legend="Separator"
            value={separator}
            onChange={setSeparator}
            options={QUERY_SEPARATORS}
          />

          <div className="flex flex-col gap-2">
            <Toggle
              id={`${loadId}-encode`}
              label="Percent-encode keys and values"
              checked={encode}
              onChange={setEncode}
              hint="Spaces become %20 and reserved characters are escaped."
            />
            <Toggle
              id={`${loadId}-sort`}
              label="Sort parameters alphabetically"
              checked={sort}
              onChange={setSort}
            />
          </div>

          <div className="border-t-2 border-ink-100 pt-3">
            <SubHead>Load from an existing query string</SubHead>
            <div className="mt-2 flex flex-col gap-2">
              <ToolInput
                id={loadId}
                label="Paste a query string"
                value={paste}
                onChange={setPaste}
                placeholder="a=1&b=2"
                hint="Existing parameters replace the rows above."
              />
              <Button size="sm" variant="secondary" onClick={loadFromText} disabled={paste.trim() === ''}>
                Load parameters
              </Button>
            </div>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          <StatRow>
            <StatBox label="Parameters" value={stats.count} />
            <StatBox label="Query length" value={stats.length} tone="blue" hint="characters" />
            <StatBox label="Longest key" value={stats.longestKey} tone="yellow" />
            <StatBox label="Longest value" value={stats.longestValue} tone="mint" />
          </StatRow>
          <ToolOutput
            value={query}
            emptyMessage="Add a parameter to build a query string."
            downloadName="query-string.txt"
          />
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  4. Query <-> JSON                                                          */
/* -------------------------------------------------------------------------- */

const JSON_DIRECTIONS: { value: 'to-json' | 'to-query'; label: string }[] = [
  { value: 'to-json', label: 'Query → JSON' },
  { value: 'to-query', label: 'JSON → Query' },
]

function QueryJsonConverterTool() {
  const inputId = useId()
  const [direction, setDirection] = useState<'to-json' | 'to-query'>('to-json')
  const [text, setText] = useState('user[name]=Ada&user[role]=admin&tags[]=math&tags[]=logic&active=true')
  const [depth, setDepth] = useState(3)
  const [coerce, setCoerce] = useState(true)
  const [brackets, setBrackets] = useState(true)

  const options: JsonOptions = useMemo(
    () => ({ depth, coerceTypes: coerce, bracketArrays: brackets }),
    [brackets, coerce, depth],
  )

  const conversion = useMemo(() => {
    if (text.trim() === '') {
      return { output: '', error: null, keys: 0 }
    }
    if (direction === 'to-json') {
      try {
        const object = queryToJson(text, options)
        return { output: formatJson(object), error: null, keys: countKeys(object) }
      } catch (error) {
        return {
          output: '',
          error: error instanceof Error ? error.message : 'The query string could not be converted.',
          keys: 0,
        }
      }
    }
    try {
      const parsed: unknown = JSON.parse(text)
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          output: '',
          error: 'Enter a JSON object such as {"name":"Ada","role":"admin"}.',
          keys: 0,
        }
      }
      return { output: jsonToQuery(parsed, options), error: null, keys: countKeys(parsed) }
    } catch (error) {
      return {
        output: '',
        error:
          error instanceof Error
            ? `The JSON is invalid — ${error.message}`
            : 'The JSON could not be read.',
        keys: 0,
      }
    }
  }, [coerce, depth, direction, brackets, text])

  const sample =
    direction === 'to-json'
      ? 'Query → JSON understands dots (a.b=1), brackets (a[b]=1) and arrays (a[]=1).'
      : 'JSON → Query flattens nested objects into dotted keys, and arrays into repeated or bracketed keys.'

  return (
    <ToolShell
      inputTitle="Input"
      outputTitle="Converted"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <Segmented
            legend="Direction"
            value={direction}
            onChange={setDirection}
            options={JSON_DIRECTIONS}
            hint={sample}
          />
          <ToolTextArea
            id={inputId}
            label={direction === 'to-json' ? 'Query string' : 'JSON object'}
            value={text}
            onChange={setText}
            rows={8}
            placeholder={direction === 'to-json' ? 'a=1&b=2' : '{"a":1,"b":{"c":2}}'}
          />
          <div className="flex flex-col gap-2">
            <Field label="Maximum nesting depth" htmlFor={`${inputId}-depth`} hint="Deeper keys are folded into a single dotted key.">
              <input
                id={`${inputId}-depth`}
                type="range"
                min={1}
                max={8}
                value={depth}
                onChange={(e) => setDepth(Number(e.target.value))}
                className="w-full"
              />
              <span className="font-display text-xs font-bold">{depth} levels</span>
            </Field>
            <Toggle
              id={`${inputId}-coerce`}
              label="Coerce types"
              checked={coerce}
              onChange={setCoerce}
              hint='"12" becomes 12, "true" becomes true, "null" becomes null.'
            />
            {direction === 'to-query' && (
              <Toggle
                id={`${inputId}-brackets`}
                label="Use key[] array syntax"
                checked={brackets}
                onChange={setBrackets}
                hint="Turn it off to repeat the plain key instead."
              />
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => setText('')} disabled={text === ''}>
              Clear
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {conversion.error && <ErrorState title="Cannot convert" message={conversion.error} />}
          {!conversion.error && (
            <StatRow>
              <StatBox label="Keys produced" value={conversion.keys} tone="blue" />
              <StatBox label="Depth limit" value={depth} tone="yellow" />
              <StatBox
                label="Type coercion"
                value={coerce ? 'On' : 'Off'}
                tone={coerce ? 'mint' : 'neutral'}
              />
            </StatRow>
          )}
          <ToolOutput
            value={conversion.output}
            emptyMessage="The converted value appears here."
            downloadName={direction === 'to-json' ? 'converted.json' : 'converted-query.txt'}
            mime={direction === 'to-json' ? 'application/json' : 'text/plain;charset=utf-8'}
          />
        </div>
      }
    />
  )
}

/** Count every key in a nested JSON value. */
function countKeys(value: unknown): number {
  if (value === null || typeof value !== 'object') return 0
  if (Array.isArray(value)) {
    return value.reduce<number>((total, item) => total + countKeys(item), 0)
  }
  return Object.entries(value as Record<string, unknown>).reduce(
    (total, [, child]) => total + 1 + countKeys(child),
    0,
  )
}

