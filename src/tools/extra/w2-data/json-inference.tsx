/**
 * JSON type inference and JSON Schema inference.
 *
 * Both read the same sample — one JSON document, or an array of documents
 * that share a shape — and report what they find.
 */
import { useId, useMemo, useState } from 'react'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { countMixedFields, inferFieldTypes, inferJsonSchema } from './json-schema'
import { parseJsonText } from './json-utils'
import { ResetButton, TextFileDrop, useTextBuffer } from './shared'

/** The two inference modes this file serves. */
type Mode = 'types' | 'schema'

function JsonInference({ mode }: { mode: Mode }) {
  const buffer = useTextBuffer()
  const [title, setTitle] = useState('Inferred schema')

  const id = useId()

  const parsed = useMemo(() => parseJsonText(buffer.text), [buffer.text])

  const reports = useMemo(() => {
    if (parsed.error) return []
    return inferFieldTypes(parsed.value)
  }, [parsed])

  const schema = useMemo(() => {
    if (parsed.error) return null
    return inferJsonSchema(parsed.value, title.trim() || undefined)
  }, [parsed, title])

  const mixed = useMemo(() => countMixedFields(reports), [reports])

  const output = useMemo(() => {
    if (parsed.error) return ''
    if (mode === 'schema') {
      return schema ? JSON.stringify(schema, null, 2) : ''
    }
    if (reports.length === 0) return ''
    const rows = reports.map((report) => ({
      path: report.path,
      types: report.types.join(' | '),
      dominant: report.dominant,
      mixed: report.mixed,
      count: report.count,
      nulls: report.nulls,
    }))
    return JSON.stringify(rows, null, 2)
  }, [mode, parsed.error, schema, reports])

  const error = useMemo(() => {
    if (parsed.error) return parsed.error
    if (buffer.error) return buffer.error
    return null
  }, [parsed.error, buffer.error])

  const documentCount = useMemo(() => {
    if (parsed.error) return 0
    return Array.isArray(parsed.value) ? parsed.value.length : 1
  }, [parsed])

  return (
    <ToolShell
      inputTitle="JSON sample"
      outputTitle={mode === 'schema' ? 'JSON Schema' : 'Field types'}
      inputAccent="blue"
      outputAccent="yellow"
      settings={
        <div className="flex flex-wrap items-end gap-3">
          {mode === 'schema' && (
            <div className="min-w-[200px] flex-1">
              <label className="label" htmlFor={`${id}-title`}>
                Schema title
              </label>
              <input
                id={`${id}-title`}
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Inferred schema"
              />
            </div>
          )}
          <ResetButton onClick={buffer.reset} />
        </div>
      }
      input={
        <>
          <TextFileDrop
            onFile={(file) => void buffer.loadFile(file)}
            loading={buffer.loading}
            accept=".json,.jsonl,application/json,text/plain"
            label="Drop a JSON file here"
            hint="or click to browse — .json"
          />
          <ToolTextArea
            id={`${id}-text`}
            label="JSON sample"
            value={buffer.text}
            onChange={buffer.setText}
            rows={12}
            placeholder={'[{"id":1,"name":"Ada"},{"id":2,"name":"Grace"}]'}
            hint="Paste one document, or an array of documents that share a shape."
          />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Documents" value={documentCount} tone="blue" />
            <StatBox label="Fields" value={reports.length} tone="yellow" />
            <StatBox label="Mixed fields" value={mixed} tone={mixed > 0 ? 'coral' : 'mint'} />
          </StatRow>
          {error && <ErrorState title="Cannot read that JSON" message={error} />}
          {mode === 'types' && reports.length > 0 && (
            <div className="max-h-[220px] overflow-auto border-2 border-ink">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-accent-yellow">
                  <tr>
                    <th scope="col" className="border-b-2 border-r border-ink px-2 py-1.5 font-display uppercase">
                      Field
                    </th>
                    <th scope="col" className="border-b-2 border-r border-ink px-2 py-1.5 font-display uppercase">
                      Types
                    </th>
                    <th scope="col" className="border-b-2 border-r border-ink px-2 py-1.5 font-display uppercase">
                      Values
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((report) => (
                    <tr key={report.path} className="even:bg-paper">
                      <td className="border-b border-r border-ink-200 px-2 py-1 font-mono">
                        {report.path}
                      </td>
                      <td className="border-b border-r border-ink-200 px-2 py-1">
                        {report.types.join(' | ')}
                        {report.mixed && <span className="ml-1 font-bold">mixed</span>}
                      </td>
                      <td className="border-b border-ink-200 px-2 py-1 font-mono">{report.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div aria-live="polite">
            <ToolOutput
              value={output}
              downloadName={mode === 'schema' ? 'schema.json' : 'field-types.json'}
              mime="application/json"
              emptyMessage="The inferred result appears here."
            />
          </div>
        </>
      }
    />
  )
}

export default function JsonInferenceTool({ tool }: ToolComponentProps) {
  if (tool.id === 'data-json-schema-inference') {
    return <JsonInference mode="schema" />
  }
  return <JsonInference mode="types" />
}
