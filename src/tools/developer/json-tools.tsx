import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput, ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { inferJsonSchema, inferTypeScript, repairJson } from './lib/json'
import { parseYaml, stringifyYaml } from './lib/yaml'
import { JSONPATH_EXAMPLES, queryJsonPath } from './lib/jsonpath'
import { ResetButton, ToolError, ToolSelect } from './ui'

/**
 * The JSON family of tools: formatting, validating, minifying, repairing,
 * converting to YAML/CSV/TypeScript and querying with JSONPath.
 *
 * The component branches on `tool.id` so that one lazy chunk can serve
 * every JSON entry in the catalogue.
 */

const INDENT_OPTIONS = [
  { value: '2', label: '2 spaces' },
  { value: '4', label: '4 spaces' },
  { value: 'tab', label: 'Tab' },
]

interface ParseOutcome {
  ok: boolean
  value?: unknown
  error?: string
}

function parseJson(source: string): ParseOutcome {
  if (source.trim() === '') return { ok: true, value: undefined }
  try {
    return { ok: true, value: JSON.parse(source) as unknown }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'The text is not valid JSON.',
    }
  }
}

function indentFor(value: string): string | number {
  if (value === 'tab') return '\t'
  return Number(value)
}

/** Count the deepest level of nesting in a parsed JSON value. */
function measureDepth(value: unknown, depth = 1): number {
  if (Array.isArray(value)) {
    return value.reduce<number>(
      (max, item) => Math.max(max, measureDepth(item, depth + 1)),
      depth,
    )
  }
  if (value !== null && typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).reduce<number>(
      (max, item) => Math.max(max, measureDepth(item, depth + 1)),
      depth,
    )
  }
  return depth
}

function countValues(value: unknown): { keys: number; values: number } {
  if (Array.isArray(value)) {
    return value.reduce<{ keys: number; values: number }>(
      (acc, item) => {
        const inner = countValues(item)
        return { keys: acc.keys + inner.keys, values: acc.values + inner.values + 1 }
      },
      { keys: 0, values: 0 },
    )
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).reduce<{
      keys: number
      values: number
    }>(
      (acc, [, child]) => {
        const inner = countValues(child)
        return { keys: acc.keys + inner.keys + 1, values: acc.values + inner.values }
      },
      { keys: 0, values: 0 },
    )
  }
  return { keys: 0, values: 1 }
}

export default function DeveloperJsonTool({ tool }: ToolComponentProps) {
  const [source, setSource] = useState('')
  const [indent, setIndent] = useState('2')
  const [rootName, setRootName] = useState('Root')
  const [expression, setExpression] = useState('$.')

  const parsed = useMemo(() => parseJson(source), [source])

  const repair = useMemo(() => repairJson(source), [source])

  const yamlOutcome = useMemo(() => {
    if (source.trim() === '') return { output: '', error: undefined as string | undefined }
    if (!parsed.ok) return { output: '', error: parsed.error }
    try {
      return { output: stringifyYaml(parsed.value), error: undefined as string | undefined }
    } catch (caught) {
      return {
        output: '',
        error: caught instanceof Error ? caught.message : 'The value could not be written as YAML.',
      }
    }
  }, [parsed, source])

  const jsonOutcome = useMemo(() => {
    if (source.trim() === '') return { output: '', error: undefined as string | undefined }
    try {
      return {
        output: JSON.stringify(parseYaml(source), null, 2),
        error: undefined as string | undefined,
      }
    } catch (caught) {
      return {
        output: '',
        error: caught instanceof Error ? caught.message : 'The YAML could not be parsed.',
      }
    }
  }, [source])

  const yamlFormatted = useMemo(() => {
    if (source.trim() === '') return { output: '', error: undefined as string | undefined }
    try {
      const step = indent === 'tab' ? 2 : Number(indent)
      return {
        output: stringifyYaml(parseYaml(source), 0, Number.isFinite(step) && step > 0 ? step : 2),
        error: undefined as string | undefined,
      }
    } catch (caught) {
      return {
        output: '',
        error: caught instanceof Error ? caught.message : 'The YAML could not be parsed.',
      }
    }
  }, [source, indent])

  const pathOutcome = useMemo(() => {
    if (!parsed.ok) return { list: [], error: parsed.error }
    if (parsed.value === undefined) return { list: [], error: undefined }
    try {
      return {
        list: queryJsonPath(parsed.value, expression),
        error: undefined as string | undefined,
      }
    } catch (caught) {
      return {
        list: [],
        error: caught instanceof Error ? caught.message : 'The expression is not valid JSONPath.',
      }
    }
  }, [parsed, expression])

  const hasValue = parsed.ok && parsed.value !== undefined
  const pretty = hasValue ? JSON.stringify(parsed.value, null, 2) : ''
  const minified = hasValue ? JSON.stringify(parsed.value) : ''
  const formatted = hasValue ? JSON.stringify(parsed.value, null, indentFor(indent)) : ''
  const typescript = hasValue ? inferTypeScript(parsed.value, rootName.trim() || 'Root') : ''
  const schema = hasValue ? inferJsonSchema(parsed.value) : null
  const counts = hasValue ? countValues(parsed.value) : null
  const depth = hasValue ? measureDepth(parsed.value) : 0

  switch (tool.id) {
    case 'json-formatter':
      return (
        <ToolShell
          inputTitle="JSON"
          outputTitle="Formatted"
          input={
            <>
              <ToolTextArea
                label="JSON to format"
                id="json-formatter-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder='{"name":"Ada","tags":["math","logic"]}'
                hint="Paste any JSON document. It is parsed and re-printed with consistent indentation."
              />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[9rem] flex-1">
                  <ToolSelect
                    label="Indentation"
                    id="json-formatter-indent"
                    value={indent}
                    onChange={setIndent}
                    options={INDENT_OPTIONS}
                  />
                </div>
                <ResetButton onClick={() => setSource('')} />
              </div>
            </>
          }
          output={
            <>
              {!parsed.ok && <ToolError message={parsed.error ?? 'Invalid JSON.'} />}
              {parsed.ok && (
                <>
                  <StatRow>
                    <StatBox label="Size in" value={`${source.length} chars`} tone="blue" />
                    <StatBox label="Size out" value={`${formatted.length} chars`} tone="mint" />
                    <StatBox
                      label="Saved"
                      value={
                        source.length > 0
                          ? `${Math.round((1 - formatted.length / source.length) * 100)}%`
                          : '0%'
                      }
                      tone="yellow"
                    />
                  </StatRow>
                  <ToolOutput
                    value={formatted}
                    downloadName="formatted.json"
                    mime="application/json"
                    emptyMessage="Paste JSON on the left to see it formatted."
                  />
                </>
              )}
            </>
          }
        />
      )

    case 'json-validator':
      return (
        <ToolShell
          inputTitle="JSON"
          outputTitle="Validation"
          input={
            <>
              <ToolTextArea
                label="JSON to validate"
                id="json-validator-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder='{"ok":true}'
                hint="The document is parsed with the browser's own JSON parser."
              />
              <ResetButton onClick={() => setSource('')} />
            </>
          }
          output={
            <>
              {parsed.ok ? (
                <>
                  <div className="border-2 border-ink bg-accent-mint px-4 py-3">
                    <p className="font-display text-sm font-bold">Valid JSON</p>
                    <p className="mt-1 text-sm text-ink-600">
                      The document parses cleanly and can be serialised again without loss.
                    </p>
                  </div>
                  <StatRow>
                    <StatBox
                      label="Type"
                      value={parsed.value === undefined ? 'empty' : typeof parsed.value}
                    />
                    <StatBox label="Keys" value={counts?.keys ?? 0} tone="blue" />
                    <StatBox label="Values" value={counts?.values ?? 0} tone="yellow" />
                    <StatBox label="Max depth" value={depth} tone="mint" />
                  </StatRow>
                  <CopyButton
                    value={`Valid JSON — ${counts?.keys ?? 0} keys, ${counts?.values ?? 0} values, depth ${depth}.`}
                    label="Copy summary"
                  />
                </>
              ) : (
                <ToolError title="Invalid JSON" message={parsed.error ?? 'The text is not valid JSON.'} />
              )}
            </>
          }
        />
      )

    case 'json-minifier': {
      const saved = source.length - minified.length
      return (
        <ToolShell
          inputTitle="JSON"
          outputTitle="Minified"
          input={
            <>
              <ToolTextArea
                label="JSON to minify"
                id="json-minifier-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder='{ "name" : "Ada" }'
                hint="All unnecessary whitespace is removed. The result is still valid JSON."
              />
              <ResetButton onClick={() => setSource('')} />
            </>
          }
          output={
            <>
              {!parsed.ok && <ToolError message={parsed.error ?? 'Invalid JSON.'} />}
              {parsed.ok && (
                <>
                  <StatRow>
                    <StatBox label="Before" value={`${source.length} chars`} tone="blue" />
                    <StatBox label="After" value={`${minified.length} chars`} tone="mint" />
                    <StatBox
                      label="Saved"
                      value={saved > 0 ? `${saved} chars` : '0 chars'}
                      tone="yellow"
                      hint={
                        source.length
                          ? `${Math.round((saved / source.length) * 100)}% smaller`
                          : undefined
                      }
                    />
                  </StatRow>
                  <ToolOutput
                    value={minified}
                    downloadName="minified.json"
                    mime="application/json"
                    emptyMessage="Paste JSON on the left to minify it."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    case 'json-viewer': {
      const type =
        parsed.value === null
          ? 'null'
          : Array.isArray(parsed.value)
            ? 'array'
            : typeof parsed.value
      return (
        <ToolShell
          inputTitle="JSON"
          outputTitle="Structure"
          input={
            <>
              <ToolTextArea
                label="JSON to inspect"
                id="json-viewer-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder='{"a":1}'
              />
              <ResetButton onClick={() => setSource('')} />
            </>
          }
          output={
            <>
              {!parsed.ok && <ToolError message={parsed.error ?? 'Invalid JSON.'} />}
              {parsed.ok && !hasValue && (
                <EmptyState
                  title="Nothing to show yet"
                  description="Paste a JSON document on the left to inspect its structure."
                />
              )}
              {hasValue && (
                <StatRow>
                  <StatBox label="Root type" value={type} tone="blue" />
                  <StatBox label="Keys" value={counts?.keys ?? 0} tone="yellow" />
                  <StatBox label="Depth" value={depth} tone="mint" />
                </StatRow>
              )}
              <ToolOutput
                value={pretty}
                downloadName="viewer.json"
                mime="application/json"
                emptyMessage="Paste a JSON document on the left to inspect it."
              />
            </>
          }
        />
      )
    }

    case 'json-repair':
      return (
        <ToolShell
          inputTitle="Broken JSON"
          outputTitle="Repaired"
          input={
            <>
              <ToolTextArea
                label="JSON to repair"
                id="json-repair-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder="{name: 'Ada', items: [1, 2,],}"
                hint="Trailing commas, unquoted keys, single quotes and missing closing braces are repaired."
              />
              <ResetButton onClick={() => setSource('')} />
            </>
          }
          output={
            <>
              {repair.failed && (
                <ToolError
                  title="Could not repair this"
                  message={repair.error ?? 'The text could not be repaired into valid JSON.'}
                />
              )}
              {!repair.failed && (
                <Panel title="Changes" className="border-2 border-ink">
                  {repair.changes.length === 0 ? (
                    <p className="text-sm text-ink-600">
                      No changes were needed — the document was already valid JSON.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-1 text-sm">
                      {repair.changes.map((change) => (
                        <li key={change} className="flex gap-2">
                          <span aria-hidden>•</span>
                          <span>{change}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              )}
              <ToolOutput
                value={repair.output}
                downloadName="repaired.json"
                mime="application/json"
                emptyMessage="Paste broken JSON on the left to repair it."
              />
            </>
          }
        />
      )

    case 'json-to-yaml':
      return (
        <ToolShell
          inputTitle="JSON"
          outputTitle="YAML"
          input={
            <>
              <ToolTextArea
                label="JSON to convert"
                id="json-to-yaml-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder='{"server":{"port":8080}}'
                hint="Nested objects become nested YAML mappings. Arrays become block sequences."
              />
              <ResetButton onClick={() => setSource('')} />
            </>
          }
          output={
            <>
              {yamlOutcome.error && <ToolError message={yamlOutcome.error} />}
              {!yamlOutcome.error && (
                <ToolOutput
                  value={yamlOutcome.output}
                  downloadName="converted.yaml"
                  mime="text/yaml;charset=utf-8"
                  emptyMessage="Paste JSON on the left to convert it to YAML."
                />
              )}
            </>
          }
        />
      )

    case 'yaml-to-json':
      return (
        <ToolShell
          inputTitle="YAML"
          outputTitle="JSON"
          input={
            <>
              <ToolTextArea
                label="YAML to convert"
                id="yaml-to-json-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder={'server:\n  port: 8080\n  hosts:\n    - a.example.com'}
                hint="A practical YAML subset is supported: mappings, sequences, flow collections and block scalars."
              />
              <ResetButton onClick={() => setSource('')} />
            </>
          }
          output={
            <>
              {jsonOutcome.error && <ToolError message={jsonOutcome.error} />}
              {!jsonOutcome.error && (
                <ToolOutput
                  value={jsonOutcome.output}
                  downloadName="converted.json"
                  mime="application/json"
                  emptyMessage="Paste YAML on the left to convert it to JSON."
                />
              )}
            </>
          }
        />
      )

    case 'yaml-formatter':
      return (
        <ToolShell
          inputTitle="YAML"
          outputTitle="Formatted"
          input={
            <>
              <ToolTextArea
                label="YAML to format"
                id="yaml-formatter-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder={'server:\n    port: 8080\n    hosts:\n        - a.example.com'}
                hint="The document is parsed and re-printed with consistent indentation. Comments are not preserved."
              />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[9rem] flex-1">
                  <ToolSelect
                    label="Indentation"
                    id="yaml-formatter-indent"
                    value={indent}
                    onChange={setIndent}
                    options={INDENT_OPTIONS}
                  />
                </div>
                <ResetButton onClick={() => setSource('')} />
              </div>
            </>
          }
          output={
            <>
              {yamlFormatted.error && <ToolError message={yamlFormatted.error} />}
              {!yamlFormatted.error && (
                <>
                  <p className="hint">
                    This tool understands a practical YAML subset: block mappings and sequences, flow
                    collections, quoted and plain scalars, and block scalars.
                  </p>
                  <ToolOutput
                    value={yamlFormatted.output}
                    downloadName="formatted.yaml"
                    mime="text/yaml;charset=utf-8"
                    emptyMessage="Paste YAML on the left to format it."
                  />
                </>
              )}
            </>
          }
        />
      )

    case 'json-schema-generator':
      return (
        <ToolShell
          inputTitle="JSON sample"
          outputTitle="JSON Schema"
          input={
            <>
              <ToolTextArea
                label="JSON sample"
                id="json-schema-generator-input"
                value={source}
                onChange={setSource}
                rows={12}
                placeholder='{"id":1,"name":"Ada","tags":["a"],"address":{"city":"London"}}'
                hint="The schema is inferred from the sample, so every key found becomes a property."
              />
              <ResetButton onClick={() => setSource('')} />
            </>
          }
          output={
            <>
              {!parsed.ok && <ToolError message={parsed.error ?? 'Invalid JSON.'} />}
              {parsed.ok && (
                <ToolOutput
                  value={schema ? JSON.stringify(schema, null, 2) : ''}
                  downloadName="schema.json"
                  mime="application/json"
                  emptyMessage="Paste a JSON sample on the left to generate a schema."
                />
              )}
            </>
          }
        />
      )

    case 'json-to-typescript':
      return (
        <ToolShell
          inputTitle="JSON"
          outputTitle="TypeScript"
          input={
            <>
              <ToolTextArea
                label="JSON sample"
                id="json-to-typescript-input"
                value={source}
                onChange={setSource}
                rows={12}
                placeholder='{"id":1,"name":"Ada","tags":["a"],"address":{"city":"London"}}'
                hint="Nested objects become named interfaces and arrays become typed arrays."
              />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[10rem] flex-1">
                  <ToolInput
                    label="Root type name"
                    id="json-to-typescript-name"
                    value={rootName}
                    onChange={setRootName}
                    hint="Used for the exported root type."
                  />
                </div>
                <ResetButton onClick={() => setSource('')} />
              </div>
            </>
          }
          output={
            <>
              {!parsed.ok && <ToolError message={parsed.error ?? 'Invalid JSON.'} />}
              {parsed.ok && (
                <ToolOutput
                  value={typescript}
                  downloadName="types.ts"
                  mime="text/typescript;charset=utf-8"
                  emptyMessage="Paste a JSON sample on the left to generate TypeScript types."
                />
              )}
            </>
          }
        />
      )

    case 'jsonpath-tester':
      return (
        <ToolShell
          inputTitle="Document"
          outputTitle="Matches"
          input={
            <>
              <ToolTextArea
                label="JSON document"
                id="jsonpath-document"
                value={source}
                onChange={setSource}
                rows={11}
                placeholder='{"store":{"books":[{"title":"A","price":9},{"title":"B","price":12}]}}'
              />
              <ToolInput
                label="JSONPath expression"
                id="jsonpath-expression"
                value={expression}
                onChange={setExpression}
                hint="Supports $, .key, ['key'], [n], [*] and ..key."
              />
              <div className="flex flex-wrap gap-2">
                {JSONPATH_EXAMPLES.map((example) => (
                  <Button
                    key={example.expression}
                    size="sm"
                    variant="secondary"
                    title={example.description}
                    onClick={() => setExpression(example.expression)}
                  >
                    {example.expression}
                  </Button>
                ))}
                <ResetButton
                  onClick={() => {
                    setSource('')
                    setExpression('$.')
                  }}
                />
              </div>
            </>
          }
          output={
            <>
              {pathOutcome.error && <ToolError message={pathOutcome.error} />}
              {!pathOutcome.error && (
                <>
                  <StatRow>
                    <StatBox label="Matches" value={pathOutcome.list.length} tone="yellow" />
                  </StatRow>
                  <ToolOutput
                    value={pathOutcome.list
                      .map((match) => `${match.path}  →  ${JSON.stringify(match.value)}`)
                      .join('\n')}
                    emptyMessage="Write an expression to find matching values."
                  />
                </>
              )}
            </>
          }
        />
      )

    default:
      return (
        <ToolShell
          input={
            <EmptyState
              title="Unknown tool"
              description="This developer tool is not implemented."
            />
          }
          output={
            <EmptyState
              title="Unknown tool"
              description="This developer tool is not implemented."
            />
          }
        />
      )
  }
}
