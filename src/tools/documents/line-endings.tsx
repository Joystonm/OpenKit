import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { ResetButton, TextFileDrop, Toggle, useTextFile } from './shared'

type Ending = 'lf' | 'crlf' | 'cr'

const ENDING_LABEL: Record<Ending, string> = {
  lf: 'LF — Unix, macOS (\\n)',
  crlf: 'CRLF — Windows (\\r\\n)',
  cr: 'CR — classic Mac (\\r)',
}

/** Count the different line endings in a string. */
function countEndings(text: string) {
  let crlf = 0
  let lf = 0
  let cr = 0
  const pattern = /\r\n|\r|\n/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    if (match[0] === '\r\n') crlf += 1
    else if (match[0] === '\r') cr += 1
    else lf += 1
  }
  const kinds = [crlf > 0, lf > 0, cr > 0].filter(Boolean).length
  return { crlf, lf, cr, mixed: kinds > 1 }
}

/** Rewrite every line ending in a string. */
function convertEndings(text: string, target: Ending): string {
  const normalised = text.replace(/\r\n|\r|\n/g, '\n')
  if (target === 'lf') return normalised
  if (target === 'crlf') return normalised.replace(/\n/g, '\r\n')
  return normalised.replace(/\n/g, '\r')
}

/** Render a hex + ASCII dump of the first bytes of a string. */
function hexDump(text: string, byteLimit = 128): string[] {
  const bytes = new TextEncoder().encode(text).slice(0, byteLimit)
  const lines: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 16) {
    const slice = Array.from(bytes.slice(offset, offset + 16))
    const hex = slice
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join(' ')
      .padEnd(47, ' ')
    const ascii = slice
      .map((byte) => (byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : '.'))
      .join('')
    lines.push(`${offset.toString(16).padStart(8, '0')}  ${hex}  |${ascii}|`)
  }
  return lines
}

/**
 * Line Ending Converter — rewrites a file's line endings between LF, CRLF and
 * CR, with a byte-level preview.
 */
export default function LineEndingConverterTool(_props: ToolComponentProps) {
  const { fileName, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [target, setTarget] = useState<Ending>('lf')
  const [trailingNewline, setTrailingNewline] = useState(false)

  const counts = useMemo(() => countEndings(text), [text])

  const output = useMemo(() => {
    let result = convertEndings(text, target)
    if (trailingNewline) {
      const marker = target === 'lf' ? '\n' : target === 'crlf' ? '\r\n' : '\r'
      if (!result.endsWith(marker)) result += marker
    }
    return result
  }, [text, target, trailingNewline])

  const outputCounts = useMemo(() => countEndings(output), [output])

  const visiblePreview = useMemo(() => {
    return output
      .replace(/\r\n/g, '↵\n')
      .replace(/\r/g, '↵\n')
      .replace(/\n/g, '↵\n')
  }, [output])

  const dump = useMemo(() => hexDump(output), [output])

  const hasContent = text.length > 0

  return (
    <ToolShell
      inputTitle="Text"
      outputTitle="Converted"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".txt,.md,.markdown,.csv,.json,.js,.ts,.py,.yml,.yaml,.log,.sh,text/plain"
            label="Drop a text file here"
            hint="or click to browse — .txt, .md"
          />
          <ToolTextArea
            id="line-endings-input"
            label="Text"
            value={text}
            onChange={setText}
            rows={10}
            placeholder="Paste text here…"
            hint="Line endings are detected automatically."
          />
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px]">
              <label className="label" htmlFor="line-endings-target">
                Convert to
              </label>
              <select
                id="line-endings-target"
                className="select"
                value={target}
                onChange={(event) => setTarget(event.target.value as Ending)}
              >
                <option value="lf">{ENDING_LABEL.lf}</option>
                <option value="crlf">{ENDING_LABEL.crlf}</option>
                <option value="cr">{ENDING_LABEL.cr}</option>
              </select>
            </div>
            <ResetButton onClick={reset} />
          </div>
          <div className="border-2 border-ink bg-card p-3">
            <Toggle
              id="line-endings-trailing"
              label="Make sure the file ends with a newline"
              checked={trailingNewline}
              onChange={setTrailingNewline}
            />
          </div>
          {fileName && <p className="hint">{fileName}</p>}
          {error && <p className="hint text-coral">{error}</p>}
        </>
      }
      output={
        hasContent ? (
          <>
            <StatRow>
              <StatBox
                label="Current endings"
                value={counts.mixed ? 'Mixed' : counts.crlf > 0 ? 'CRLF' : counts.lf > 0 ? 'LF' : counts.cr > 0 ? 'CR' : 'None'}
                tone={counts.mixed ? 'coral' : 'neutral'}
                hint={`${counts.crlf} CRLF · ${counts.lf} LF · ${counts.cr} CR`}
              />
              <StatBox
                label="Converted endings"
                value={target === 'crlf' ? 'CRLF' : target === 'cr' ? 'CR' : 'LF'}
                tone="mint"
                hint={`${outputCounts.crlf} CRLF · ${outputCounts.lf} LF · ${outputCounts.cr} CR`}
              />
              <StatBox
                label="Size before"
                value={`${new TextEncoder().encode(text).length.toLocaleString()} B`}
                tone="neutral"
              />
              <StatBox
                label="Size after"
                value={`${new TextEncoder().encode(output).length.toLocaleString()} B`}
                tone="neutral"
              />
            </StatRow>

            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={output} label="Copy result" size="sm" />
              <DownloadButton
                value={output}
                filename={fileName || 'output.txt'}
                mime="text/plain;charset=utf-8"
                label="Download"
                size="sm"
              />
            </div>

            <section className="min-w-0">
              <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                Preview
              </h3>
              <pre className="output-area max-h-[280px] overflow-auto whitespace-pre-wrap break-words">
                {visiblePreview}
              </pre>
              <p className="hint">Every line ending is shown as ↵ on its own line.</p>
            </section>

            <section className="min-w-0">
              <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                Byte preview
              </h3>
              <pre className="output-area max-h-[220px] overflow-auto font-mono text-[12px]">
                {dump.length > 0 ? dump.join('\n') : '(empty)'}
              </pre>
              <p className="hint">The first 128 bytes of the converted file.</p>
            </section>
          </>
        ) : (
          <EmptyState
            title="No text loaded"
            description="Drop a file on the left to inspect and convert its line endings."
          />
        )
      }
    />
  )
}
