import { useCallback, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, loadImageFile, readFileAsArrayBuffer, safeFilename } from '@/utils/download'
import {
  buildEpub,
  countWords,
  parseManuscript,
  splitChapters,
  type EpubBuildResult,
  type EpubCover,
} from './epub-lib'
import { OptionSelect, ResetButton } from './shared'

/**
 * EPUB Maker — turns a manuscript into a real EPUB 3 file.
 *
 * The book is written as a ZIP archive in the browser: the uncompressed
 * `mimetype` marker comes first, then the container, the package document,
 * a navigation document, a NCX table of contents, a stylesheet and one XHTML
 * file per chapter. Nothing is uploaded.
 */

/** The media type for each cover image extension we accept. */
const COVER_TYPES: Record<string, { mediaType: string; extension: string }> = {
  jpg: { mediaType: 'image/jpeg', extension: 'jpg' },
  jpeg: { mediaType: 'image/jpeg', extension: 'jpg' },
  png: { mediaType: 'image/png', extension: 'png' },
  gif: { mediaType: 'image/gif', extension: 'gif' },
  webp: { mediaType: 'image/webp', extension: 'webp' },
}

const SAMPLE = `## The First Chapter

It was a bright cold day in April, and the clocks were striking thirteen.

- A bullet point
- Another one

## The Second Chapter

> A quote from somebody important.

1. First step
2. Second step
`

export default function EpubMakerTool(_props: ToolComponentProps) {
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [language, setLanguage] = useState('en')
  const [publisher, setPublisher] = useState('')
  const [description, setDescription] = useState('')
  const [manuscript, setManuscript] = useState('')
  const [cover, setCover] = useState<EpubCover | null>(null)
  const [coverName, setCoverName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<EpubBuildResult | null>(null)

  const chapters = useMemo(() => splitChapters(manuscript, 'Chapter 1'), [manuscript])
  const wordCount = useMemo(
    () =>
      chapters.reduce(
        (total, chapter) => total + countWords(parseManuscript(chapter.body).map((b) => b.text).join(' ')),
        0,
      ),
    [chapters],
  )

  const onCover = useCallback(async (files: File[]) => {
    const file = files[0]
    if (!file) return
    const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
    const type = COVER_TYPES[extension]
    if (!type) {
      setError('The cover has to be a JPEG, PNG, GIF or WebP image.')
      return
    }
    try {
      const bytes = new Uint8Array(await readFileAsArrayBuffer(file))
      // The dimensions are only used for the summary, so a failure here is
      // not worth reporting — the image itself is what gets written.
      let width: number | undefined
      let height: number | undefined
      try {
        const image = await loadImageFile(file)
        width = image.naturalWidth
        height = image.naturalHeight
      } catch {
        width = undefined
        height = undefined
      }
      setCover({ data: bytes, mediaType: type.mediaType, extension: type.extension, width, height })
      setCoverName(file.name)
      setError(null)
    } catch {
      setError('That cover image could not be read.')
    }
  }, [])

  const build = useCallback(async () => {
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const built = await buildEpub({
        title,
        author,
        language,
        publisher,
        description,
        manuscript,
        cover,
      })
      setResult(built)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The book could not be built.')
    } finally {
      setBusy(false)
    }
  }, [author, cover, description, language, manuscript, publisher, title])

  const download = useCallback(() => {
    if (!result) return
    downloadBlob(result.blob, `${safeFilename(title || 'book')}.epub`)
  }, [result, title])

  const reset = useCallback(() => {
    setTitle('')
    setAuthor('')
    setLanguage('en')
    setPublisher('')
    setDescription('')
    setManuscript('')
    setCover(null)
    setCoverName('')
    setResult(null)
    setError(null)
  }, [])

  return (
    <ToolShell
      inputTitle="The book"
      outputTitle="EPUB file"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="epub-title">
                Title
              </label>
              <input
                id="epub-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="The Book"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="epub-author">
                Author
              </label>
              <input
                id="epub-author"
                className="input"
                value={author}
                onChange={(event) => setAuthor(event.target.value)}
                placeholder="Your name"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="epub-publisher">
                Publisher <span className="font-normal text-ink-400">(optional)</span>
              </label>
              <input
                id="epub-publisher"
                className="input"
                value={publisher}
                onChange={(event) => setPublisher(event.target.value)}
                placeholder="Self published"
              />
            </div>
            <OptionSelect
              id="epub-language"
              label="Language"
              value={language}
              onChange={setLanguage}
              options={[
                { value: 'en', label: 'English' },
                { value: 'es', label: 'Spanish' },
                { value: 'fr', label: 'French' },
                { value: 'de', label: 'German' },
                { value: 'it', label: 'Italian' },
                { value: 'pt', label: 'Portuguese' },
                { value: 'nl', label: 'Dutch' },
                { value: 'sv', label: 'Swedish' },
                { value: 'pl', label: 'Polish' },
                { value: 'ru', label: 'Russian' },
                { value: 'ja', label: 'Japanese' },
                { value: 'zh', label: 'Chinese' },
              ]}
            />
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="epub-description">
              Description <span className="font-normal text-ink-400">(optional)</span>
            </label>
            <input
              id="epub-description"
              className="input"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="A one-line summary shown by e-readers"
            />
          </div>

          <ToolTextArea
            id="epub-manuscript"
            label="Manuscript"
            value={manuscript}
            onChange={setManuscript}
            rows={16}
            placeholder={SAMPLE}
            hint="A line starting with '## ' starts a new chapter. Headings, lists, quotes, code and rules are converted."
          />

          <div>
            <span className="label">Cover image</span>
            {cover ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip chip-mint">{coverName}</span>
                {cover.width ? (
                  <span className="chip chip-blue">
                    {cover.width} × {cover.height}
                  </span>
                ) : null}
                <Button
                  variant="secondary"
                  onClick={() => {
                    setCover(null)
                    setCoverName('')
                  }}
                >
                  Remove cover
                </Button>
              </div>
            ) : (
              <FileDrop
                onFiles={(files) => void onCover(files)}
                accept="image/jpeg,image/png,image/gif,image/webp,.jpg,.jpeg,.png,.gif,.webp"
                label="Drop a cover image here"
                hint="or click to browse — JPEG, PNG, GIF or WebP"
              />
            )}
          </div>

          <ResetButton onClick={reset} />
        </>
      }
      settings={
        <div className="card flex flex-wrap items-center gap-4 p-4">
          <StatRow>
            <StatBox label="Chapters" value={chapters.length} tone="yellow" />
            <StatBox label="Words" value={wordCount.toLocaleString()} tone="blue" />
            <StatBox label="Cover" value={cover ? 'Yes' : 'No'} tone="coral" />
          </StatRow>
          <Button variant="primary" onClick={() => void build()} disabled={busy || !manuscript.trim()}>
            {busy ? 'Building…' : 'Build the EPUB'}
          </Button>
        </div>
      }
      output={
        <>
          {error && <ErrorState title="Could not build the book" message={error} />}
          {result ? (
            <>
              <StatRow>
                <StatBox label="File size" value={`${(result.blob.size / 1024).toFixed(1)} KB`} tone="mint" />
                <StatBox label="Chapters" value={result.chapters.length} tone="yellow" />
                <StatBox label="Files in archive" value={result.fileCount} tone="blue" />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" onClick={download}>
                  Download the .epub
                </Button>
              </div>

              <p
                className={`border-2 border-ink px-3 py-2 text-[12px] leading-relaxed ${
                  result.mimetypeIsFirstAndStored ? 'bg-accent-mint/30' : 'bg-accent-coral/30'
                }`}
              >
                {result.mimetypeIsFirstAndStored
                  ? 'Checked: the archive starts with an uncompressed mimetype entry, as the EPUB specification requires.'
                  : 'Warning: the mimetype entry is not first or is compressed. Some readers will refuse to open this file.'}
              </p>

              <div className="border-2 border-ink bg-card">
                <div className="border-b-2 border-ink bg-accent-blue px-3 py-1.5 font-display text-[11px] font-bold uppercase tracking-widest">
                  Chapters
                </div>
                <ol className="divide-y-2 divide-ink-200">
                  {result.chapters.map((name, index) => (
                    <li key={`${name}-${index}`} className="px-3 py-1.5 text-sm">
                      <span className="font-display font-bold text-ink-400">{index + 1}.</span> {name}
                    </li>
                  ))}
                </ol>
              </div>

              <p className="hint">
                The file is written in the browser as a ZIP archive with the standard EPUB 3 layout. It
                opens in Apple Books, Kobo, Calibre, Thorium, Readerly and most other readers.
              </p>
            </>
          ) : (
            <EmptyState
              title="No book built yet"
              description="Write or paste your manuscript on the left, then build the EPUB file."
            />
          )}
        </>
      }
    />
  )
}
