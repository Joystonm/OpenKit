import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button, IconButton } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, loadPdfDocument, readFileBytes } from './lib/toolkit'

interface MergeEntry {
  id: string
  name: string
  size: number
  bytes: Uint8Array
  pages: number
}

let entryCounter = 0

export default function PdfMergerTool({ tool }: ToolComponentProps) {
  const [entries, setEntries] = useState<MergeEntry[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const addFiles = async (files: File[]) => {
    if (!files.length) return
    setBusy(true)
    setError(null)
    try {
      const loaded: MergeEntry[] = []
      for (const file of files) {
        const bytes = await readFileBytes(file)
        const doc = await loadPdfDocument(bytes)
        entryCounter += 1
        loaded.push({
          id: `entry-${entryCounter}`,
          name: file.name,
          size: file.size,
          bytes,
          pages: doc.getPageCount(),
        })
      }
      setEntries((previous) => [...previous, ...loaded])
      setResult(null)
    } catch (caught) {
      setError(friendlyError(caught, 'Could not read one of the PDFs.'))
    } finally {
      setBusy(false)
    }
  }

  const move = (index: number, delta: number) => {
    setEntries((previous) => {
      const target = index + delta
      if (target < 0 || target >= previous.length) return previous
      const next = [...previous]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  const merge = async () => {
    if (!entries.length) return
    setBusy(true)
    setError(null)
    try {
      const output = await PDFDocument.create()
      for (const entry of entries) {
        const source = await PDFDocument.load(entry.bytes, {
          ignoreEncryption: false,
          updateMetadata: false,
        })
        const copied = await output.copyPages(source, source.getPageIndices())
        for (const page of copied) output.addPage(page)
      }
      const bytes = await output.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: 'merged.pdf',
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not merge these PDFs.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setEntries([])
    setResult(null)
    setError(null)
  }

  const totalPages = entries.reduce((sum, entry) => sum + entry.pages, 0)
  const totalSize = entries.reduce((sum, entry) => sum + entry.size, 0)

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF files"
        outputTitle="Merged document"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void addFiles(files)}
              accept=".pdf,application/pdf"
              multiple
              label="Drop PDF files here"
              hint="Add as many PDFs as you like, then order them below."
              disabled={busy}
            />
            {entries.length > 0 && (
              <ol className="flex flex-col gap-2">
                {entries.map((entry, index) => (
                  <li
                    key={entry.id}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center border-2 border-ink bg-accent-yellow font-display text-[11px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-xs font-bold">{entry.name}</span>
                      <span className="block font-mono text-[11px] text-ink-600">
                        {entry.pages} page{entry.pages === 1 ? '' : 's'} · {formatBytes(entry.size)}
                      </span>
                    </span>
                    <IconButton
                      label={`Move ${entry.name} up`}
                      variant="ghost"
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                    >
                      ↑
                    </IconButton>
                    <IconButton
                      label={`Move ${entry.name} down`}
                      variant="ghost"
                      onClick={() => move(index, 1)}
                      disabled={index === entries.length - 1}
                    >
                      ↓
                    </IconButton>
                    <IconButton
                      label={`Remove ${entry.name}`}
                      variant="ghost"
                      onClick={() =>
                        setEntries((previous) => previous.filter((item) => item.id !== entry.id))
                      }
                    >
                      ✕
                    </IconButton>
                  </li>
                ))}
              </ol>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => void merge()}
                disabled={busy || entries.length === 0}
              >
                {busy ? 'Merging…' : 'Merge PDFs'}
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
              <StatBox label="Files" value={entries.length} tone="yellow" />
              <StatBox label="Pages" value={totalPages} tone="blue" />
              <StatBox label="Input size" value={formatBytes(totalSize)} />
            </StatRow>
            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download merged PDF
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Add two or more PDFs, arrange the order, then merge. The merged file downloads here.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
