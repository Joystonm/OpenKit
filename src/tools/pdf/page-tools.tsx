import { useState } from 'react'
import { PDFDocument, degrees } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button, IconButton } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, loadPdfDocument, readFileBytes } from './lib/toolkit'

interface LoadedPdf {
  name: string
  size: number
  bytes: Uint8Array
  pageCount: number
  pageSizes: { width: number; height: number }[]
  pageRotations: number[]
}

type PageToolMode = 'extract' | 'rotate' | 'reorder' | 'delete'

function modeForTool(toolId: string): PageToolMode {
  if (toolId === 'pdf-page-rotator') return 'rotate'
  if (toolId === 'pdf-page-reorder') return 'reorder'
  if (toolId === 'pdf-page-deleter') return 'delete'
  return 'extract'
}

/**
 * One component serves the four page level tools: they all read a PDF, let the
 * user work with the page list and write a new PDF.
 */
export default function PdfPageTools({ tool }: ToolComponentProps) {
  const mode = modeForTool(tool.id)
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [rotations, setRotations] = useState<number[]>([])
  const [order, setOrder] = useState<number[]>([])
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
      const pages = doc.getPages()
      setPdf({
        name: incoming.name,
        size: incoming.size,
        bytes,
        pageCount: pages.length,
        pageSizes: pages.map((page) => ({
          width: Math.round(page.getWidth() * 100) / 100,
          height: Math.round(page.getHeight() * 100) / 100,
        })),
        pageRotations: pages.map((page) => page.getRotation().angle),
      })
      setSelected(new Set())
      setRotations(pages.map((page) => page.getRotation().angle))
      setOrder(pages.map((_, index) => index))
    } catch (caught) {
      setPdf(null)
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setPdf(null)
    setSelected(new Set())
    setRotations([])
    setOrder([])
    setResult(null)
    setError(null)
  }

  const toggleSelected = (index: number) => {
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  const rotatePage = (index: number, delta: number) => {
    setRotations((previous) => {
      const next = [...previous]
      next[index] = (((next[index] ?? 0) + delta) % 360 + 360) % 360
      return next
    })
  }

  const moveOrdered = (index: number, delta: number) => {
    setOrder((previous) => {
      const target = index + delta
      if (target < 0 || target >= previous.length) return previous
      const next = [...previous]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  const moveOrderedTo = (index: number, position: number) => {
    setOrder((previous) => {
      if (position < 0 || position >= previous.length || position === index) return previous
      const next = [...previous]
      const [item] = next.splice(index, 1)
      next.splice(position, 0, item)
      return next
    })
  }

  const run = async () => {
    if (!pdf) return
    setBusy(true)
    setError(null)
    try {
      const source = await PDFDocument.load(pdf.bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      })

      if (mode === 'rotate') {
        const pages = source.getPages()
        pages.forEach((page, index) => {
          page.setRotation(degrees(rotations[index] ?? 0))
        })
      }

      let pageIndices: number[]
      if (mode === 'extract') {
        pageIndices = Array.from(selected).sort((a, b) => a - b)
        if (!pageIndices.length) {
          throw new Error('Select at least one page to extract.')
        }
      } else if (mode === 'delete') {
        pageIndices = order.filter((index) => !selected.has(index))
        if (!pageIndices.length) {
          throw new Error('That would delete every page. Keep at least one page.')
        }
      } else {
        pageIndices = order
      }

      const output = await PDFDocument.create()
      const copied = await output.copyPages(source, pageIndices)
      for (const page of copied) output.addPage(page)
      const bytes = await output.save()

      const baseName = pdf.name.replace(/\.pdf$/i, '') || 'document'
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${baseName}-${mode === 'rotate' ? 'rotated' : mode}.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not process this PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const displayOrder =
    mode === 'reorder'
      ? order
      : pdf
        ? pdf.pageSizes.map((_, index) => index)
        : []

  const headline: Record<PageToolMode, string> = {
    extract: 'Extract selected pages into a new PDF.',
    rotate: 'Rotate pages by 90°, 180° or 270°.',
    reorder: 'Move pages around into a new order.',
    delete: 'Delete the pages you tick.',
  }

  const actionLabel: Record<PageToolMode, string> = {
    extract: 'Extract pages',
    rotate: 'Apply rotation',
    reorder: 'Save new order',
    delete: 'Delete pages',
  }

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF pages"
        outputTitle="Result"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint={headline[mode]}
              disabled={busy}
            />
            {pdf && (
              <div className="flex items-center justify-between gap-3 border-2 border-ink bg-accent-mint/40 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold">{pdf.name}</p>
                  <p className="font-mono text-[11px] text-ink-600">
                    {pdf.pageCount} page{pdf.pageCount === 1 ? '' : 's'} · {formatBytes(pdf.size)}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={reset}>
                  Remove
                </Button>
              </div>
            )}
            {pdf && (
              <div className="flex flex-wrap items-center gap-2">
                {mode !== 'rotate' && (
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setSelected(
                          selected.size === pdf.pageCount ? new Set() : new Set(order),
                        )
                      }
                    >
                      {selected.size === pdf.pageCount ? 'Clear selection' : 'Select all'}
                    </Button>
                    {mode === 'reorder' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setOrder(order.map((_, index) => index))}
                      >
                        Reset order
                      </Button>
                    )}
                  </>
                )}
                {mode === 'rotate' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setRotations(pdf.pageRotations)}
                  >
                    Reset rotation
                  </Button>
                )}
              </div>
            )}
            {pdf && (
              <ol className="flex max-h-[26rem] flex-col gap-2 overflow-y-auto pr-1">
                {displayOrder.map((pageIndex, position) => {
                  const size = pdf.pageSizes[pageIndex]
                  const rotation = rotations[pageIndex] ?? 0
                  const isSelected = selected.has(pageIndex)
                  return (
                    <li
                      key={pageIndex}
                      className={`flex flex-wrap items-center gap-2 border-2 border-ink px-2 py-1.5 ${
                        isSelected ? 'bg-accent-blue/30' : 'bg-card'
                      }`}
                    >
                      {mode !== 'rotate' && (
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[#171717]"
                            checked={isSelected}
                            onChange={() => toggleSelected(pageIndex)}
                            aria-label={`Select page ${pageIndex + 1}`}
                          />
                          <span className="font-display text-xs font-bold">
                            {mode === 'reorder' ? `pos ${position + 1}` : `p ${pageIndex + 1}`}
                          </span>
                        </label>
                      )}
                      {mode === 'rotate' && (
                        <span className="font-display text-xs font-bold">p {pageIndex + 1}</span>
                      )}
                      <span className="font-mono text-[11px] text-ink-600">
                        {size.width} × {size.height} pt
                      </span>
                      {mode === 'rotate' && (
                        <span className="font-mono text-[11px] text-ink-600">{rotation}°</span>
                      )}
                      {mode === 'rotate' ? (
                        <span className="ml-auto flex gap-1">
                          <IconButton
                            label={`Rotate page ${pageIndex + 1} left`}
                            variant="ghost"
                            onClick={() => rotatePage(pageIndex, -90)}
                          >
                            ↺
                          </IconButton>
                          <IconButton
                            label={`Rotate page ${pageIndex + 1} right`}
                            variant="ghost"
                            onClick={() => rotatePage(pageIndex, 90)}
                          >
                            ↻
                          </IconButton>
                        </span>
                      ) : mode === 'reorder' ? (
                        <span className="ml-auto flex gap-1">
                          <IconButton
                            label={`Move page ${pageIndex + 1} up`}
                            variant="ghost"
                            onClick={() => moveOrdered(position, -1)}
                            disabled={position === 0}
                          >
                            ↑
                          </IconButton>
                          <IconButton
                            label={`Move page ${pageIndex + 1} down`}
                            variant="ghost"
                            onClick={() => moveOrdered(position, 1)}
                            disabled={position === displayOrder.length - 1}
                          >
                            ↓
                          </IconButton>
                          <IconButton
                            label={`Move page ${pageIndex + 1} to the start`}
                            variant="ghost"
                            onClick={() => moveOrderedTo(position, 0)}
                            disabled={position === 0}
                          >
                            ⇤
                          </IconButton>
                          <IconButton
                            label={`Move page ${pageIndex + 1} to the end`}
                            variant="ghost"
                            onClick={() => moveOrderedTo(position, displayOrder.length - 1)}
                            disabled={position === displayOrder.length - 1}
                          >
                            ⇥
                          </IconButton>
                        </span>
                      ) : null}
                    </li>
                  )
                })}
              </ol>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void run()} disabled={busy || !pdf}>
                {busy ? 'Working…' : actionLabel[mode]}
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
              <StatBox label="Pages" value={pdf?.pageCount ?? 0} tone="yellow" />
              <StatBox
                label={
                  mode === 'delete'
                    ? 'Kept'
                    : mode === 'extract'
                      ? 'Selected'
                      : mode === 'rotate'
                        ? 'Rotated'
                        : 'Reordered'
                }
                value={
                  mode === 'delete'
                    ? (pdf ? pdf.pageCount - selected.size : 0)
                    : mode === 'extract'
                      ? selected.size
                      : mode === 'rotate'
                        ? rotations.filter((value, index) => value !== pdf?.pageRotations[index]).length
                        : (pdf?.pageCount ?? 0)
                }
                tone="blue"
              />
              <StatBox
                label="Output"
                value={result ? formatBytes(result.blob.size) : '—'}
              />
            </StatRow>
            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download result PDF
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">{headline[mode]}</p>
            )}
          </>
        }
      />
    </div>
  )
}
