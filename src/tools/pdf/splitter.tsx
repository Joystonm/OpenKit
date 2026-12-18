import { useState } from 'react'
import JSZip from 'jszip'
import { PDFDocument } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, loadPdfDocument, readFileBytes, SelectField } from './lib/toolkit'

type SplitMode = 'single' | 'chunks' | 'range'

/** Parse a page range such as "1-3, 7, 10-" into 1-based page numbers. */
export function parsePageRange(input: string, pageCount: number): number[] {
  const pages = new Set<number>()
  const parts = input.split(',').map((part) => part.trim()).filter(Boolean)
  for (const part of parts) {
    const match = /^(\d*)\s*-\s*(\d*)$/.exec(part)
    if (match) {
      const start = match[1] ? Number(match[1]) : 1
      const end = match[2] ? Number(match[2]) : pageCount
      for (let page = start; page <= end; page++) {
        if (page >= 1 && page <= pageCount) pages.add(page)
      }
      continue
    }
    const single = Number(part)
    if (Number.isFinite(single) && single >= 1 && single <= pageCount) pages.add(single)
  }
  return Array.from(pages).sort((a, b) => a - b)
}

export default function PdfSplitterTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [mode, setMode] = useState<SplitMode>('single')
  const [chunkSize, setChunkSize] = useState(1)
  const [range, setRange] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const accept = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const bytes = await readFileBytes(incoming)
      const doc = await loadPdfDocument(bytes)
      setFile({ name: incoming.name, size: incoming.size, bytes })
      setPageCount(doc.getPageCount())
    } catch (caught) {
      setFile(null)
      setPageCount(0)
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const split = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const source = await PDFDocument.load(file.bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      })
      const total = source.getPageCount()

      const groups: number[][] = []
      if (mode === 'single') {
        for (let page = 0; page < total; page++) groups.push([page])
      } else if (mode === 'chunks') {
        const size = Math.max(1, Math.floor(chunkSize))
        for (let start = 0; start < total; start += size) {
          const end = Math.min(start + size, total)
          const group: number[] = []
          for (let page = start; page < end; page++) group.push(page)
          groups.push(group)
        }
      } else {
        const wanted = parsePageRange(range, total)
        if (!wanted.length) {
          throw new Error('That page range did not match any pages in this PDF.')
        }
        for (const page of wanted) groups.push([page - 1])
      }

      const baseName = file.name.replace(/\.pdf$/i, '') || 'document'
      const parts: { name: string; bytes: Uint8Array }[] = []

      for (const group of groups) {
        const output = await PDFDocument.create()
        const copied = await output.copyPages(source, group)
        for (const page of copied) output.addPage(page)
        const bytes = await output.save()
        const label =
          group.length === 1
            ? `page-${group[0] + 1}`
            : `pages-${group[0] + 1}-${group[group.length - 1] + 1}`
        parts.push({ name: `${baseName}-${label}.pdf`, bytes })
      }

      if (parts.length === 1) {
        setResult({
          blob: new Blob([parts[0].bytes as BlobPart], { type: 'application/pdf' }),
          name: parts[0].name,
        })
      } else {
        const zip = new JSZip()
        for (const part of parts) zip.file(part.name, part.bytes)
        const blob = await zip.generateAsync({ type: 'blob' })
        setResult({ blob, name: `${baseName}-split.zip` })
      }
    } catch (caught) {
      setError(friendlyError(caught, 'Could not split this PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setPageCount(0)
    setResult(null)
    setError(null)
    setRange('')
  }

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF to split"
        outputTitle="Split result"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="Single pages, fixed size chunks, or a page range."
              disabled={busy}
            />
            {file && (
              <div className="flex items-center justify-between gap-3 border-2 border-ink bg-accent-mint/40 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold">{file.name}</p>
                  <p className="font-mono text-[11px] text-ink-600">
                    {pageCount} page{pageCount === 1 ? '' : 's'} · {formatBytes(file.size)}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={reset}>
                  Remove
                </Button>
              </div>
            )}
            <SelectField
              id="split-mode"
              label="Split mode"
              value={mode}
              onChange={(value) => setMode(value as SplitMode)}
              options={[
                { value: 'single', label: 'One file per page' },
                { value: 'chunks', label: 'Fixed number of pages per file' },
                { value: 'range', label: 'Extract a page range' },
              ]}
              hint={
                mode === 'range'
                  ? 'Example: 1-3, 7, 10- — one file per selected page.'
                  : undefined
              }
            />
            {mode === 'chunks' && (
              <div className="min-w-0">
                <label className="label" htmlFor="split-chunk">
                  Pages per file
                </label>
                <input
                  id="split-chunk"
                  type="number"
                  min={1}
                  max={500}
                  className="input"
                  value={chunkSize}
                  onChange={(event) => setChunkSize(Number(event.target.value) || 1)}
                />
              </div>
            )}
            {mode === 'range' && (
              <div className="min-w-0">
                <label className="label" htmlFor="split-range">
                  Page range
                </label>
                <input
                  id="split-range"
                  type="text"
                  className="input font-mono text-[13px]"
                  placeholder="1-3, 7, 10-"
                  value={range}
                  onChange={(event) => setRange(event.target.value)}
                />
                <p className="hint mt-1">Separate items with commas. Leave an end open for “to the end”.</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => void split()}
                disabled={busy || !file}
              >
                {busy ? 'Splitting…' : 'Split PDF'}
              </Button>
              <Button variant="ghost" onClick={reset} disabled={busy}>
                Reset
              </Button>
            </div>
            {error && <ErrorState message={error} onRetry={() => setError(null)} />}
          </>
        }
        output={
          <>
            <StatRow>
              <StatBox label="Pages" value={pageCount} tone="yellow" />
              <StatBox
                label="Files produced"
                value={
                  !file
                    ? '—'
                    : mode === 'single'
                      ? pageCount
                      : mode === 'chunks'
                        ? Math.ceil(pageCount / Math.max(1, chunkSize))
                        : '—'
                }
                tone="blue"
              />
              <StatBox
                label="Output"
                value={result ? (result.name.endsWith('.zip') ? 'ZIP' : 'PDF') : '—'}
              />
            </StatRow>
            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download {result.name.endsWith('.zip') ? 'ZIP archive' : 'PDF'}
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Choose a split mode and run the split. A single output downloads as a PDF; several
                outputs download as a ZIP archive.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
