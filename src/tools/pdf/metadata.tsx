import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, readFileBytes } from './lib/toolkit'

interface PdfMetadata {
  title: string
  author: string
  subject: string
  keywords: string
  creator: string
  producer: string
  creationDate: string
  modificationDate: string
  pages: number
  pageSize: string
  encrypted: boolean
  version: string
}

function readVersion(bytes: Uint8Array): string {
  const head = new TextDecoder('latin1').decode(bytes.slice(0, 12))
  const match = /%PDF-(\d+\.\d+)/.exec(head)
  return match ? `PDF ${match[1]}` : 'PDF'
}

function formatDate(value: Date | undefined): string {
  if (!value) return '—'
  const pad = (input: number) => String(input).padStart(2, '0')
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ${pad(
    value.getHours(),
  )}:${pad(value.getMinutes())}`
}

export default function PdfMetadataTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [meta, setMeta] = useState<PdfMetadata | null>(null)
  const [draft, setDraft] = useState({ title: '', author: '', subject: '', keywords: '' })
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
      const doc = await PDFDocument.load(bytes, {
        ignoreEncryption: true,
        updateMetadata: false,
        throwOnInvalidObject: false,
      })
      const pages = doc.getPageCount()
      const first = doc.getPage(0)
      const pageSize = first
        ? `${Math.round(first.getWidth() * 100) / 100} × ${
            Math.round(first.getHeight() * 100) / 100
          } pt`
        : '—'
      const title = doc.getTitle() ?? ''
      const author = doc.getAuthor() ?? ''
      const subject = doc.getSubject() ?? ''
      const keywords = doc.getKeywords() ?? ''
      setMeta({
        title,
        author,
        subject,
        keywords,
        creator: doc.getCreator() ?? '',
        producer: doc.getProducer() ?? '',
        creationDate: formatDate(doc.getCreationDate()),
        modificationDate: formatDate(doc.getModificationDate()),
        pages,
        pageSize,
        encrypted: doc.isEncrypted,
        version: readVersion(bytes),
      })
      setDraft({ title, author, subject, keywords })
      setFile({ name: incoming.name, size: incoming.size, bytes })
    } catch (caught) {
      setFile(null)
      setMeta(null)
      setError(friendlyError(caught, 'Could not read the metadata of that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(file.bytes, {
        ignoreEncryption: true,
        updateMetadata: false,
      })
      doc.setTitle(draft.title)
      doc.setAuthor(draft.author)
      doc.setSubject(draft.subject)
      doc.setKeywords(
        draft.keywords
          .split(',')
          .map((keyword) => keyword.trim())
          .filter(Boolean),
      )
      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-metadata.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not save the metadata.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setMeta(null)
    setResult(null)
    setError(null)
  }

  const readOnlyRow = (label: string, value: string) => (
    <div className="flex items-start justify-between gap-3 border-b border-ink-200 py-1 last:border-b-0">
      <span className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
        {label}
      </span>
      <span className="min-w-0 flex-1 break-words text-right font-mono text-[12px]">
        {value || '—'}
      </span>
    </div>
  )

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF metadata"
        outputTitle="Document properties"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="Read the document properties, or edit them and save a copy."
              disabled={busy}
            />
            {file && (
              <div className="flex items-center justify-between gap-3 border-2 border-ink bg-accent-mint/40 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold">{file.name}</p>
                  <p className="font-mono text-[11px] text-ink-600">{formatBytes(file.size)}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={reset}>
                  Remove
                </Button>
              </div>
            )}
            {meta && !meta.encrypted && (
              <div className="flex flex-col gap-3">
                <div className="min-w-0">
                  <label className="label" htmlFor="meta-title">
                    Title
                  </label>
                  <input
                    id="meta-title"
                    type="text"
                    className="input"
                    value={draft.title}
                    onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                  />
                </div>
                <div className="min-w-0">
                  <label className="label" htmlFor="meta-author">
                    Author
                  </label>
                  <input
                    id="meta-author"
                    type="text"
                    className="input"
                    value={draft.author}
                    onChange={(event) => setDraft({ ...draft, author: event.target.value })}
                  />
                </div>
                <div className="min-w-0">
                  <label className="label" htmlFor="meta-subject">
                    Subject
                  </label>
                  <input
                    id="meta-subject"
                    type="text"
                    className="input"
                    value={draft.subject}
                    onChange={(event) => setDraft({ ...draft, subject: event.target.value })}
                  />
                </div>
                <div className="min-w-0">
                  <label className="label" htmlFor="meta-keywords">
                    Keywords
                  </label>
                  <input
                    id="meta-keywords"
                    type="text"
                    className="input"
                    value={draft.keywords}
                    onChange={(event) => setDraft({ ...draft, keywords: event.target.value })}
                  />
                  <p className="hint mt-1">Separate keywords with commas.</p>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => void save()}
                disabled={busy || !file || !meta || meta.encrypted}
              >
                {busy ? 'Saving…' : 'Save metadata'}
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
              <StatBox label="Pages" value={meta?.pages ?? 0} tone="yellow" />
              <StatBox label="Page size" value={meta?.pageSize ?? '—'} tone="blue" />
              <StatBox label="Format" value={meta?.version ?? '—'} />
            </StatRow>
            {meta ? (
              <div className="flex flex-col gap-3">
                {meta.encrypted && (
                  <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-xs leading-relaxed">
                    This PDF is encrypted. Its property strings are encrypted along with the rest of
                    the file, so they cannot be read or edited here — remove the password first.
                  </p>
                )}
                <div className="flex flex-col">
                  {readOnlyRow('Title', meta.title)}
                  {readOnlyRow('Author', meta.author)}
                  {readOnlyRow('Subject', meta.subject)}
                  {readOnlyRow('Keywords', meta.keywords)}
                  {readOnlyRow('Creator', meta.creator)}
                  {readOnlyRow('Producer', meta.producer)}
                  {readOnlyRow('Created', meta.creationDate)}
                  {readOnlyRow('Modified', meta.modificationDate)}
                  {readOnlyRow('File size', formatBytes(file?.size ?? 0))}
                  {readOnlyRow('Encrypted', meta.encrypted ? 'Yes' : 'No')}
                </div>
                {result && (
                  <>
                    <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                      Download updated PDF
                    </Button>
                    <p className="font-mono text-[11px] text-ink-600">
                      {result.name} · {formatBytes(result.blob.size)}
                    </p>
                  </>
                )}
                <p className="text-xs leading-relaxed text-ink-600">
                  Saving writes a new copy with the edited title, author, subject and keywords. The
                  creator, producer and dates are shown as they are stored in the file.
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Load a PDF to read its document properties.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
