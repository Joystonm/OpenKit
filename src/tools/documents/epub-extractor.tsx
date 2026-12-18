import { useCallback, useMemo, useState } from 'react'
import JSZip from 'jszip'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, formatBytes, safeFilename } from '@/utils/download'
import { countWords, readEpub, type EpubDocument } from './epub-lib'

/**
 * EPUB Extractor — opens an EPUB and takes it apart.
 *
 * The archive is unpacked in the browser, the package document is read for
 * the metadata and the reading order, and every chapter is turned into
 * Markdown and plain text. The book is never uploaded anywhere.
 */
export default function EpubExtractorTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [book, setBook] = useState<EpubDocument | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<number>(0)

  const open = useCallback(async (chosen: File) => {
    setBusy(true)
    setError(null)
    setBook(null)
    try {
      const parsed = await readEpub(chosen)
      setBook(parsed)
      setSelected(0)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'That file could not be read.')
    } finally {
      setBusy(false)
    }
  }, [])

  const onFiles = useCallback(
    (files: File[]) => {
      const chosen = files[0]
      if (!chosen) return
      setFile(chosen)
      void open(chosen)
    },
    [open],
  )

  const chapter = book?.chapters[selected] ?? null

  const allText = useMemo(
    () => (book ? book.chapters.map((entry) => entry.text).join('\n\n') : ''),
    [book],
  )

  const allMarkdown = useMemo(
    () =>
      book
        ? book.chapters
            .map((entry) => `## ${entry.title}\n\n${entry.markdown}`)
            .join('\n\n')
        : '',
    [book],
  )

  const downloadZip = useCallback(async () => {
    if (!book) return
    const zip = new JSZip()
    for (const entry of book.chapters) {
      const name = `${safeFilename(entry.title || 'chapter')}.md`
      zip.file(name, entry.markdown)
    }
    zip.file('book.txt', allText)
    const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/zip' })
    downloadBlob(blob, `${safeFilename(book.title || 'book')}-extracted.zip`)
  }, [allText, book])

  const downloadCover = useCallback(() => {
    if (!book?.cover) return
    const extension = book.cover.mediaType.split('/')[1] ?? 'png'
    const bytes = book.cover.data
    const blob = new Blob([bytes as BlobPart], { type: book.cover.mediaType })
    downloadBlob(blob, `${safeFilename(book.title || 'cover')}.${extension}`)
  }, [book])

  return (
    <ToolShell
      inputTitle="EPUB file"
      outputTitle="Contents"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={onFiles}
            accept=".epub,application/epub+zip"
            label="Drop an .epub file here"
            hint="or click to browse — EPUB 2 and EPUB 3 both work"
          />
          {file && <p className="hint">{file.name} · {formatBytes(file.size)}</p>}
          {busy && <p className="text-sm text-ink-600">Reading the book…</p>}
          {error && <ErrorState title="Could not read that book" message={error} />}
        </>
      }
      settings={
        book ? (
          <div className="card p-4">
            <StatRow>
              <StatBox label="Chapters" value={book.chapters.length} tone="yellow" />
              <StatBox label="Words" value={book.wordCount.toLocaleString()} tone="blue" />
              <StatBox label="Files in archive" value={book.files.length} tone="coral" />
              <StatBox label="Cover" value={book.cover ? 'Yes' : 'No'} tone="mint" />
            </StatRow>
          </div>
        ) : null
      }
      output={
        book ? (
          <>
            <div className="border-2 border-ink bg-card p-3">
              <h3 className="font-display text-lg font-bold leading-tight">{book.title || 'Untitled'}</h3>
              {book.author && <p className="text-sm text-ink-600">by {book.author}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {book.language && <span className="chip chip-blue">{book.language}</span>}
                {book.publisher && <span className="chip chip-yellow">{book.publisher}</span>}
                {book.date && <span className="chip chip-mint">{book.date}</span>}
              </div>
              {book.description && (
                <p className="mt-2 text-[13px] leading-relaxed">{book.description}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <DownloadButton
                value={allMarkdown}
                filename={`${safeFilename(book.title || 'book')}.md`}
                mime="text/markdown;charset=utf-8"
                label="Download all as Markdown"
                size="sm"
              />
              <DownloadButton
                value={allText}
                filename={`${safeFilename(book.title || 'book')}.txt`}
                mime="text/plain;charset=utf-8"
                label="Download all as text"
                size="sm"
              />
              <CopyButton value={allMarkdown} label="Copy all Markdown" size="sm" />
              <Button variant="secondary" size="sm" onClick={() => void downloadZip()}>
                Download chapters as ZIP
              </Button>
              {book.cover && (
                <Button variant="secondary" size="sm" onClick={downloadCover}>
                  Download the cover
                </Button>
              )}
            </div>

            <div className="border-2 border-ink bg-card">
              <div className="border-b-2 border-ink bg-accent-yellow px-3 py-1.5 font-display text-[11px] font-bold uppercase tracking-widest">
                Chapters
              </div>
              <ul className="divide-y-2 divide-ink-200">
                {book.chapters.map((entry, index) => (
                  <li key={`${entry.href}-${index}`}>
                    <button
                      type="button"
                      onClick={() => setSelected(index)}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-sm hover:bg-accent-yellow/30 ${
                        selected === index ? 'bg-accent-blue/25 font-bold' : ''
                      }`}
                    >
                      <span className="min-w-0 truncate">{entry.title}</span>
                      <span className="shrink-0 text-[11px] text-ink-400">
                        {countWords(entry.text)} words
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {chapter && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-display text-base font-bold">{chapter.title}</h4>
                  <DownloadButton
                    value={chapter.markdown}
                    filename={`${safeFilename(chapter.title)}.md`}
                    mime="text/markdown;charset=utf-8"
                    label="Download this chapter"
                    size="sm"
                  />
                  <CopyButton value={chapter.markdown} label="Copy chapter" size="sm" />
                </div>
                <pre className="output-area max-h-[420px] overflow-auto whitespace-pre-wrap break-words">
                  {chapter.text}
                </pre>
              </>
            )}
          </>
        ) : (
          <EmptyState
            title="No book opened"
            description="Drop an .epub file on the left to read its metadata, chapters and text."
          />
        )
      }
    />
  )
}
