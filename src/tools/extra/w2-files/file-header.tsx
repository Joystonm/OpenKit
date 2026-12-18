import { useCallback, useMemo, useState } from 'react'
import { Binary } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { FileDrop } from '@/components/tools/FileDrop'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, readFileAsArrayBuffer } from '@/utils/download'
import { hexDump, inspectHeader } from './lib-header'
import { KeyValueList, Mono, Pill } from './w2-files-ui'

const PREVIEW_BYTES = 512

/**
 * File Header Inspector — reads the first bytes of a file, identifies the
 * format from its magic number and shows a hex dump.
 *
 * The file is read with the File API inside this tab. It is never uploaded.
 */
export default function FileHeaderTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [bytes, setBytes] = useState<Uint8Array | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [lines, setLines] = useState(16)

  const inspect = useCallback(async (incoming: File) => {
    setBusy(true)
    setError(null)

    try {
      const buffer = await readFileAsArrayBuffer(incoming)
      const head = new Uint8Array(buffer, 0, Math.min(PREVIEW_BYTES, buffer.byteLength))
      setFile(incoming)
      setBytes(head)
    } catch (cause) {
      setFile(null)
      setBytes(null)
      setError(
        cause instanceof Error
          ? `The file could not be read: ${cause.message}`
          : 'The file could not be read.',
      )
    } finally {
      setBusy(false)
    }
  }, [])

  const summary = useMemo(() => (bytes ? inspectHeader(bytes, lines) : null), [bytes, lines])

  const dump = useMemo(() => (bytes ? hexDump(bytes, lines) : ''), [bytes, lines])

  const detectedName = summary?.detection?.signature.label ?? null

  return (
    <ToolShell
      inputTitle="File"
      outputTitle="Header"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <div className="flex flex-col gap-3">
          <FileDrop
            label="Drop a file to inspect"
            hint="or click to browse — only the first bytes are read"
            onFiles={(files) => {
              const first = files[0]
              if (first) void inspect(first)
            }}
          />

          <div>
            <label className="label" htmlFor="header-lines">
              Bytes per line
            </label>
            <select
              id="header-lines"
              className="select"
              value={lines}
              onChange={(event) => setLines(Number(event.target.value))}
            >
              <option value={8}>8</option>
              <option value={16}>16</option>
              <option value={32}>32</option>
            </select>
          </div>

          {file && (
            <div className="border-2 border-ink bg-card px-3 py-2 text-sm">
              <div className="flex flex-wrap items-baseline gap-2">
                <Mono className="min-w-0 flex-1 break-all font-bold">{file.name}</Mono>
                <span className="whitespace-nowrap text-[11px] text-ink-400">
                  {formatBytes(file.size)}
                </span>
              </div>
            </div>
          )}

          {error && <ErrorState message={error} />}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFile(null)
              setBytes(null)
              setError(null)
            }}
            disabled={!file}
          >
            Clear
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {!summary ? (
            <div className="flex min-h-[200px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              {tool.name} identifies a file from its magic number and dumps the first bytes.
            </div>
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Format"
                  value={detectedName ?? 'Unknown'}
                  tone={detectedName ? 'mint' : 'coral'}
                  hint={summary.detection ? summary.detection.signature.mime : 'no signature matched'}
                />
                <StatBox label="Bytes read" value={summary.byteCount} tone="neutral" />
                <StatBox
                  label="Match at"
                  value={summary.detection ? `byte ${summary.detection.signature.offset}` : '—'}
                  tone="blue"
                />
                <StatBox
                  label="Content"
                  value={summary.text.isText ? 'Text' : 'Binary'}
                  tone={summary.text.isText ? 'yellow' : 'neutral'}
                />
              </StatRow>

              <KeyValueList
                rows={[
                  {
                    label: 'Signature',
                    value: summary.detection ? (
                      <Mono className="break-all">
                        {summary.detection.foundHex}
                        {summary.detection.atOffset && ` (at offset ${summary.detection.signature.offset})`}
                      </Mono>
                    ) : (
                      <span className="text-ink-600">
                        No known magic number matched the leading bytes.
                      </span>
                    ),
                  },
                  {
                    label: 'Note',
                    value: summary.detection
                      ? summary.detection.signature.note
                      : summary.text.reason,
                  },
                  {
                    label: 'First bytes',
                    value: <Mono className="break-all">{summary.headHex || '—'}</Mono>,
                  },
                ]}
              />

              {summary.detection && (
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone="mint">{summary.detection.signature.mime}</Pill>
                  {summary.detection.signature.id && (
                    <Pill tone="neutral">.{summary.detection.signature.id}</Pill>
                  )}
                </div>
              )}

              {summary.text.isText && (
                <div className="border-2 border-ink bg-card px-3 py-2">
                  <h3 className="font-display text-sm font-bold">Text preview</h3>
                  <pre className="mt-1 max-h-[140px] overflow-auto whitespace-pre-wrap break-words font-mono text-[12px]">
                    {summary.text.preview || '(no printable text)'}
                  </pre>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={dump} label="Copy hex dump" size="sm" />
                <DownloadButton value={dump} filename="header-dump.txt" size="sm" />
              </div>

              <div>
                <h3 className="font-display text-sm font-bold">
                  <Binary className="mr-1 inline h-4 w-4" aria-hidden />
                  Hex dump
                </h3>
                <pre className="code-area mt-1 max-h-[420px] overflow-auto whitespace-pre font-mono text-[12px]">
                  {dump}
                </pre>
              </div>

              {busy && <p className="text-xs text-ink-400">Reading…</p>}
            </>
          )}
        </div>
      }
    />
  )
}
