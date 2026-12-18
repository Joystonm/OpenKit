import { useMemo, useState } from 'react'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { ToolInput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadText } from '@/utils/download'
import {
  buildOpenApi,
  parseEndpointLines,
  renderOpenApiHtml,
  summarizeOpenApi,
  type OpenApiSummary,
} from './lib/openapi'
import { parseYaml, stringifyYaml } from './lib/yaml'
import { ChipRow, Notice, ResetButton } from './ui'

/**
 * Check an OpenAPI description and turn it into a readable reference page.
 *
 * The description is parsed in the browser. Nothing is sent to a service and
 * the generated page is a single self-contained HTML file.
 */

type Mode = 'check' | 'build'

const SAMPLE = `openapi: 3.1.0
info:
  title: Shop API
  version: 1.0.0
  description: Everything about the shop.
servers:
  - url: https://api.example.com
tags:
  - name: orders
paths:
  /orders:
    get:
      operationId: listOrders
      summary: List the orders
      tags:
        - orders
      parameters:
        - name: limit
          in: query
          schema:
            type: integer
      responses:
        '200':
          description: A list of orders.
  /orders/{id}:
    get:
      operationId: getOrder
      summary: Fetch one order
      tags:
        - orders
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
      responses:
        '200':
          description: One order.
        '404':
          description: No such order.
components:
  schemas:
    Order:
      type: object
      properties:
        id:
          type: string
          description: The order id.
        total:
          type: number
`

const ENDPOINT_SAMPLE = `GET  /orders        | List the orders   | orders
GET  /orders/{id}   | Fetch one order   | orders
POST /orders        | Create an order   | orders
GET  /products      | List the products | products`

/** Read a document that may be JSON or YAML. */
function readDocument(text: string): { value: unknown; error: string | null } {
  const trimmed = text.trim()
  if (trimmed === '') return { value: null, error: null }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return { value: JSON.parse(trimmed), error: null }
    } catch (error) {
      return {
        value: null,
        error: error instanceof Error ? error.message : 'The JSON could not be parsed.',
      }
    }
  }
  try {
    return { value: parseYaml(trimmed), error: null }
  } catch (error) {
    return {
      value: null,
      error: error instanceof Error ? error.message : 'The YAML could not be parsed.',
    }
  }
}

export default function OpenApiGeneratorTool(_props: ToolComponentProps) {
  const [mode, setMode] = useState<Mode>('check')
  const [documentText, setDocumentText] = useState(SAMPLE)
  const [title, setTitle] = useState('New API')
  const [apiVersion, setApiVersion] = useState('1.0.0')
  const [description, setDescription] = useState('')
  const [serverUrl, setServerUrl] = useState('https://api.example.com')
  const [endpointText, setEndpointText] = useState(ENDPOINT_SAMPLE)

  const parsed = useMemo(
    () => (mode === 'check' ? readDocument(documentText) : { value: null, error: null }),
    [mode, documentText],
  )

  const summary: OpenApiSummary | null = useMemo(() => {
    if (mode === 'build') {
      const document = buildOpenApi({
        title,
        version: apiVersion,
        description,
        serverUrl,
        endpoints: parseEndpointLines(endpointText),
      })
      return summarizeOpenApi(document)
    }
    if (parsed.error || parsed.value === null) return null
    return summarizeOpenApi(parsed.value)
  }, [mode, parsed, title, apiVersion, description, serverUrl, endpointText])

  const document = useMemo(() => {
    if (mode === 'build') {
      return buildOpenApi({
        title,
        version: apiVersion,
        description,
        serverUrl,
        endpoints: parseEndpointLines(endpointText),
      })
    }
    return parsed.value
  }, [mode, parsed, title, apiVersion, description, serverUrl, endpointText])

  const json = useMemo(
    () => (document ? JSON.stringify(document, null, 2) : ''),
    [document],
  )
  const yaml = useMemo(
    () => (document ? stringifyYaml(document) : ''),
    [document],
  )
  const html = useMemo(
    () => (summary ? renderOpenApiHtml(summary) : ''),
    [summary],
  )

  const errors = summary?.issues.filter((issue) => issue.severity === 'error') ?? []
  const warnings = summary?.issues.filter((issue) => issue.severity === 'warning') ?? []

  return (
    <ToolShell
      inputTitle={mode === 'check' ? 'OpenAPI description' : 'Your API'}
      outputTitle="Result"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-wrap items-center gap-3 p-4">
          <ChipRow
            value={mode}
            onChange={(value) => setMode(value as Mode)}
            options={[
              { value: 'check', label: 'Check & document' },
              { value: 'build', label: 'Build from endpoints' },
            ]}
          />
          <p className="hint">
            {mode === 'check'
              ? 'Paste an OpenAPI 3.x document in JSON or YAML.'
              : 'One endpoint per line: METHOD /path | summary | tag.'}
          </p>
        </div>
      }
      input={
        mode === 'check' ? (
          <>
            <ToolTextArea
              label="Document"
              id="openapi-source"
              value={documentText}
              onChange={setDocumentText}
              rows={18}
            />
            <div className="flex flex-wrap gap-2">
              <ResetButton
                onClick={() => {
                  setDocumentText(SAMPLE)
                  setMode('check')
                }}
              />
            </div>
            {parsed.error && (
              <Notice tone="coral">
                The document could not be read: {parsed.error}
              </Notice>
            )}
          </>
        ) : (
          <>
            <ToolInput
              label="API title"
              id="openapi-title"
              value={title}
              onChange={setTitle}
            />
            <ToolInput
              label="API version"
              id="openapi-version"
              value={apiVersion}
              onChange={setApiVersion}
            />
            <ToolInput
              label="Server URL"
              id="openapi-server"
              value={serverUrl}
              onChange={setServerUrl}
            />
            <ToolTextArea
              label="Description"
              id="openapi-description"
              value={description}
              onChange={setDescription}
              rows={3}
            />
            <ToolTextArea
              label="Endpoints"
              id="openapi-endpoints"
              value={endpointText}
              onChange={setEndpointText}
              rows={10}
              hint="METHOD /path | summary | tag"
            />
            <div className="flex flex-wrap gap-2">
              <ResetButton
                onClick={() => {
                  setTitle('New API')
                  setApiVersion('1.0.0')
                  setDescription('')
                  setServerUrl('https://api.example.com')
                  setEndpointText(ENDPOINT_SAMPLE)
                }}
              />
            </div>
          </>
        )
      }
      output={
        <>
          {summary ? (
            <>
              <StatRow>
                <StatBox label="Version" value={summary.version || '—'} tone="blue" />
                <StatBox label="Operations" value={summary.operationCount} tone="yellow" />
                <StatBox label="Errors" value={errors.length} tone="coral" />
                <StatBox label="Warnings" value={warnings.length} tone="mint" />
              </StatRow>

              {summary.issues.length > 0 && (
                <div className="flex flex-col gap-2">
                  {summary.issues.map((issue, index) => (
                    <div
                      key={`${issue.path}-${index}`}
                      className={`border-2 border-ink p-3 ${
                        issue.severity === 'error' ? 'bg-accent-coral/25' : 'bg-accent-yellow/40'
                      }`}
                    >
                      <p className="font-display text-[11px] font-bold uppercase tracking-widest">
                        {issue.severity}
                      </p>
                      <p className="text-[13px] leading-relaxed">{issue.message}</p>
                      {issue.path && (
                        <p className="mt-1 font-mono text-[11px] text-ink-600">{issue.path}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {summary.issues.length === 0 && (
                <div className="border-2 border-ink bg-accent-mint/30 p-3 text-[13px] leading-relaxed">
                  Nothing to report — the document looks consistent with the parts of the
                  specification this checker reads.
                </div>
              )}

              {summary.operationCount > 0 && (
                <div className="flex flex-col gap-1">
                  {summary.operations.map((operation) => (
                    <div
                      key={`${operation.method}-${operation.path}`}
                      className="flex flex-wrap items-center gap-2 border-2 border-ink bg-card px-2 py-1"
                    >
                      <span className="border-2 border-ink bg-accent-blue px-1.5 font-display text-[10px] font-bold uppercase tracking-widest">
                        {operation.method}
                      </span>
                      <code className="font-mono text-[12px]">{operation.path}</code>
                      <span className="text-[12px] text-ink-600">{operation.summary}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  onClick={() => downloadText(html, 'api-reference.html', 'text/html;charset=utf-8')}
                  disabled={!html}
                >
                  Download HTML reference
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => downloadText(json, 'openapi.json', 'application/json')}
                  disabled={!json}
                >
                  Download JSON
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => downloadText(yaml, 'openapi.yaml', 'application/yaml')}
                  disabled={!yaml}
                >
                  Download YAML
                </Button>
              </div>

              <Notice tone="blue">
                The checker reads the document in this tab and never sends it anywhere. It
                covers the parts of the specification that break most often — it is not a
                complete conformance test, so a clean report does not prove the document is
                perfect.
              </Notice>
            </>
          ) : (
            <EmptyState
              title="No document yet"
              description="Paste an OpenAPI description, or switch to building one from a list of endpoints."
            />
          )}
        </>
      }
    />
  )
}
