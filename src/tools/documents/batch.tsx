import JSZip from 'jszip'
import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, readFileAsText, safeFilename, withExtension } from '@/utils/download'
import {
  convertContent,
  detectFormat,
  FORMAT_OPTIONS,
  type Format,
} from './format-convert'
import { OptionSelect, ResetButton, TextFileDrop, Toggle } from './shared'

interface SourceFile {
  id: string
  name: string
  size: number
  text: string
  detected: Format
  /** Overrides the detected format when the user picks one. */
  override: Format | 'auto'
}

interface ConvertedFile {
  id: string
  name: string
  from: Format
  to: Format
  outputName: string
  content: string
  sizeBefore: number
  sizeAfter: number
  error: string | null
}

let counter = 0

function nextId(): string {
  counter += 1
  return `batch-${counter}`
}

/**
 * Batch Text Converter — converts many files at once between plain-text
 * formats and hands them back as a ZIP archive.
 */
export default function BatchTextConverterTool(_props: ToolComponentProps) {
  const [files, setFiles] = useState<SourceFile[]>([])
  const [target, setTarget] = useState<Format>('md')
  const [keepNames, setKeepNames] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<ConvertedFile[]>([])
  const [zipping, setZipping] = useState(false)

  async function addFiles(incoming: File[]) {
    if (incoming.length === 0) return
    setLoading(true)
    setError(null)
    try {
      const loaded: SourceFile[] = []
      for (const file of incoming) {
        try {
          const text = await readFileAsText(file)
          loaded.push({
            id: nextId(),
            name: file.name,
            size: file.size,
            text,
            detected: detectFormat(file.name, text),
            override: 'auto',
          })
        } catch (caught) {
          setError(
            caught instanceof Error
              ? `Could not read "${file.name}": ${caught.message}`
              : `Could not read "${file.name}".`,
          )
        }
      }
      if (loaded.length > 0) setFiles((previous) => [...previous, ...loaded])
    } finally {
      setLoading(false)
    }
  }

  function updateOverride(id: string, value: Format | 'auto') {
    setFiles((previous) =>
      previous.map((file) => (file.id === id ? { ...file, override: value } : file)),
    )
  }

  function removeFile(id: string) {
    setFiles((previous) => previous.filter((file) => file.id !== id))
  }

  function reset() {
    setFiles([])
    setResults([])
    setError(null)
    setLoading(false)
  }

  function convertAll() {
    const extension = FORMAT_OPTIONS.find((option) => option.value === target)?.extension ?? 'txt'
    const converted: ConvertedFile[] = files.map((file, index) => {
      const from = file.override === 'auto' ? file.detected : file.override
      const base = file.name.replace(/\.[^.]+$/, '')
      const outputName = keepNames
        ? withExtension(base, extension)
        : `${safeFilename(base)}-${index + 1}.${extension}`

      try {
        const content = convertContent(file.text, from, target, { title: base })
        return {
          id: file.id,
          name: file.name,
          from,
          to: target,
          outputName,
          content,
          sizeBefore: new TextEncoder().encode(file.text).length,
          sizeAfter: new TextEncoder().encode(content).length,
          error: null,
        }
      } catch (caught) {
        return {
          id: file.id,
          name: file.name,
          from,
          to: target,
          outputName,
          content: '',
          sizeBefore: new TextEncoder().encode(file.text).length,
          sizeAfter: 0,
          error: caught instanceof Error ? caught.message : 'Unknown conversion error.',
        }
      }
    })
    setResults(converted)
  }

  async function downloadZip() {
    const usable = results.filter((result) => !result.error)
    if (usable.length === 0) return
    setZipping(true)
    try {
      const zip = new JSZip()
      const folder = zip.folder('converted') ?? zip
      const used = new Set<string>()
      for (const result of usable) {
        let name = result.outputName
        let counterSuffix = 2
        while (used.has(name)) {
          name = result.outputName.replace(/(\.[^.]+)$/, `-${counterSuffix}$1`)
          counterSuffix += 1
        }
        used.add(name)
        folder.file(name, result.content)
      }
      const blob = await zip.generateAsync({ type: 'blob' })
      downloadBlob(blob, 'converted-files.zip')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not build the ZIP archive.')
    } finally {
      setZipping(false)
    }
  }

  const succeeded = useMemo(() => results.filter((result) => !result.error), [results])
  const failed = useMemo(() => results.filter((result) => result.error), [results])

  const combined = useMemo(() => succeeded.map((result) => result.content).join('\n\n'), [succeeded])

  return (
    <ToolShell
      inputTitle="Files"
      outputTitle="Converted files"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextFileDrop
            multiple
            onFiles={(incoming) => void addFiles(incoming)}
            loading={loading}
            accept=".txt,.md,.markdown,.csv,.tsv,.json,.html,.htm,text/plain,text/html,text/csv,application/json"
            label="Drop text files here"
            hint="or click to browse — you can select several files at once"
          />

          <OptionSelect
            id="batch-target"
            label="Convert everything to"
            value={target}
            onChange={(value) => setTarget(value as Format)}
            options={FORMAT_OPTIONS.map((option) => ({
              value: option.value,
              label: option.label,
            }))}
            hint="Each file is converted from its own detected format."
          />

          <div className="border-2 border-ink bg-card p-3">
            <Toggle
              id="batch-keep-names"
              label="Keep the original file names"
              checked={keepNames}
              onChange={setKeepNames}
              hint="Otherwise files are numbered in the order they were added."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={convertAll} disabled={files.length === 0}>
              Convert {files.length} file{files.length === 1 ? '' : 's'}
            </Button>
            <ResetButton onClick={reset} />
          </div>

          {error && <p className="hint text-coral">{error}</p>}

          {files.length > 0 && (
            <div className="max-h-[320px] overflow-auto border-2 border-ink bg-card">
              <table className="w-full border-collapse text-left font-mono text-[12px]">
                <thead className="sticky top-0 bg-accent-blue">
                  <tr>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      File
                    </th>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      From
                    </th>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      Size
                    </th>
                    <th className="border-b-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((file) => (
                    <tr key={file.id} className="bg-card">
                      <td className="max-w-[220px] truncate border-b border-r-2 border-ink-200 px-2 py-1">
                        {file.name}
                      </td>
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1">
                        <select
                          aria-label={`Format for ${file.name}`}
                          className="select px-1 py-0 text-[11px]"
                          value={file.override}
                          onChange={(event) =>
                            updateOverride(file.id, event.target.value as Format | 'auto')
                          }
                        >
                          <option value="auto">auto ({file.detected})</option>
                          {FORMAT_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.value}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1 text-right">
                        {(file.size / 1024).toFixed(1)} KB
                      </td>
                      <td className="border-b border-ink-200 px-2 py-1 text-right">
                        <Button size="sm" variant="secondary" onClick={() => removeFile(file.id)}>
                          Remove
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      }
      output={
        results.length === 0 ? (
          <EmptyState
            title="Nothing converted yet"
            description="Add one or more files on the left and press Convert."
          />
        ) : (
          <>
            <StatRow>
              <StatBox label="Files" value={results.length.toLocaleString()} tone="blue" />
              <StatBox label="Converted" value={succeeded.length.toLocaleString()} tone="mint" />
              <StatBox label="Failed" value={failed.length.toLocaleString()} tone="coral" />
              <StatBox
                label="Total size"
                value={`${(
                  succeeded.reduce((sum, result) => sum + result.sizeAfter, 0) / 1024
                ).toFixed(1)} KB`}
                tone="yellow"
              />
            </StatRow>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={() => void downloadZip()} disabled={zipping || succeeded.length === 0}>
                {zipping ? 'Building ZIP…' : 'Download ZIP'}
              </Button>
              <CopyButton value={combined} label="Copy everything" size="sm" />
            </div>

            <div className="max-h-[420px] overflow-auto border-2 border-ink bg-card">
              <table className="w-full border-collapse text-left font-mono text-[12px]">
                <thead className="sticky top-0 bg-accent-mint">
                  <tr>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      Output
                    </th>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      Conversion
                    </th>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      Size
                    </th>
                    <th className="border-b-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      <span className="sr-only">Download</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((result) => (
                    <tr key={result.id} className={result.error ? 'bg-accent-coral' : 'bg-card'}>
                      <td className="max-w-[220px] truncate border-b border-r-2 border-ink-200 px-2 py-1">
                        {result.error ? result.name : result.outputName}
                      </td>
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1">
                        {result.error ? (
                          <span className="text-ink">{result.error}</span>
                        ) : (
                          `${result.from.toUpperCase()} → ${result.to.toUpperCase()}`
                        )}
                      </td>
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1 text-right">
                        {result.error
                          ? '—'
                          : `${(result.sizeBefore / 1024).toFixed(1)} → ${(
                              result.sizeAfter / 1024
                            ).toFixed(1)} KB`}
                      </td>
                      <td className="border-b border-ink-200 px-2 py-1 text-right">
                        {result.error ? null : (
                          <DownloadButton
                            value={result.content}
                            filename={safeFilename(result.outputName)}
                            mime="text/plain;charset=utf-8"
                            label="Save"
                            size="sm"
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {succeeded.length > 0 && (
              <section className="min-w-0">
                <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Preview
                </h3>
                <pre className="output-area max-h-[260px] overflow-auto whitespace-pre-wrap break-words">
                  {combined.slice(0, 6000)}
                </pre>
                {combined.length > 6000 && (
                  <p className="hint">Preview truncated — download the ZIP for the full text.</p>
                )}
              </section>
            )}
          </>
        )
      }
    />
  )
}
