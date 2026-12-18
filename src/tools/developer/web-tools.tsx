import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  analyseHeaders,
  countHeaders,
  describeHeader,
  parseHttpMessage,
  toCurl,
} from './lib/http-headers'
import { formatBytes, formatDuration, parseHar } from './lib/har'
import { formatGraphql } from './lib/graphql'
import { describeJwks, keyMaterialSize } from './lib/jwk'
import { ResetButton, ToolError } from './ui'

/**
 * Web-protocol tools: HTTP header analysis, HAR viewing, GraphQL formatting
 * and JSON Web Key inspection.
 *
 * Every document is read in the page. Nothing is sent anywhere, and the
 * tools report only what the input actually contains.
 */

export default function DeveloperWebTool({ tool }: ToolComponentProps) {
  const [httpSource, setHttpSource] = useState('')
  const [harSource, setHarSource] = useState('')
  const [graphqlSource, setGraphqlSource] = useState('')
  const [jwkSource, setJwkSource] = useState('')

  /* ------------------------------------------------------ HTTP headers --- */

  const httpResult = useMemo(() => {
    if (httpSource.trim() === '') return null
    const parsed = parseHttpMessage(httpSource)
    return {
      parsed,
      findings: analyseHeaders(parsed),
      duplicates: countHeaders(parsed.headers).filter((row) => row.count > 1),
      curl: toCurl(parsed),
    }
  }, [httpSource])

  /* -------------------------------------------------------------- HAR --- */

  const harResult = useMemo(() => {
    if (harSource.trim() === '') return null
    return parseHar(harSource)
  }, [harSource])

  /* ---------------------------------------------------------- GraphQL --- */

  const graphqlResult = useMemo(() => {
    if (graphqlSource.trim() === '') return null
    return formatGraphql(graphqlSource)
  }, [graphqlSource])

  /* -------------------------------------------------------------- JWK --- */

  const jwkResult = useMemo(() => {
    if (jwkSource.trim() === '') return null
    return describeJwks(jwkSource)
  }, [jwkSource])

  switch (tool.id) {
    case 'http-header-analyzer': {
      return (
        <ToolShell
          inputTitle="Raw message"
          outputTitle="Headers"
          input={
            <>
              <ToolTextArea
                label="Raw HTTP request or response"
                id="http-header-analyzer-input"
                value={httpSource}
                onChange={setHttpSource}
                rows={12}
                placeholder={
                  'GET /api/users HTTP/1.1\nHost: api.example.com\nAccept: application/json\nCookie: session=abc'
                }
                hint="Paste the start line and the header block. The body is ignored."
              />
              <ResetButton onClick={() => setHttpSource('')} />
            </>
          }
          output={
            <>
              {!httpResult && (
                <EmptyState
                  title="Nothing to read yet"
                  description="Paste a raw request or response on the left."
                />
              )}
              {httpResult && (
                <>
                  <StatRow>
                    <StatBox label="Headers" value={httpResult.parsed.headers.length} tone="yellow" />
                    <StatBox
                      label="Problems"
                      value={httpResult.findings.filter((f) => f.severity !== 'info').length}
                      tone="coral"
                    />
                    <StatBox label="Status" value={httpResult.parsed.status ?? '—'} tone="blue" />
                    <StatBox
                      label="Malformed"
                      value={httpResult.parsed.malformed.length}
                    />
                  </StatRow>

                  {httpResult.parsed.startLine && (
                    <Panel title="Start line">
                      <p className="font-mono text-[13px] break-all">
                        {httpResult.parsed.startLine}
                      </p>
                      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                        {httpResult.parsed.method && (
                          <>
                            <dt className="text-ink-600">Method</dt>
                            <dd className="font-mono">{httpResult.parsed.method}</dd>
                          </>
                        )}
                        {httpResult.parsed.url && (
                          <>
                            <dt className="text-ink-600">URL</dt>
                            <dd className="font-mono break-all">{httpResult.parsed.url}</dd>
                          </>
                        )}
                        {httpResult.parsed.httpVersion && (
                          <>
                            <dt className="text-ink-600">Version</dt>
                            <dd className="font-mono">{httpResult.parsed.httpVersion}</dd>
                          </>
                        )}
                        {httpResult.parsed.statusText && (
                          <>
                            <dt className="text-ink-600">Reason</dt>
                            <dd className="font-mono">{httpResult.parsed.statusText}</dd>
                          </>
                        )}
                      </dl>
                    </Panel>
                  )}

                  <Panel title="Headers">
                    {httpResult.parsed.headers.length === 0 ? (
                      <p className="text-sm text-ink-600">No headers were found.</p>
                    ) : (
                      <ul className="flex flex-col gap-3">
                        {httpResult.parsed.headers.map((header, index) => (
                          <li key={`${header.key}-${index}`} className="min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[13px] font-bold break-all">
                                {header.name}
                              </span>
                              <CopyButton
                                value={`${header.name}: ${header.value}`}
                                label="Copy"
                                size="sm"
                                variant="ghost"
                              />
                            </div>
                            <p className="font-mono text-[13px] break-all text-ink-600">
                              {header.value}
                            </p>
                            {describeHeader(header.name) && (
                              <p className="mt-0.5 text-[12px] text-ink-400">
                                {describeHeader(header.name)}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>

                  {httpResult.findings.length > 0 && (
                    <Panel title="Findings">
                      <ul className="flex flex-col gap-3">
                        {httpResult.findings.map((finding, index) => (
                          <li key={`${finding.title}-${index}`} className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={
                                  finding.severity === 'error'
                                    ? 'border-2 border-ink bg-accent-coral px-2 py-0.5 text-[11px] font-bold uppercase'
                                    : finding.severity === 'warning'
                                      ? 'border-2 border-ink bg-accent-yellow px-2 py-0.5 text-[11px] font-bold uppercase'
                                      : 'border-2 border-ink bg-accent-blue px-2 py-0.5 text-[11px] font-bold uppercase'
                                }
                              >
                                {finding.severity}
                              </span>
                              <span className="text-sm font-bold">{finding.title}</span>
                            </div>
                            <p className="mt-0.5 text-sm text-ink-600">{finding.detail}</p>
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  )}

                  {httpResult.parsed.malformed.length > 0 && (
                    <Panel title="Lines that are not headers">
                      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                        {httpResult.parsed.malformed.map((line, index) => (
                          <li key={`${line}-${index}`} className="font-mono break-all">
                            {line}
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  )}

                  {httpResult.curl !== '' && (
                    <Panel title="As a curl command">
                      <pre className="output-area max-h-[220px] overflow-auto whitespace-pre-wrap break-words">
                        {httpResult.curl}
                      </pre>
                    </Panel>
                  )}

                  <ToolOutput
                    value={httpResult.curl}
                    downloadName="request.sh"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Paste a raw message on the left."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    case 'har-viewer': {
      return (
        <ToolShell
          inputTitle="HAR file"
          outputTitle="Traffic"
          input={
            <>
              <ToolTextArea
                label="HAR contents"
                id="har-viewer-input"
                value={harSource}
                onChange={setHarSource}
                rows={12}
                placeholder='{"log":{"version":"1.2","entries":[]}}'
                hint="Paste the JSON of an HTTP Archive file, for example one exported from the browser's network panel."
              />
              <ResetButton onClick={() => setHarSource('')} />
            </>
          }
          output={
            <>
              {harResult?.error && <ToolError message={harResult.error} />}
              {!harResult && (
                <EmptyState
                  title="Nothing to read yet"
                  description="Paste a HAR file on the left to see its requests."
                />
              )}
              {harResult && !harResult.error && (
                <>
                  <StatRow>
                    <StatBox label="Requests" value={harResult.summary.entries} tone="yellow" />
                    <StatBox
                      label="Total time"
                      value={formatDuration(harResult.summary.totalTime)}
                      tone="blue"
                    />
                    <StatBox
                      label="Transferred"
                      value={formatBytes(harResult.summary.totalTransferSize)}
                    />
                    <StatBox label="Hosts" value={harResult.summary.hosts.length} tone="mint" />
                  </StatRow>

                  <Panel title="Requests">
                    {harResult.entries.length === 0 ? (
                      <p className="text-sm text-ink-600">The archive holds no requests.</p>
                    ) : (
                      <ul className="flex flex-col gap-3">
                        {harResult.entries.map((entry) => (
                          <li key={entry.index} className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="border-2 border-ink bg-accent-yellow px-2 py-0.5 text-[11px] font-bold uppercase">
                                {entry.method}
                              </span>
                              <span className="border-2 border-ink px-2 py-0.5 text-[11px] font-bold uppercase">
                                {entry.status}
                              </span>
                              <span className="font-mono text-[13px] break-all">{entry.path}</span>
                            </div>
                            <p className="mt-0.5 font-mono text-[12px] break-all text-ink-600">
                              {entry.host}
                              {entry.query ? `?${entry.query}` : ''}
                            </p>
                            <p className="mt-0.5 text-[12px] text-ink-400">
                              {formatDuration(entry.time)} · {formatBytes(entry.transferSize)} ·{' '}
                              {entry.mimeType || 'no content type'}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>

                  {harResult.summary.hosts.length > 0 && (
                    <Panel title="Hosts">
                      <ul className="flex flex-col gap-2">
                        {harResult.summary.hosts.map((host) => (
                          <li key={host.name} className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[13px] break-all">{host.name}</span>
                            <span className="text-[12px] text-ink-600">
                              {host.count} requests · {formatDuration(host.time)} ·{' '}
                              {formatBytes(host.size)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  )}

                  {harResult.summary.slowest.length > 0 && (
                    <Panel title="Slowest requests">
                      <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
                        {harResult.summary.slowest.map((entry) => (
                          <li key={entry.index}>
                            <span className="font-mono break-all">{entry.path}</span> —{' '}
                            {formatDuration(entry.time)}
                          </li>
                        ))}
                      </ol>
                    </Panel>
                  )}

                  <ToolOutput
                    value={harResult.entries
                      .map(
                        (entry) =>
                          `${entry.method} ${entry.url} → ${entry.status} ${entry.statusText} (${formatDuration(entry.time)})`,
                      )
                      .join('\n')}
                    downloadName="har-requests.txt"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Paste a HAR file on the left."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    case 'graphql-formatter': {
      return (
        <ToolShell
          inputTitle="Document"
          outputTitle="Formatted"
          input={
            <>
              <ToolTextArea
                label="GraphQL document"
                id="graphql-formatter-input"
                value={graphqlSource}
                onChange={setGraphqlSource}
                rows={12}
                placeholder="query GetUser($id: ID!) { user(id: $id) { id name email } }"
                hint="Queries, mutations and schema definition language are all accepted."
              />
              <ResetButton onClick={() => setGraphqlSource('')} />
            </>
          }
          output={
            <>
              {graphqlResult?.error && <ToolError message={graphqlResult.error} />}
              {!graphqlResult && (
                <EmptyState
                  title="Nothing to format yet"
                  description="Paste a GraphQL document on the left."
                />
              )}
              {graphqlResult && !graphqlResult.error && (
                <>
                  <StatRow>
                    <StatBox label="Operations" value={graphqlResult.stats.operations} tone="yellow" />
                    <StatBox label="Fields" value={graphqlResult.stats.fields} tone="blue" />
                    <StatBox label="Fragments" value={graphqlResult.stats.fragments} tone="mint" />
                    <StatBox label="Variables" value={graphqlResult.stats.variables.length} />
                  </StatRow>

                  {graphqlResult.stats.operationNames.length > 0 && (
                    <Panel title="Operation names">
                      <p className="font-mono text-[13px] break-all">
                        {graphqlResult.stats.operationNames.join(', ')}
                      </p>
                    </Panel>
                  )}

                  {graphqlResult.stats.variables.length > 0 && (
                    <Panel title="Variables">
                      <p className="font-mono text-[13px] break-all">
                        {graphqlResult.stats.variables.join(', ')}
                      </p>
                    </Panel>
                  )}

                  <ToolOutput
                    value={graphqlResult.text}
                    downloadName="query.graphql"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="The formatted document appears here."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    case 'jwk-inspector': {
      const source = jwkSource.trim() === '' ? null : safeParse(jwkSource)
      const materialBytes = source ? keyMaterialSize(source) : 0

      return (
        <ToolShell
          inputTitle="Key material"
          outputTitle="Key details"
          input={
            <>
              <ToolTextArea
                label="JWK or JWKS"
                id="jwk-inspector-input"
                value={jwkSource}
                onChange={setJwkSource}
                rows={12}
                placeholder='{"keys":[{"kty":"RSA","kid":"main","n":"…","e":"AQAB"}]}'
                hint="A single key or a key set. Secret material is never printed."
              />
              <ResetButton onClick={() => setJwkSource('')} />
            </>
          }
          output={
            <>
              {jwkResult?.error && <ToolError message={jwkResult.error} />}
              {!jwkResult && (
                <EmptyState
                  title="Nothing to inspect yet"
                  description="Paste a JWK or a JWKS document on the left."
                />
              )}
              {jwkResult && !jwkResult.error && (
                <>
                  <StatRow>
                    <StatBox label="Keys" value={jwkResult.keys.length} tone="yellow" />
                    <StatBox
                      label="Secret material"
                      value={jwkResult.keys.some((key) => key.isSecret) ? 'present' : 'none'}
                      tone="coral"
                    />
                    <StatBox label="Material size" value={`${materialBytes} B`} tone="blue" />
                    <StatBox
                      label="Thumbprints"
                      value={jwkResult.keys.filter((key) => key.thumbprint !== null).length}
                      tone="mint"
                    />
                  </StatRow>

                  {jwkResult.keys.map((key, index) => (
                    <Panel key={`${key.kid ?? 'key'}-${index}`} title={key.kid ?? `Key ${index + 1}`}>
                      <dl className="grid grid-cols-2 gap-2 text-sm">
                        <dt className="text-ink-600">Key type</dt>
                        <dd className="font-mono">{key.kty}</dd>
                        {key.alg && (
                          <>
                            <dt className="text-ink-600">Algorithm</dt>
                            <dd className="font-mono">{key.alg}</dd>
                          </>
                        )}
                        {key.use && (
                          <>
                            <dt className="text-ink-600">Use</dt>
                            <dd className="font-mono">{key.use}</dd>
                          </>
                        )}
                        {key.crv && (
                          <>
                            <dt className="text-ink-600">Curve</dt>
                            <dd className="font-mono">{key.crv}</dd>
                          </>
                        )}
                        {key.keyOps.length > 0 && (
                          <>
                            <dt className="text-ink-600">Key operations</dt>
                            <dd className="font-mono break-all">{key.keyOps.join(', ')}</dd>
                          </>
                        )}
                        {key.thumbprint && (
                          <>
                            <dt className="text-ink-600">RFC 7638 thumbprint</dt>
                            <dd className="font-mono break-all">{key.thumbprint}</dd>
                          </>
                        )}
                      </dl>

                      {key.details.length > 0 && (
                        <ul className="mt-3 flex flex-col gap-2">
                          {key.details.map((detail) => (
                            <li key={detail.label} className="min-w-0">
                              <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                                {detail.label}
                              </span>
                              <p className="font-mono text-[13px] break-all">{detail.value}</p>
                            </li>
                          ))}
                        </ul>
                      )}

                      {key.notes.length > 0 && (
                        <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-sm text-ink-600">
                          {key.notes.map((note) => (
                            <li key={note}>{note}</li>
                          ))}
                        </ul>
                      )}
                    </Panel>
                  ))}

                  <ToolOutput
                    value={jwkResult.keys
                      .map(
                        (key) =>
                          [
                            `kid: ${key.kid ?? '(none)'}`,
                            `kty: ${key.kty}`,
                            key.alg ? `alg: ${key.alg}` : null,
                            key.crv ? `crv: ${key.crv}` : null,
                            `secret material: ${key.isSecret ? 'present' : 'none'}`,
                            key.thumbprint ? `thumbprint: ${key.thumbprint}` : null,
                          ]
                            .filter((line): line is string => line !== null)
                            .join('\n'),
                      )
                      .join('\n\n')}
                    downloadName="jwk-summary.txt"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Paste a key on the left."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    default:
      return (
        <ToolShell
          input={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
          output={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
        />
      )
  }
}

/** Parse the source as JSON, returning null when it is not an object. */
function safeParse(source: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(source)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed as Record<string, unknown>
  } catch {
    return null
  }
}
