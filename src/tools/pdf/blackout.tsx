import { useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import {
  coverMatches,
  findMatches,
  readTextRuns,
  wipePage,
  type RedactionMatch,
} from './lib/redact'
import {
  DownloadResult,
  FileSummary,
  friendlyError,
  loadPdfDocument,
  Note,
  readFileBytes,
} from './lib/toolkit'

/**
 * Cover up sensitive text in a PDF, or remove a page's content completely.
 *
 * Everything runs in the browser: the document is read, edited and written
 * inside the tab you are in.
 */

type Mode = 'cover' | 'wipe'

interface PageInfo {
  width: number
  height: number
}

/** A small drawing of the page with the boxes that will be painted on it. */
function PagePreview({
  page,
  boxes,
}: {
  page: PageInfo
  boxes: RedactionMatch[]
}) {
  const padding = 8
  const width = page.width + padding * 2
  const height = page.height + padding * 2
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label="Page preview with the boxes that will be drawn"
    >
      <rect
        x={padding}
        y={padding}
        width={page.width}
        height={page.height}
        fill="#FFFFFF"
        stroke="#171717"
        strokeWidth={2}
      />
      {boxes.map((box, index) => (
        <rect
          key={`${box.x}-${box.y}-${index}`}
          x={padding + box.x}
          y={padding + page.height - box.y - box.height}
          width={box.width}
          height={box.height}
          fill="#171717"
        />
      ))}
    </svg>
  )
}

export default function PdfBlackoutTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [pages, setPages] = useState<PageInfo[]>([])
  const [runs, setRuns] = useState<ReturnType<typeof readTextRuns>>([])
  const [terms, setTerms] = useState('')
  const [mode, setMode] = useState<Mode>('cover')
  const [onlyPage, setOnlyPage] = useState('')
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
      setPages(
        doc.getPages().map((page) => {
          const size = page.getSize()
          return { width: size.width, height: size.height }
        }),
      )
      setRuns(readTextRuns(doc))
      setFile({ name: incoming.name, size: incoming.size, bytes })
    } catch (caught) {
      setFile(null)
      setPages([])
      setRuns([])
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const needles = useMemo(
    () =>
      terms
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    [terms],
  )

  const matches = useMemo(() => {
    const all = needles.flatMap((needle) => findMatches(runs, needle))
    const page = Number(onlyPage)
    const scoped =
      onlyPage.trim() !== '' && Number.isFinite(page) && page > 0
        ? all.filter((match) => match.page === page)
        : all
    return scoped.sort((a, b) => a.page - b.page || a.y - b.y)
  }, [runs, needles, onlyPage])

  const pagesHit = useMemo(() => new Set(matches.map((match) => match.page)).size, [matches])

  const apply = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await loadPdfDocument(file.bytes)
      if (mode === 'cover') {
        coverMatches(doc, matches)
      } else {
        const byPage = new Map<number, RedactionMatch[]>()
        for (const match of matches) {
          const list = byPage.get(match.page) ?? []
          list.push(match)
          byPage.set(match.page, list)
        }
        for (const [pageNumber, boxes] of byPage) {
          wipePage(doc, pageNumber, boxes)
        }
      }
      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-redacted.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not write the redacted PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setPages([])
    setRuns([])
    setTerms('')
    setOnlyPage('')
    setResult(null)
    setError(null)
  }

  const byPage = useMemo(() => {
    const groups = new Map<number, RedactionMatch[]>()
    for (const match of matches) {
      const list = groups.get(match.page) ?? []
      list.push(match)
      groups.set(match.page, list)
    }
    return [...groups.entries()].sort((a, b) => a[0] - b[0])
  }, [matches])

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF"
        outputTitle="Redacted copy"
        inputAccent="coral"
        outputAccent="mint"
        settings={
          <div className="card-brutal grid gap-3 p-4 sm:grid-cols-3">
            <fieldset className="min-w-0">
              <legend className="label">What to do</legend>
              <div className="flex flex-col gap-1">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
                  <input
                    type="radio"
                    name="blackout-mode"
                    className="h-4 w-4 accent-[#171717]"
                    checked={mode === 'cover'}
                    onChange={() => setMode('cover')}
                  />
                  Cover the text with black boxes
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
                  <input
                    type="radio"
                    name="blackout-mode"
                    className="h-4 w-4 accent-[#171717]"
                    checked={mode === 'wipe'}
                    onChange={() => setMode('wipe')}
                  />
                  Remove the page content completely
                </label>
              </div>
            </fieldset>
            <div className="min-w-0">
              <label className="label" htmlFor="blackout-page">
                Only on page
              </label>
              <input
                id="blackout-page"
                type="number"
                min={1}
                className="input"
                value={onlyPage}
                placeholder="Every page"
                onChange={(event) => setOnlyPage(event.target.value)}
              />
              <p className="hint mt-1">Leave empty to work on every page.</p>
            </div>
            <div className="min-w-0">
              <p className="label">Pages in this document</p>
              <p className="font-display text-lg font-bold">{pages.length || '—'}</p>
            </div>
          </div>
        }
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="or click to browse — the document never leaves your browser"
              disabled={busy}
            />
            {file && <FileSummary name={file.name} size={file.size} onClear={reset} />}

            <ToolTextArea
              label="Text to cover"
              id="blackout-terms"
              value={terms}
              onChange={setTerms}
              rows={4}
              placeholder={'John Smith\n4111 1111 1111 1111'}
              hint="One item per line. The search ignores case."
            />

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => void apply()}
                disabled={busy || !file || matches.length === 0}
              >
                {busy ? 'Working…' : 'Apply and download'}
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
              <StatBox label="Searches" value={needles.length} tone="yellow" />
              <StatBox label="Hits" value={matches.length} tone="blue" />
              <StatBox label="Pages hit" value={pagesHit} tone="coral" />
              <StatBox
                label="Output"
                value={result ? formatBytes(result.blob.size) : '—'}
                tone="mint"
              />
            </StatRow>

            {matches.length === 0 ? (
              <EmptyState
                title="Nothing found yet"
                description={
                  file
                    ? 'Type something to look for — a name, an account number, a reference.'
                    : 'Load a PDF and type the text you want to cover.'
                }
              />
            ) : (
              <>
                <div className="flex flex-col gap-3">
                  {byPage.map(([pageNumber, boxes]) => {
                    const info = pages[pageNumber - 1]
                    return (
                      <div key={pageNumber} className="border-2 border-ink bg-white p-2">
                        <p className="mb-1 font-display text-[11px] font-bold uppercase tracking-widest">
                          Page {pageNumber} — {boxes.length} box{boxes.length === 1 ? '' : 'es'}
                        </p>
                        {info && <PagePreview page={info} boxes={boxes} />}
                      </div>
                    )
                  })}
                </div>

                <ul className="flex flex-col gap-1">
                  {matches.slice(0, 40).map((match, index) => (
                    <li
                      key={`${match.page}-${match.x}-${match.y}-${index}`}
                      className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink-200 py-1 last:border-b-0"
                    >
                      <span className="font-mono text-[12px]">{match.label}</span>
                      <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                        p{match.page} · {Math.round(match.x)}, {Math.round(match.y)}
                      </span>
                    </li>
                  ))}
                  {matches.length > 40 && (
                    <li className="pt-1 text-[12px] text-ink-600">
                      …and {matches.length - 40} more.
                    </li>
                  )}
                </ul>

                {result && (
                  <>
                    <DownloadResult
                      blob={result.blob}
                      filename={result.name}
                      label="Download redacted PDF"
                    />
                    <p className="font-mono text-[11px] text-ink-600">{result.name}</p>
                  </>
                )}
              </>
            )}

            {mode === 'cover' ? (
              <Note tone="warn">
                Covering draws black boxes over the text. It cannot be read on screen or in
                print — but the characters are still inside the file, and anyone can copy
                them out with a text editor. Use “remove the page content” when the text
                must be gone for good.
              </Note>
            ) : (
              <Note tone="warn">
                Removing the page content throws away everything drawn on the page — text,
                images, tables and lines — and leaves a blank sheet with the boxes on it.
                Only the pages that matched are changed.
              </Note>
            )}

            <Note>
              Text is found by reading the page content, so text inside images or as part
              of a scanned page cannot be found. Those pages need to be edited by hand.
            </Note>
          </>
        }
      />
    </div>
  )
}
