/**
 * JSON flatten / unflatten.
 *
 * Flattens a nested document into dotted key paths, and rebuilds a nested
 * document from those paths again.
 */
import { useId, useMemo, useState } from 'react'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  flattenJson,
  formatFlatEntries,
  parseFlatEntries,
  parseJsonText,
  unflattenJson,
  type ArrayMode,
} from './json-utils'
import { ResetButton, TextFileDrop, useTextBuffer } from './shared'

/** The two directions this tool works in. */
type Mode = 'flatten' | 'unflatten'

/** The output format of the flattened form. */
type OutputFormat = 'text' | 'json'

export default function JsonFlattenTool({ tool }: ToolComponentProps) {
  const buffer = useTextBuffer()
  const [mode, setMode] = useState<Mode>('flatten')
  const [arrayMode, setArrayMode] = useState<ArrayMode>('index')
  const [format, setFormat] = useState<OutputFormat>('text')

  const id = `${tool.id}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  const parsed = useMemo(() => parseJsonText(buffer.text), [buffer.text])

  const flattened = useMemo(() => {
    if (mode !== 'flatten' || parsed.error) return null
    return flattenJson(parsed.value, arrayMode)
  }, [mode, parsed, arrayMode])

  const output = useMemo(() => {
    if (mode === 'flatten') {
      if (!flattened) return ''
      if (format === 'json') return JSON.stringify(flattened, null, 2)
      return formatFlatEntries(flattened)
    }
    const entries = parseFlatEntries(buffer.text)
    if (entries.length === 0) return ''
    return JSON.stringify(unflattenJson(entries), null, 2)
  }, [mode, flattened, format, buffer.text])

  const error = useMemo(() => {
    if (buffer.error) return buffer.error
    if (mode === 'flatten') {
      if (parsed.error) return parsed.error
      return null
    }
    const entries = parseFlatEntries(buffer.text)
    if (buffer.text.trim() !== '' && entries.length === 0) {
      return 'Add at least one "path<TAB>value" line, or paste a JSON array of {path, value} objects.'
    }
    return null
  }, [buffer.error, buffer.text, mode, parsed.error])

  const entryCount = useMemo(() => {
    if (mode === 'flatten') return flattened?.length ?? 0
    return parseFlatEntries(buffer.text).length
  }, [mode, flattened, buffer.text])

  const isFlatten = mode === 'flatten'

  return (
    <ToolShell
      inputTitle={isFlatten ? 'Nested JSON' : 'Flat entries'}
      outputTitle={isFlatten ? 'Flattened' : 'Rebuilt JSON'}
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[150px]">
            <label className="label" htmlFor={`${id}-mode`}>
              Direction
            </label>
            <select
              id={`${id}-mode`}
              className="select"
              value={mode}
              onChange={(event) => setMode(event.target.value === 'unflatten' ? 'unflatten' : 'flatten')}
            >
              <option value="flatten">Flatten nested JSON</option>
              <option value="unflatten">Rebuild nested JSON</option>
            </select>
          </div>

          {isFlatten ? (
            <>
              <div className="min-w-[150px]">
                <label className="label" htmlFor={`${id}-arrays`}>
                  Arrays
                </label>
                <select
                  id={`${id}-arrays`}
                  className="select"
                  value={arrayMode}
                  onChange={(event) =>
                    setArrayMode(event.target.value === 'json' ? 'json' : 'index')
                  }
                >
                  <option value="index">Expand as items.0.name</option>
                  <option value="json">Keep whole array</option>
                </select>
              </div>
              <div className="min-w-[130px]">
                <label className="label" htmlFor={`${id}-format`}>
                  Output format
                </label>
                <select
                  id={`${id}-format`}
                  className="select"
                  value={format}
                  onChange={(event) => setFormat(event.target.value === 'json' ? 'json' : 'text')}
                >
                  <option value="text">Path + value (TSV)</option>
                  <option value="json">JSON array</option>
                </select>
              </div>
            </>
          ) : (
            <p className="hint max-w-md">
              Paste <code className="font-mono">path&#9;value</code> lines, or a JSON array of{' '}
              <code className="font-mono">{'{ path, value }'}</code> objects.
            </p>
          )}

          <ResetButton onClick={buffer.reset} />
        </div>
      }
      input={
        <>
          <TextFileDrop
            onFile={(file) => void buffer.loadFile(file)}
            loading={buffer.loading}
            accept=".json,.tsv,.txt,application/json,text/plain"
            label="Drop a file here"
            hint="or click to browse — .json"
          />
          <ToolTextArea
            id={`${id}-text`}
            label={isFlatten ? 'Nested JSON' : 'Flat entries'}
            value={buffer.text}
            onChange={buffer.setText}
            rows={14}
            placeholder={
              isFlatten
                ? '{"user":{"name":"Ada","tags":["a","b"]}}'
                : 'user.name\tAda\nuser.tags.0\t"a"'
            }
            hint={
              isFlatten
                ? 'Every leaf becomes one row. Objects whose keys are 0, 1, 2 … come back as arrays.'
                : 'Use a tab between the path and the value.'
            }
          />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label={isFlatten ? 'Leaves' : 'Entries'} value={entryCount} tone="yellow" />
            <StatBox label="Mode" value={isFlatten ? 'Flatten' : 'Rebuild'} tone="blue" />
          </StatRow>
          {error && <ErrorState title="Cannot process this input" message={error} />}
          <div aria-live="polite">
            <ToolOutput
              value={output}
              downloadName={isFlatten ? 'flattened.json' : 'rebuilt.json'}
              mime="application/json"
              emptyMessage="The flattened document appears here."
            />
          </div>
        </>
      }
    />
  )
}
