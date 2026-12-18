import { useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import { translateAnnotations } from './lib/form-fields'
import {
  describePageSize,
  PAGE_SIZE_PRESETS,
  planResize,
  type ScaleMode,
} from './lib/page-sizes'
import {
  DownloadResult,
  FileSummary,
  friendlyError,
  loadPdfDocument,
  Note,
  readFileBytes,
} from './lib/toolkit'

/**
 * Change the paper size of every page in a PDF.
 *
 * The document is resized in the browser with `pdf-lib`; nothing is uploaded.
 */

type Orientation = 'portrait' | 'landscape'

const MODES: { value: ScaleMode; label: string }[] = [
  { value: 'fit', label: 'Scale to fit — shrink and centre the content' },
  { value: 'crop', label: 'Crop — keep the content where it is' },
  { value: 'stretch', label: 'Stretch — fill the new page exactly' },
]

/** Points per millimetre. */
const POINTS_PER_MM = 72 / 25.4

export default function PdfPageSizeConverterTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [sizes, setSizes] = useState<{ width: number; height: number }[]>([])
  const [targetId, setTargetId] = useState('a4')
  const [orientation, setOrientation] = useState<Orientation>('portrait')
  const [mode, setMode] = useState<ScaleMode>('fit')
  const [customWidth, setCustomWidth] = useState('210')
  const [customHeight, setCustomHeight] = useState('297')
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
      setSizes(
        doc.getPages().map((page) => {
          const size = page.getSize()
          return { width: size.width, height: size.height }
        }),
      )
      setFile({ name: incoming.name, size: incoming.size, bytes })
    } catch (caught) {
      setFile(null)
      setSizes([])
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const target = useMemo(() => {
    if (targetId === 'custom') {
      const width = Math.max(1, Number(customWidth) || 210) * POINTS_PER_MM
      const height = Math.max(1, Number(customHeight) || 297) * POINTS_PER_MM
      return orientation === 'landscape'
        ? { width: height, height: width }
        : { width, height }
    }
    const preset = PAGE_SIZE_PRESETS.find((size) => size.id === targetId) ?? PAGE_SIZE_PRESETS[0]
    return orientation === 'landscape'
      ? { width: preset.height, height: preset.width }
      : { width: preset.width, height: preset.height }
  }, [targetId, orientation, customWidth, customHeight])

  const targetLabel = useMemo(() => {
    const base =
      targetId === 'custom'
        ? `${Math.round(target.width)} × ${Math.round(target.height)} pt`
        : describePageSize(target.width, target.height)
    return orientation === 'landscape' ? `${base} landscape` : base
  }, [targetId, target, orientation])

  const apply = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await loadPdfDocument(file.bytes)
      const pages = doc.getPages()
      for (let index = 0; index < pages.length; index += 1) {
        const page = pages[index]
        const size = page.getSize()
        const plan = planResize(size.width, size.height, target, mode)
        page.setSize(plan.width, plan.height)
        page.scaleContent(plan.scaleX, plan.scaleY)
        page.translateContent(plan.offsetX, plan.offsetY)
        page.scaleAnnotations(plan.scaleX, plan.scaleY)
        translateAnnotations(doc, index, plan.offsetX, plan.offsetY)
      }
      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-${targetId}.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not resize the pages.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setSizes([])
    setResult(null)
    setError(null)
  }

  const mixed = useMemo(() => {
    if (sizes.length === 0) return false
    const first = sizes[0]
    return sizes.some((size) => size.width !== first.width || size.height !== first.height)
  }, [sizes])

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF"
        outputTitle="Resized copy"
        inputAccent="blue"
        outputAccent="yellow"
        settings={
          <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="min-w-0">
              <label className="label" htmlFor="size-target">
                New page size
              </label>
              <select
                id="size-target"
                className="select"
                value={targetId}
                onChange={(event) => setTargetId(event.target.value)}
              >
                {PAGE_SIZE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label} — {preset.description}
                  </option>
                ))}
                <option value="custom">Custom size</option>
              </select>
            </div>

            <div className="min-w-0">
              <label className="label" htmlFor="size-orientation">
                Orientation
              </label>
              <select
                id="size-orientation"
                className="select"
                value={orientation}
                onChange={(event) => setOrientation(event.target.value as Orientation)}
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            <div className="min-w-0">
              <label className="label" htmlFor="size-mode">
                What to do with the content
              </label>
              <select
                id="size-mode"
                className="select"
                value={mode}
                onChange={(event) => setMode(event.target.value as ScaleMode)}
              >
                {MODES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {targetId === 'custom' && (
              <div className="grid grid-cols-2 gap-2">
                <div className="min-w-0">
                  <label className="label" htmlFor="size-custom-width">
                    Width (mm)
                  </label>
                  <input
                    id="size-custom-width"
                    type="number"
                    min={10}
                    className="input"
                    value={customWidth}
                    onChange={(event) => setCustomWidth(event.target.value)}
                  />
                </div>
                <div className="min-w-0">
                  <label className="label" htmlFor="size-custom-height">
                    Height (mm)
                  </label>
                  <input
                    id="size-custom-height"
                    type="number"
                    min={10}
                    className="input"
                    value={customHeight}
                    onChange={(event) => setCustomHeight(event.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
        }
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="or click to browse — the file stays in your browser"
              disabled={busy}
            />
            {file && <FileSummary name={file.name} size={file.size} onClear={reset} />}

            {sizes.length > 0 && (
              <div className="border-2 border-ink bg-card p-3">
                <p className="font-display text-[11px] font-bold uppercase tracking-widest">
                  Current pages
                </p>
                <ul className="mt-1 flex flex-col gap-1">
                  {sizes.slice(0, 8).map((size, index) => (
                    <li
                      key={index}
                      className="flex items-baseline justify-between gap-2 border-b border-ink-200 py-1 last:border-b-0"
                    >
                      <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                        Page {index + 1}
                      </span>
                      <span className="font-mono text-[12px]">
                        {describePageSize(size.width, size.height)}
                      </span>
                    </li>
                  ))}
                  {sizes.length > 8 && (
                    <li className="pt-1 text-[12px] text-ink-600">
                      …and {sizes.length - 8} more pages.
                    </li>
                  )}
                </ul>
                {mixed && (
                  <p className="mt-2 border-2 border-ink bg-accent-yellow/40 px-2 py-1 text-[12px]">
                    The pages in this document are not all the same size. They will all be
                    changed to the size you pick.
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void apply()} disabled={busy || !file}>
                {busy ? 'Resizing…' : 'Resize and download'}
              </Button>
              <Button variant="ghost" onClick={reset} disabled={busy}>
                Reset
              </Button>
            </div>
            {error && (
              <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-xs leading-relaxed">
                {error}
              </p>
            )}
          </>
        }
        output={
          <>
            <StatRow>
              <StatBox label="Pages" value={sizes.length} tone="blue" />
              <StatBox label="New size" value={targetLabel} tone="yellow" />
              <StatBox label="Original" value={formatBytes(file?.size ?? 0)} />
              <StatBox
                label="New file"
                value={result ? formatBytes(result.blob.size) : '—'}
                tone="mint"
              />
            </StatRow>

            {result ? (
              <>
                <DownloadResult blob={result.blob} filename={result.name} label="Download resized PDF" />
                <p className="font-mono text-[11px] text-ink-600">{result.name}</p>
              </>
            ) : (
              <EmptyState
                title="No resized copy yet"
                description="Load a PDF and choose the page size you want."
              />
            )}

            <Note tone="warn">
              Pages are scaled and moved as a whole. Text that was laid out as a picture of
              the page (a scan, or a page saved as an image) is scaled with everything else,
              so it may look soft afterwards.
            </Note>

            <Note>
              The document is edited inside this browser tab and downloaded as a new file.
              Your original is never changed.
            </Note>
          </>
        }
      />
    </div>
  )
}
