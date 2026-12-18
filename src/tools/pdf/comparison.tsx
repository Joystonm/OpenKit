import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import { friendlyError, readFileBytes } from './lib/toolkit'
import { type DocumentText, extractDocumentText } from './lib/text-extract'

interface SideInfo {
  name: string
  size: number
  pages: number
  pageSizes: { width: number; height: number }[]
  text: DocumentText
  title: string
  author: string
  creator: string
  producer: string
}

interface PageComparison {
  page: number
  inFirst: boolean
  inSecond: boolean
  sameSize: boolean
  firstSize: string
  secondSize: string
  similarity: number
  firstText: string
  secondText: string
}

/** Word level Jaccard similarity between two strings. */
function similarity(first: string, second: string): number {
  const left = first.toLowerCase().split(/\s+/).filter(Boolean)
  const right = second.toLowerCase().split(/\s+/).filter(Boolean)
  if (!left.length && !right.length) return 1
  if (!left.length || !right.length) return 0
  const setLeft = new Set(left)
  const setRight = new Set(right)
  let intersection = 0
  for (const token of setLeft) if (setRight.has(token)) intersection += 1
  const union = setLeft.size + setRight.size - intersection
  return union === 0 ? 1 : intersection / union
}

function sizeLabel(size: { width: number; height: number } | undefined): string {
  if (!size) return '—'
  return `${size.width} × ${size.height} pt`
}

async function readSide(file: File): Promise<SideInfo> {
  const bytes = await readFileBytes(file)
  const doc = await PDFDocument.load(bytes, {
    ignoreEncryption: false,
    updateMetadata: false,
    throwOnInvalidObject: false,
  })
  const pages = doc.getPages()
  return {
    name: file.name,
    size: file.size,
    pages: pages.length,
    pageSizes: pages.map((page) => ({
      width: Math.round(page.getWidth() * 100) / 100,
      height: Math.round(page.getHeight() * 100) / 100,
    })),
    text: extractDocumentText(doc),
    title: doc.getTitle() ?? '',
    author: doc.getAuthor() ?? '',
    creator: doc.getCreator() ?? '',
    producer: doc.getProducer() ?? '',
  }
}

export default function PdfComparisonTool({ tool }: ToolComponentProps) {
  const [first, setFirst] = useState<SideInfo | null>(null)
  const [second, setSecond] = useState<SideInfo | null>(null)
  const [comparisons, setComparisons] = useState<PageComparison[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async (files: File[], side: 'first' | 'second') => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    try {
      const info = await readSide(incoming)
      if (side === 'first') setFirst(info)
      else setSecond(info)
      setComparisons([])
    } catch (caught) {
      if (side === 'first') setFirst(null)
      else setSecond(null)
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const compare = () => {
    if (!first || !second) return
    const rows: PageComparison[] = []
    const total = Math.max(first.pages, second.pages)
    for (let index = 0; index < total; index++) {
      const inFirst = index < first.pages
      const inSecond = index < second.pages
      const firstSize = first.pageSizes[index]
      const secondSize = second.pageSizes[index]
      const firstText = inFirst ? first.text.pages[index]?.text ?? '' : ''
      const secondText = inSecond ? second.text.pages[index]?.text ?? '' : ''
      rows.push({
        page: index + 1,
        inFirst,
        inSecond,
        sameSize:
          inFirst && inSecond
            ? firstSize.width === secondSize.width && firstSize.height === secondSize.height
            : false,
        firstSize: sizeLabel(firstSize),
        secondSize: sizeLabel(secondSize),
        similarity: similarity(firstText, secondText),
        firstText,
        secondText,
      })
    }
    setComparisons(rows)
  }

  const reset = () => {
    setFirst(null)
    setSecond(null)
    setComparisons([])
    setError(null)
  }

  const identical = comparisons.filter(
    (row) => row.inFirst && row.inSecond && row.sameSize && row.similarity > 0.99,
  ).length
  const different = comparisons.filter(
    (row) => row.inFirst && row.inSecond && !(row.sameSize && row.similarity > 0.99),
  ).length

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="Two PDFs"
        outputTitle="Comparison"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <div className="flex flex-col gap-2">
              <p className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
                Original
              </p>
              <FileDrop
                onFiles={(files) => void load(files, 'first')}
                accept=".pdf,application/pdf"
                label="Drop the first PDF"
                hint="The document you want to compare against."
                disabled={busy}
              />
              {first && (
                <p className="font-mono text-[11px] text-ink-600">
                  {first.name} · {first.pages} page{first.pages === 1 ? '' : 's'} ·{' '}
                  {formatBytes(first.size)}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <p className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
                Changed
              </p>
              <FileDrop
                onFiles={(files) => void load(files, 'second')}
                accept=".pdf,application/pdf"
                label="Drop the second PDF"
                hint="The new or revised version."
                disabled={busy}
              />
              {second && (
                <p className="font-mono text-[11px] text-ink-600">
                  {second.name} · {second.pages} page{second.pages === 1 ? '' : 's'} ·{' '}
                  {formatBytes(second.size)}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={compare}
                disabled={busy || !first || !second}
              >
                Compare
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
              <StatBox label="Pages A" value={first?.pages ?? 0} tone="yellow" />
              <StatBox label="Pages B" value={second?.pages ?? 0} tone="blue" />
              <StatBox
                label="Page difference"
                value={
                  first && second ? Math.abs(first.pages - second.pages) : '—'
                }
              />
            </StatRow>
            {comparisons.length > 0 ? (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="border-2 border-ink bg-accent-yellow/30 p-2 text-[11px]">
                    <p className="font-display text-[10px] font-bold uppercase tracking-widest">
                      Original
                    </p>
                    <p className="font-mono">Title: {first?.title || '—'}</p>
                    <p className="font-mono">Author: {first?.author || '—'}</p>
                    <p className="font-mono">Producer: {first?.producer || '—'}</p>
                  </div>
                  <div className="border-2 border-ink bg-accent-mint/30 p-2 text-[11px]">
                    <p className="font-display text-[10px] font-bold uppercase tracking-widest">
                      Changed
                    </p>
                    <p className="font-mono">Title: {second?.title || '—'}</p>
                    <p className="font-mono">Author: {second?.author || '—'}</p>
                    <p className="font-mono">Producer: {second?.producer || '—'}</p>
                  </div>
                </div>
                <StatRow>
                  <StatBox label="Identical pages" value={identical} tone="mint" />
                  <StatBox label="Changed pages" value={different} tone="coral" />
                  <StatBox label="Pages compared" value={comparisons.length} />
                </StatRow>
                <div className="max-h-[24rem] overflow-y-auto">
                  <table className="w-full border-2 border-ink bg-white text-left text-[11px]">
                    <thead>
                      <tr className="bg-accent-blue/40">
                        <th className="border-2 border-ink px-2 py-1">Page</th>
                        <th className="border-2 border-ink px-2 py-1">Size</th>
                        <th className="border-2 border-ink px-2 py-1">Text match</th>
                        <th className="border-2 border-ink px-2 py-1">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparisons.map((row) => (
                        <tr key={row.page}>
                          <td className="border-2 border-ink px-2 py-1 font-mono">{row.page}</td>
                          <td className="border-2 border-ink px-2 py-1 font-mono">
                            {row.inFirst && row.inSecond
                              ? `${row.firstSize} / ${row.secondSize}${row.sameSize ? '' : ' ≠'}`
                              : row.inFirst
                                ? `${row.firstSize} (only in original)`
                                : `${row.secondSize} (only in changed)`}
                          </td>
                          <td className="border-2 border-ink px-2 py-1 font-mono">
                            {row.inFirst && row.inSecond
                              ? `${Math.round(row.similarity * 100)}%`
                              : '—'}
                          </td>
                          <td className="border-2 border-ink px-2 py-1 font-mono">
                            {!row.inFirst
                              ? 'added'
                              : !row.inSecond
                                ? 'removed'
                                : row.sameSize && row.similarity > 0.99
                                  ? 'same'
                                  : 'changed'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs leading-relaxed text-ink-600">
                  The comparison looks at page counts, page sizes, document properties and the
                  text recovered from each page. It compares structure and text — it does not
                  render the pages, so a purely visual change (a moved picture, a different
                  font) can still look the same here.
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Load two PDFs and press Compare to see which pages differ.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
