/**
 * JSON tools: array sorter, key renamer and path query.
 *
 * All three share one file because they share the same input handling — a
 * pasted or dropped JSON document.
 */
import { useCallback, useId, useMemo, useState } from 'react'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button, IconButton } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  collectKeys,
  parseJsonPath,
  parseJsonText,
  queryJsonPath,
  renameJsonKeys,
  sortJsonArray,
  type RenameRule,
  type SortDirection,
  type SortMode,
} from './json-utils'
import { ResetButton, TextFileDrop, ToolError, useTextBuffer } from './shared'

/** Pretty-print a JSON value. */
function stringify(value: unknown): string {
  return JSON.stringify(value, null, 2)
}

/* -------------------------------------------------------------------------- */
/* JSON array sorter                                                           */
/* -------------------------------------------------------------------------- */

function JsonArraySorter() {
  const buffer = useTextBuffer()
  const [key, setKey] = useState('')
  const [direction, setDirection] = useState<SortDirection>('asc')
  const [mode, setMode] = useState<SortMode>('text')
  const [nullsLast, setNullsLast] = useState(true)

  const parsed = useMemo(() => parseJsonText(buffer.text), [buffer.text])

  const items = useMemo(() => {
    if (parsed.error) return null
    if (Array.isArray(parsed.value)) return parsed.value
    return null
  }, [parsed])

  const keys = useMemo(() => (items ? collectKeys(items) : []), [items])

  const activeKey = key && keys.includes(key) ? key : (keys[0] ?? '')

  const sorted = useMemo(() => {
    if (!items || !activeKey) return null
    return sortJsonArray(items, { key: activeKey, direction, mode, nullsLast })
  }, [items, activeKey, direction, mode, nullsLast])

  const output = useMemo(() => {
    if (sorted === null) return ''
    return stringify(sorted)
  }, [sorted])

  const error = useMemo(() => {
    if (parsed.error) return parsed.error
    if (buffer.error) return buffer.error
    if (parsed.value !== null && !Array.isArray(parsed.value)) {
      return 'This tool needs a JSON array — wrap your objects in [ … ].'
    }
    return null
  }, [parsed, buffer.error])

  const id = useId()

  return (
    <ToolShell
      inputTitle="JSON array"
      outputTitle="Sorted array"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[180px] flex-1">
            <label className="label" htmlFor={`${id}-key`}>
              Sort key
            </label>
            <select
              id={`${id}-key`}
              className="select"
              value={activeKey}
              onChange={(event) => setKey(event.target.value)}
              disabled={keys.length === 0}
            >
              {keys.length === 0 && <option value="">No keys found</option>}
              {keys.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[130px]">
            <label className="label" htmlFor={`${id}-direction`}>
              Direction
            </label>
            <select
              id={`${id}-direction`}
              className="select"
              value={direction}
              onChange={(event) => setDirection(event.target.value === 'desc' ? 'desc' : 'asc')}
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </div>
          <div className="min-w-[130px]">
            <label className="label" htmlFor={`${id}-mode`}>
              Compare as
            </label>
            <select
              id={`${id}-mode`}
              className="select"
              value={mode}
              onChange={(event) => setMode(event.target.value === 'number' ? 'number' : 'text')}
            >
              <option value="text">Text</option>
              <option value="number">Number</option>
            </select>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm" htmlFor={`${id}-nulls`}>
            <input
              id={`${id}-nulls`}
              type="checkbox"
              checked={nullsLast}
              onChange={(event) => setNullsLast(event.target.checked)}
              className="h-4 w-4 shrink-0 accent-ink"
            />
            <span>Missing values last</span>
          </label>
          <ResetButton onClick={buffer.reset} />
        </div>
      }
      input={
        <>
          <TextFileDrop
            onFile={(file) => void buffer.loadFile(file)}
            loading={buffer.loading}
            accept=".json,application/json,text/plain"
            label="Drop a JSON file here"
            hint="or click to browse — .json"
          />
          <ToolTextArea
            id={`${id}-text`}
            label="JSON array"
            value={buffer.text}
            onChange={buffer.setText}
            rows={12}
            placeholder={'[{"name":"Ada","score":9}]'}
            hint="An array of objects. Every top-level key becomes a sort option."
          />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Records" value={items ? items.length.toLocaleString() : '—'} tone="yellow" />
            <StatBox label="Keys" value={keys.length} tone="blue" />
            <StatBox label="Sort key" value={activeKey || '—'} tone="neutral" />
          </StatRow>
          {error && <ErrorState title="Cannot sort this JSON" message={error} />}
          <div aria-live="polite">
            <ToolOutput
              value={output}
              downloadName="sorted.json"
              mime="application/json"
              emptyMessage="Sorted JSON appears here."
            />
          </div>
        </>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/* JSON key renamer                                                            */
/* -------------------------------------------------------------------------- */

function JsonKeyRenamer() {
  const buffer = useTextBuffer()
  const [rules, setRules] = useState<RenameRule[]>([{ from: '', to: '' }])
  const [caseSensitive, setCaseSensitive] = useState(true)

  const parsed = useMemo(() => parseJsonText(buffer.text), [buffer.text])

  const activeRules = useMemo(
    () => rules.filter((rule) => rule.from.trim() !== ''),
    [rules],
  )

  const outcome = useMemo(() => {
    if (parsed.error) return null
    if (activeRules.length === 0) return null
    return renameJsonKeys(parsed.value, activeRules, caseSensitive)
  }, [parsed, activeRules, caseSensitive])

  const output = useMemo(() => {
    if (!outcome) return ''
    return stringify(outcome.value)
  }, [outcome])

  const error = useMemo(() => {
    if (parsed.error) return parsed.error
    if (buffer.error) return buffer.error
    return null
  }, [parsed, buffer.error])

  const id = useId()

  const updateRule = useCallback((index: number, patch: Partial<RenameRule>) => {
    setRules((current) =>
      current.map((rule, ruleIndex) => (ruleIndex === index ? { ...rule, ...patch } : rule)),
    )
  }, [])

  return (
    <ToolShell
      inputTitle="JSON document"
      outputTitle="Renamed JSON"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => setRules((current) => [...current, { from: '', to: '' }])}
          >
            Add rule
          </Button>
          <label className="flex cursor-pointer items-center gap-2 text-sm" htmlFor={`${id}-case`}>
            <input
              id={`${id}-case`}
              type="checkbox"
              checked={caseSensitive}
              onChange={(event) => setCaseSensitive(event.target.checked)}
              className="h-4 w-4 shrink-0 accent-ink"
            />
            <span>Match case</span>
          </label>
          <ResetButton
            onClick={() => {
              buffer.reset()
              setRules([{ from: '', to: '' }])
            }}
          />
        </div>
      }
      input={
        <>
          <TextFileDrop
            onFile={(file) => void buffer.loadFile(file)}
            loading={buffer.loading}
            accept=".json,application/json,text/plain"
            label="Drop a JSON file here"
            hint="or click to browse — .json"
          />
          <ToolTextArea
            id={`${id}-text`}
            label="JSON document"
            value={buffer.text}
            onChange={buffer.setText}
            rows={10}
            placeholder={'{"user_id": 1, "profile": {"user_id": 2}}'}
            hint="Keys are renamed everywhere in the document, at every depth."
          />
          <fieldset className="border-2 border-ink bg-card p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wide">
              Rename rules
            </legend>
            <div className="flex flex-col gap-3">
              {rules.map((rule, index) => (
                <div key={index} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[130px] flex-1">
                    <label className="label" htmlFor={`${id}-from-${index}`}>
                      Old key {index + 1}
                    </label>
                    <input
                      id={`${id}-from-${index}`}
                      className="input font-mono text-[13px]"
                      value={rule.from}
                      onChange={(event) => updateRule(index, { from: event.target.value })}
                      placeholder="user_id"
                    />
                  </div>
                  <div className="min-w-[130px] flex-1">
                    <label className="label" htmlFor={`${id}-to-${index}`}>
                      New key {index + 1}
                    </label>
                    <input
                      id={`${id}-to-${index}`}
                      className="input font-mono text-[13px]"
                      value={rule.to}
                      onChange={(event) => updateRule(index, { to: event.target.value })}
                      placeholder="userId"
                    />
                  </div>
                  <IconButton
                    label={`Remove rename rule ${index + 1}`}
                    variant="danger"
                    onClick={() =>
                      setRules((current) =>
                        current.length === 1
                          ? [{ from: '', to: '' }]
                          : current.filter((_, ruleIndex) => ruleIndex !== index),
                      )
                    }
                  >
                    ×
                  </IconButton>
                </div>
              ))}
            </div>
            <p className="hint mt-2">
              The first matching rule wins, so put the more specific rule first.
            </p>
          </fieldset>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Rules" value={activeRules.length} tone="blue" />
            <StatBox
              label="Keys renamed"
              value={outcome ? outcome.changed.toLocaleString() : '—'}
              tone="yellow"
            />
          </StatRow>
          {error && <ErrorState title="Cannot rename keys" message={error} />}
          <div aria-live="polite">
            <ToolOutput
              value={output}
              downloadName="renamed.json"
              mime="application/json"
              emptyMessage="Add at least one rule to see the renamed document."
            />
          </div>
        </>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/* JSON path query                                                             */
/* -------------------------------------------------------------------------- */

function JsonPathQuery() {
  const buffer = useTextBuffer()
  const [path, setPath] = useState('$.')

  const parsed = useMemo(() => parseJsonText(buffer.text), [buffer.text])

  const pathResult = useMemo(() => parseJsonPath(path), [path])

  const matches = useMemo(() => {
    if (parsed.error || pathResult.error) return []
    return queryJsonPath(parsed.value, path)
  }, [parsed, path, pathResult.error])

  const output = useMemo(() => {
    if (matches.length === 0) return ''
    if (matches.length === 1) return stringify(matches[0].value)
    return stringify(matches.map((match) => ({ path: match.path, value: match.value })))
  }, [matches])

  const error = useMemo(() => {
    if (parsed.error) return parsed.error
    if (buffer.error) return buffer.error
    if (pathResult.error) return pathResult.error
    return null
  }, [parsed, buffer.error, pathResult.error])

  const id = useId()

  return (
    <ToolShell
      inputTitle="JSON document"
      outputTitle="Matches"
      inputAccent="coral"
      outputAccent="yellow"
      settings={
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <label className="label" htmlFor={`${id}-path`}>
              JSON path
            </label>
            <input
              id={`${id}-path`}
              className="input font-mono text-[13px]"
              value={path}
              onChange={(event) => setPath(event.target.value)}
              placeholder="$.items[*].name"
            />
            <p className="hint mt-1">
              Use <code className="font-mono">$.a.b</code>, <code className="font-mono">[0]</code>,{' '}
              <code className="font-mono">[*]</code> or <code className="font-mono">[*]</code> for
              wildcards.
            </p>
          </div>
          <ResetButton onClick={buffer.reset} />
        </div>
      }
      input={
        <>
          <TextFileDrop
            onFile={(file) => void buffer.loadFile(file)}
            loading={buffer.loading}
            accept=".json,application/json,text/plain"
            label="Drop a JSON file here"
            hint="or click to browse — .json"
          />
          <ToolTextArea
            id={`${id}-text`}
            label="JSON document"
            value={buffer.text}
            onChange={buffer.setText}
            rows={12}
            placeholder={'{"items":[{"name":"one"},{"name":"two"}]}'}
          />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Matches" value={matches.length} tone="coral" />
            <StatBox
              label="First path"
              value={matches[0]?.path ?? '—'}
              tone="neutral"
              hint={matches.length > 1 ? `${matches.length - 1} more` : undefined}
            />
          </StatRow>
          {error && <ErrorState title="Cannot run that query" message={error} />}
          {matches.length > 1 && (
            <ul className="max-h-[200px] overflow-auto border-2 border-ink bg-card p-2 font-mono text-xs">
              {matches.map((match) => (
                <li key={match.path} className="truncate border-b border-ink-200 py-0.5 last:border-b-0">
                  <span className="font-bold">{match.path}</span>
                  <span className="ml-2 text-ink-600">{stringify(match.value)}</span>
                </li>
              ))}
            </ul>
          )}
          <div aria-live="polite">
            <ToolOutput
              value={output}
              downloadName="path-results.json"
              mime="application/json"
              emptyMessage="Matches appear here."
            />
          </div>
        </>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */

export default function JsonTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'data-json-array-sorter':
      return <JsonArraySorter />
    case 'data-json-key-renamer':
      return <JsonKeyRenamer />
    case 'data-json-path-query':
      return <JsonPathQuery />
    default:
      return (
        <ToolShell
          input={<ToolInput label="JSON" value="" onChange={() => undefined} />}
          output={<ToolError error="This tool is not available." />}
        />
      )
  }
}
