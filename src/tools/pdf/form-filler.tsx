import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import { applyFieldValues, describeFields, type PdfFieldInfo } from './lib/form-fields'
import {
  DownloadResult,
  FileSummary,
  friendlyError,
  loadPdfDocument,
  Note,
  readFileBytes,
} from './lib/toolkit'

/**
 * Fill in the form fields of a PDF and download the filled copy.
 *
 * The document is read and written in the browser with `pdf-lib`; nothing is
 * uploaded and no service is contacted.
 */

/** The control that matches one field. */
function FieldControl({
  field,
  value,
  onChange,
}: {
  field: PdfFieldInfo
  value: string
  onChange: (value: string) => void
}) {
  if (field.readOnly) {
    return (
      <span className="border-2 border-ink bg-accent-yellow/40 px-2 py-1 font-mono text-[11px]">
        read-only
      </span>
    )
  }

  if (field.type === 'CheckBox') {
    return (
      <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          className="h-4 w-4 accent-[#171717]"
          checked={value === 'true'}
          onChange={(event) => onChange(event.target.checked ? 'true' : 'false')}
        />
        <span>Ticked</span>
      </label>
    )
  }

  if (field.options.length > 0) {
    return (
      <select
        className="select"
        value={value}
        aria-label={`Value for ${field.name}`}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">— not set —</option>
        {field.options.map((option, index) => (
          <option key={`${option}-${index}`} value={option}>
            {option}
          </option>
        ))}
      </select>
    )
  }

  return (
    <input
      type="text"
      className="input"
      value={value}
      aria-label={`Value for ${field.name}`}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

export default function PdfFormFillerTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [fields, setFields] = useState<PdfFieldInfo[]>([])
  const [values, setValues] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [problems, setProblems] = useState<string[]>([])
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const accept = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    setResult(null)
    setProblems([])
    try {
      const bytes = await readFileBytes(incoming)
      const doc = await loadPdfDocument(bytes)
      const found = describeFields(doc)
      setFields(found)
      setValues(
        Object.fromEntries(found.map((field) => [field.name, field.value])),
      )
      setFile({ name: incoming.name, size: incoming.size, bytes })
    } catch (caught) {
      setFile(null)
      setFields([])
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const fill = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    setProblems([])
    try {
      const doc = await loadPdfDocument(file.bytes)
      const found = applyFieldValues(doc, values)
      try {
        doc.getForm().updateFieldAppearances()
      } catch {
        // Some documents carry fonts that cannot be used to draw a new
        // appearance. The values are still written to the file.
      }
      const bytes = await doc.save()
      setProblems(found)
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-filled.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not fill the form.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setFields([])
    setValues({})
    setResult(null)
    setProblems([])
    setError(null)
  }

  const editable = fields.filter((field) => !field.readOnly).length

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF form"
        outputTitle="Filled copy"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF with a form here"
              hint="or click to browse — the file never leaves your browser"
              disabled={busy}
            />
            {file && (
              <FileSummary name={file.name} size={file.size} onClear={reset} />
            )}

            {fields.length > 0 && (
              <div className="flex flex-col gap-3">
                {fields.map((field) => (
                  <div key={field.name} className="border-2 border-ink bg-card p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-mono text-[12px] font-bold break-all">{field.name}</p>
                      <span className="border-2 border-ink bg-accent-blue px-1.5 font-display text-[10px] font-bold uppercase tracking-widest">
                        {field.type}
                        {field.page > 0 ? ` · p${field.page}` : ''}
                      </span>
                    </div>
                    <div className="mt-2">
                      <FieldControl
                        field={field}
                        value={values[field.name] ?? ''}
                        onChange={(next) =>
                          setValues((current) => ({ ...current, [field.name]: next }))
                        }
                      />
                    </div>
                    {field.required && (
                      <p className="mt-1 font-display text-[10px] font-bold uppercase tracking-widest text-coral">
                        Required
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => void fill()}
                disabled={busy || !file || fields.length === 0}
              >
                {busy ? 'Working…' : 'Fill and download'}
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
              <StatBox label="Fields" value={fields.length} tone="yellow" />
              <StatBox label="Editable" value={editable} tone="blue" />
              <StatBox
                label="Required"
                value={fields.filter((field) => field.required).length}
                tone="coral"
              />
              <StatBox
                label="Filled in"
                value={Object.values(values).filter((value) => value !== '').length}
                tone="mint"
              />
            </StatRow>

            {result ? (
              <>
                <DownloadResult blob={result.blob} filename={result.name} label="Download filled PDF" />
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
                {problems.length > 0 && (
                  <div className="border-2 border-ink bg-accent-coral/25 p-3">
                    <p className="font-display text-[11px] font-bold uppercase tracking-widest">
                      Some fields were left alone
                    </p>
                    <ul className="mt-1 list-disc pl-5 text-[13px] leading-relaxed">
                      {problems.map((problem) => (
                        <li key={problem}>{problem}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-ink-600">
                Load a PDF with form fields to see them listed here.
              </p>
            )}

            {file && fields.length === 0 && (
              <Note tone="warn">
                No form fields were found in this PDF. It may be a flat document — one with
                the answers printed on it rather than interactive fields.
              </Note>
            )}

            <Note>
              The document is opened and written inside this browser tab. Nothing is uploaded,
              and the copy you download is a new file — the original is left alone.
            </Note>
          </>
        }
      />
    </div>
  )
}
