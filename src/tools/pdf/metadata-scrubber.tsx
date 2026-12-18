import { useState } from 'react'
import { PDFDict, PDFHexString, PDFName, PDFString } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { formatBytes } from '@/utils/download'
import {
  DownloadResult,
  FileSummary,
  friendlyError,
  loadPdfDocument,
  Note,
  readFileBytes,
} from './lib/toolkit'

/**
 * Strip the identifying information out of a PDF.
 *
 * The document is read and written in the browser with `pdf-lib`; nothing is
 * uploaded.
 */

/** The document information entries this tool knows about. */
const ENTRIES = [
  { key: 'Title', label: 'Title' },
  { key: 'Author', label: 'Author' },
  { key: 'Subject', label: 'Subject' },
  { key: 'Keywords', label: 'Keywords' },
  { key: 'Creator', label: 'Creator' },
  { key: 'Producer', label: 'Producer' },
  { key: 'CreationDate', label: 'Creation date' },
  { key: 'ModDate', label: 'Modified date' },
] as const

type EntryKey = (typeof ENTRIES)[number]['key']

/** Read a value from the document information dictionary as plain text. */
function readValue(dict: PDFDict, key: string): string {
  const value = dict.get(PDFName.of(key))
  if (value instanceof PDFString || value instanceof PDFHexString) {
    return value.decodeText()
  }
  if (value === undefined) return ''
  return String(value)
}

export default function PdfMetadataScrubberTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [hasXmp, setHasXmp] = useState(false)
  const [selected, setSelected] = useState<EntryKey[]>([
    'Title',
    'Author',
    'Subject',
    'Keywords',
    'Creator',
    'Producer',
    'CreationDate',
    'ModDate',
  ])
  const [removeXmp, setRemoveXmp] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [removed, setRemoved] = useState<string[]>([])
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const accept = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    setResult(null)
    setRemoved([])
    try {
      const bytes = await readFileBytes(incoming)
      const doc = await loadPdfDocument(bytes)
      const info = doc.context.lookup(doc.context.trailerInfo.Info)
      const read: Record<string, string> = {}
      if (info instanceof PDFDict) {
        for (const entry of ENTRIES) {
          read[entry.key] = readValue(info, entry.key)
        }
      }
      setValues(read)
      setHasXmp(doc.catalog.get(PDFName.of('Metadata')) !== undefined)
      setFile({ name: incoming.name, size: incoming.size, bytes })
    } catch (caught) {
      setFile(null)
      setValues({})
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const scrub = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await loadPdfDocument(file.bytes)
      const info = doc.context.lookup(doc.context.trailerInfo.Info)
      const cleared: string[] = []

      if (info instanceof PDFDict) {
        for (const key of selected) {
          if (info.get(PDFName.of(key)) === undefined) continue
          info.delete(PDFName.of(key))
          cleared.push(key)
        }
      }

      if (removeXmp && doc.catalog.get(PDFName.of('Metadata')) !== undefined) {
        doc.catalog.delete(PDFName.of('Metadata'))
        cleared.push('Metadata')
      }

      const bytes = await doc.save()
      setRemoved(cleared)
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-clean.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not clean the metadata.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setValues({})
    setRemoved([])
    setResult(null)
    setError(null)
  }

  const toggle = (key: EntryKey) => {
    setSelected((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    )
  }

  const present = ENTRIES.filter((entry) => (values[entry.key] ?? '') !== '')

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF"
        outputTitle="Clean copy"
        inputAccent="coral"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="or click to browse — the file never leaves your browser"
              disabled={busy}
            />
            {file && <FileSummary name={file.name} size={file.size} onClear={reset} />}

            {present.length > 0 && (
              <div className="border-2 border-ink bg-card p-3">
                <p className="font-display text-[11px] font-bold uppercase tracking-widest">
                  What this file carries
                </p>
                <ul className="mt-2 flex flex-col gap-2">
                  {present.map((entry) => (
                    <li key={entry.key}>
                      <label className="flex cursor-pointer items-start gap-2">
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 accent-[#171717]"
                          checked={selected.includes(entry.key)}
                          onChange={() => toggle(entry.key)}
                        />
                        <span className="min-w-0">
                          <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                            {entry.label}
                          </span>
                          <span className="block break-words font-mono text-[12px]">
                            {values[entry.key]}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {hasXmp && (
              <label className="flex cursor-pointer items-start gap-2 border-2 border-ink bg-accent-yellow/30 p-3">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-[#171717]"
                  checked={removeXmp}
                  onChange={(event) => setRemoveXmp(event.target.checked)}
                />
                <span className="text-sm text-ink">
                  <span className="font-display text-[10px] font-bold uppercase tracking-widest">
                    Extended metadata (XMP)
                  </span>
                  <span className="block text-[12px] leading-relaxed">
                    This file carries an XMP packet, which often repeats the same details in a
                    second place. Tick to remove it as well.
                  </span>
                </span>
              </label>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => void scrub()}
                disabled={busy || !file || selected.length === 0}
              >
                {busy ? 'Working…' : 'Strip metadata and download'}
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
              <StatBox label="Entries found" value={present.length} tone="yellow" />
              <StatBox label="Selected" value={selected.length} tone="blue" />
              <StatBox label="Removed" value={removed.length} tone="coral" />
              <StatBox
                label="New file"
                value={result ? formatBytes(result.blob.size) : '—'}
                tone="mint"
              />
            </StatRow>

            {result ? (
              <>
                <DownloadResult
                  blob={result.blob}
                  filename={result.name}
                  label="Download clean PDF"
                />
                <p className="font-mono text-[11px] text-ink-600">{result.name}</p>
                {removed.length > 0 && (
                  <p className="font-mono text-[11px] text-ink-600">
                    Removed: {removed.join(', ')}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-ink-600">
                Load a PDF to see what it says about itself.
              </p>
            )}

            {file && present.length === 0 && !hasXmp && (
              <Note tone="warn">
                This PDF does not carry any document information to strip.
              </Note>
            )}

            <Note>
              This removes the information stored in the document properties. It cannot see
              anything written into the page itself — a name typed into the body of a letter
              is page content, not metadata.
            </Note>
          </>
        }
      />
    </div>
  )
}
