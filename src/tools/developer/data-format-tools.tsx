import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  jsonToNdJson,
  ndJsonToJson,
  parseNdJson,
  stringifyNdJson,
  summariseRecords,
} from './lib/ndjson'
import { diffJson, summariseDifferences, toUnifiedDiff } from './lib/json-diff'
import { applyPatch, parsePatchText } from './lib/json-patch'
import { ChipRow, ResetButton, ToolError } from './ui'

/**
 * Structured-data tools: NDJSON conversion, structural JSON diffing and
 * RFC 6902 JSON Patch.
 *
 * All three read the text in the browser and produce their output on the
 * page; nothing is uploaded and no example data is substituted for the real
 * input.
 */

type NdJsonDirection = 'to-json' | 'to-ndjson'

export default function DeveloperDataTool({ tool }: ToolComponentProps) {
  const [direction, setDirection] = useState<NdJsonDirection>('to-json')
  const [ndjsonSource, setNdjsonSource] = useState('')

  const [beforeText, setBeforeText] = useState('{"name":"Ada","tags":["math","code"]}')
  const [afterText, setAfterText] = useState('{"name":"Ada","tags":["math","code","logic"]}')

  const [patchText, setPatchText] = useState(
    '[{"op":"replace","path":"/name","value":"Grace"}]',
  )
  const [documentText, setDocumentText] = useState('{"name":"Ada","tags":["math"]}')

  /* ------------------------------------------------------------- NDJSON --- */

  const ndjsonResult = useMemo(() => {
    if (ndjsonSource.trim() === '') return null
    if (direction === 'to-json') {
      const converted = ndJsonToJson(ndjsonSource)
      const parsed = parseNdJson(ndjsonSource)
      return {
        text: converted.text,
        error: converted.error ?? null,
        count: converted.count,
        parsed,
      }
    }
    const converted = jsonToNdJson(ndjsonSource)
    if (converted.error) {
      return { text: '', error: converted.error, count: 0, parsed: null }
    }
    const parsed = parseNdJson(converted.text)
    return { text: converted.text, error: null, count: parsed.parsed, parsed }
  }, [direction, ndjsonSource])

  const ndjsonStats = useMemo(() => {
    if (!ndjsonResult?.parsed) return null
    return summariseRecords(ndjsonResult.parsed.records)
  }, [ndjsonResult])

  const prettyNdjson = useMemo(() => {
    if (!ndjsonResult?.parsed) return ''
    return stringifyNdJson(ndjsonResult.parsed.records, { pretty: true }).text
  }, [ndjsonResult])

  /* --------------------------------------------------------- JSON diff --- */

  const diffResult = useMemo(() => {
    if (beforeText.trim() === '' && afterText.trim() === '') return null
    let before: unknown
    let after: unknown
    try {
      before = beforeText.trim() === '' ? undefined : JSON.parse(beforeText)
    } catch (error) {
      return { error: `Before: ${error instanceof Error ? error.message : 'invalid JSON'}`, differences: [], counts: null, diff: '' }
    }
    try {
      after = afterText.trim() === '' ? undefined : JSON.parse(afterText)
    } catch (error) {
      return { error: `After: ${error instanceof Error ? error.message : 'invalid JSON'}`, differences: [], counts: null, diff: '' }
    }
    const differences = diffJson(before, after)
    return {
      error: null,
      differences,
      counts: summariseDifferences(differences),
      diff: toUnifiedDiff(beforeText, afterText, 'document.json'),
    }
  }, [beforeText, afterText])

  /* ------------------------------------------------------- JSON patch --- */

  const patchResult = useMemo(() => {
    if (patchText.trim() === '') return null
    const { operations, error } = parsePatchText(patchText)
    if (error) return { error, log: [] as string[], document: null, operations }
    let document: unknown
    try {
      document = documentText.trim() === '' ? undefined : JSON.parse(documentText)
    } catch (parseError) {
      return {
        error: `The document is not valid JSON: ${parseError instanceof Error ? parseError.message : ''}`,
        log: [] as string[],
        document: null,
        operations,
      }
    }
    const applied = applyPatch(document, operations)
    return { error: applied.error, log: applied.log, document: applied.document, operations }
  }, [patchText, documentText])

  switch (tool.id) {
    case 'ndjson-converter': {
      return (
        <ToolShell
          inputTitle="Input"
          outputTitle="Converted"
          input={
            <>
              <ChipRow
                options={[
                  { value: 'to-json', label: 'NDJSON → JSON' },
                  { value: 'to-ndjson', label: 'JSON → NDJSON' },
                ]}
                value={direction}
                onChange={(value) => setDirection(value as NdJsonDirection)}
              />
              <ToolTextArea
                label={direction === 'to-json' ? 'NDJSON document' : 'JSON document'}
                id="ndjson-converter-input"
                value={ndjsonSource}
                onChange={setNdjsonSource}
                rows={12}
                placeholder={
                  direction === 'to-json'
                    ? '{"id":1,"event":"view"}\n{"id":2,"event":"click"}'
                    : '[\n  {"id":1,"event":"view"},\n  {"id":2,"event":"click"}\n]'
                }
                hint="One JSON value per line. Blank lines are ignored."
              />
              <ResetButton onClick={() => setNdjsonSource('')} />
            </>
          }
          output={
            <>
              {ndjsonResult?.error && <ToolError message={ndjsonResult.error} />}
              {!ndjsonResult && (
                <EmptyState
                  title="Nothing to convert yet"
                  description="Paste an NDJSON or JSON document on the left."
                />
              )}
              {ndjsonResult && !ndjsonResult.error && (
                <>
                  <StatRow>
                    <StatBox label="Records" value={ndjsonResult.count} tone="yellow" />
                    <StatBox label="Lines parsed" value={ndjsonResult.parsed?.parsed ?? 0} tone="blue" />
                    <StatBox label="Blank lines" value={ndjsonResult.parsed?.blank ?? 0} />
                    <StatBox label="Problems" value={ndjsonResult.parsed?.issues.length ?? 0} tone="coral" />
                  </StatRow>

                  {ndjsonStats && ndjsonStats.records > 0 && (
                    <Panel title="Record shape">
                      <dl className="grid grid-cols-2 gap-2 text-sm">
                        <dt className="text-ink-600">Records</dt>
                        <dd className="font-mono">{ndjsonStats.records}</dd>
                        <dt className="text-ink-600">Keys per record</dt>
                        <dd className="font-mono">{ndjsonStats.keysPerRecord}</dd>
                        <dt className="text-ink-600">Fields</dt>
                        <dd className="font-mono break-all">
                          {ndjsonStats.fields.length > 0 ? ndjsonStats.fields.join(', ') : '—'}
                        </dd>
                        <dt className="text-ink-600">Value types</dt>
                        <dd className="font-mono break-all">
                          {Object.entries(ndjsonStats.types)
                            .map(([type, count]) => `${type}×${count}`)
                            .join(', ') || '—'}
                        </dd>
                      </dl>
                    </Panel>
                  )}

                  {ndjsonResult.parsed && ndjsonResult.parsed.issues.length > 0 && (
                    <Panel title="Lines that could not be read">
                      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                        {ndjsonResult.parsed.issues.map((issue) => (
                          <li key={`${issue.line}-${issue.message}`}>
                            Line {issue.line}: {issue.message}
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  )}

                  <ToolOutput
                    value={ndjsonResult.text}
                    downloadName={direction === 'to-json' ? 'records.json' : 'records.ndjson'}
                    mime={direction === 'to-json' ? 'application/json' : 'application/x-ndjson'}
                    emptyMessage="The converted document appears here."
                  />

                  {direction === 'to-json' && prettyNdjson !== '' && (
                    <details className="text-sm">
                      <summary className="cursor-pointer font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
                        Pretty-printed NDJSON
                      </summary>
                      <pre className="output-area mt-2 max-h-[320px] overflow-auto whitespace-pre-wrap break-words">
                        {prettyNdjson}
                      </pre>
                    </details>
                  )}
                </>
              )}
            </>
          }
        />
      )
    }

    case 'json-diff-viewer': {
      return (
        <ToolShell
          inputTitle="Documents"
          outputTitle="Differences"
          input={
            <>
              <ToolTextArea
                label="Before"
                id="json-diff-viewer-before"
                value={beforeText}
                onChange={setBeforeText}
                rows={10}
                placeholder='{"name":"Ada"}'
                hint="The original document."
              />
              <ToolTextArea
                label="After"
                id="json-diff-viewer-after"
                value={afterText}
                onChange={setAfterText}
                rows={10}
                placeholder='{"name":"Grace"}'
                hint="The changed document."
              />
              <ResetButton
                onClick={() => {
                  setBeforeText('')
                  setAfterText('')
                }}
              />
            </>
          }
          output={
            <>
              {diffResult?.error && <ToolError message={diffResult.error} />}
              {!diffResult && (
                <EmptyState
                  title="Nothing to compare yet"
                  description="Paste two JSON documents on the left."
                />
              )}
              {diffResult && !diffResult.error && (
                <>
                  <StatRow>
                    <StatBox
                      label="Differences"
                      value={diffResult.differences.length}
                      tone="yellow"
                    />
                    <StatBox label="Added" value={diffResult.counts?.added ?? 0} tone="mint" />
                    <StatBox label="Removed" value={diffResult.counts?.removed ?? 0} tone="coral" />
                    <StatBox label="Changed" value={diffResult.counts?.changed ?? 0} tone="blue" />
                  </StatRow>

                  <Panel title="Structural differences">
                    {diffResult.differences.length === 0 ? (
                      <p className="text-sm text-ink-600">
                        The two documents hold the same values in the same places.
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-3">
                        {diffResult.differences.map((difference, index) => (
                          <li key={`${difference.path}-${index}`} className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={
                                  difference.kind === 'added'
                                    ? 'border-2 border-ink bg-accent-mint px-2 py-0.5 text-[11px] font-bold uppercase'
                                    : difference.kind === 'removed'
                                      ? 'border-2 border-ink bg-accent-coral px-2 py-0.5 text-[11px] font-bold uppercase'
                                      : difference.kind === 'type'
                                        ? 'border-2 border-ink bg-accent-yellow px-2 py-0.5 text-[11px] font-bold uppercase'
                                        : 'border-2 border-ink bg-accent-blue px-2 py-0.5 text-[11px] font-bold uppercase'
                                }
                              >
                                {difference.kind}
                              </span>
                              <span className="font-mono text-[13px] break-all">
                                {difference.path}
                              </span>
                            </div>
                            <p className="mt-1 text-sm text-ink-600">{difference.summary}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>

                  <Panel title="Unified diff">
                    <pre className="output-area max-h-[360px] overflow-auto whitespace-pre-wrap break-words">
                      {diffResult.diff || '(no textual difference)'}
                    </pre>
                  </Panel>

                  <ToolOutput
                    value={diffResult.diff}
                    downloadName="document.diff"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Paste two documents on the left to see the diff."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    case 'json-patch-builder': {
      const patchedText =
        patchResult?.document === null || patchResult?.document === undefined
          ? ''
          : JSON.stringify(patchResult.document, null, 2)

      const logText = (patchResult?.log ?? []).join('\n')

      return (
        <ToolShell
          inputTitle="Patch"
          outputTitle="Result"
          input={
            <>
              <ToolTextArea
                label="JSON Patch (RFC 6902)"
                id="json-patch-builder-patch"
                value={patchText}
                onChange={setPatchText}
                rows={8}
                placeholder='[{"op":"replace","path":"/name","value":"Grace"}]'
                hint="An array of add, remove, replace, move, copy and test operations."
              />
              <ToolTextArea
                label="Document the patch applies to"
                id="json-patch-builder-document"
                value={documentText}
                onChange={setDocumentText}
                rows={8}
                placeholder='{"name":"Ada"}'
                hint="The patch is applied in order and every step is reported."
              />
              <ResetButton
                onClick={() => {
                  setPatchText('')
                  setDocumentText('')
                }}
              />
            </>
          }
          output={
            <>
              {patchResult?.error && <ToolError message={patchResult.error} />}
              {!patchResult && (
                <EmptyState
                  title="Nothing to apply yet"
                  description="Paste a patch on the left to apply it to the document."
                />
              )}
              {patchResult && !patchResult.error && (
                <>
                  <StatRow>
                    <StatBox label="Operations" value={patchResult.operations.length} tone="yellow" />
                    <StatBox label="Applied" value={patchResult.log.length} tone="mint" />
                    <StatBox
                      label="Failed"
                      value={patchResult.error ? 1 : 0}
                      tone="coral"
                    />
                  </StatRow>

                  {patchResult.log.length > 0 && (
                    <Panel title="What happened">
                      <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
                        {patchResult.log.map((entry, index) => (
                          <li key={`${entry}-${index}`}>{entry}</li>
                        ))}
                      </ol>
                    </Panel>
                  )}

                  <Panel title="Patched document">
                    {patchedText === '' ? (
                      <p className="text-sm text-ink-600">The document is empty.</p>
                    ) : (
                      <pre className="output-area max-h-[360px] overflow-auto whitespace-pre-wrap break-words">
                        {patchedText}
                      </pre>
                    )}
                  </Panel>

                  <ToolOutput
                    value={patchedText}
                    downloadName="patched.json"
                    mime="application/json"
                    emptyMessage="The patched document appears here."
                    actions={
                      logText !== '' ? (
                        <CopyButton value={logText} label="Copy log" size="sm" variant="ghost" />
                      ) : undefined
                    }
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
