import { useMemo, useState } from 'react'
import { PDFDocument, PDFName, PDFString, rgb, StandardFonts } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { downloadBlob } from '@/utils/download'
import { friendlyError, Note } from './lib/toolkit'
import { PAGE_SIZE_PRESETS } from './lib/page-sizes'

/**
 * Build a fillable PDF form from scratch.
 *
 * The PDF is assembled in the browser with `pdf-lib` and downloaded directly —
 * nothing is uploaded.
 */

type FieldType = 'text' | 'checkbox' | 'dropdown' | 'radio'

interface DraftField {
  id: string
  label: string
  type: FieldType
  /** Comma separated choices, for dropdowns and radio groups. */
  options: string
  required: boolean
}

const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Text box' },
  { value: 'checkbox', label: 'Tick box' },
  { value: 'dropdown', label: 'Drop-down list' },
  { value: 'radio', label: 'Radio buttons' },
]

const MARGIN = 50
const ROW_HEIGHT = 42
const FIELD_WIDTH = 240

let counter = 0

/** A fresh, empty field row. */
function blankField(): DraftField {
  counter += 1
  return {
    id: `field-${counter}`,
    label: '',
    type: 'text',
    options: '',
    required: false,
  }
}

/** Turn a label into a field name that a PDF reader will accept. */
function fieldName(label: string, index: number, used: Set<string>): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || `field_${index + 1}`
  let name = base
  let suffix = 2
  while (used.has(name)) {
    name = `${base}_${suffix}`
    suffix += 1
  }
  used.add(name)
  return name
}

/** Split the comma separated choices into a clean list. */
function splitOptions(value: string): string[] {
  return value
    .split(',')
    .map((option) => option.trim())
    .filter(Boolean)
}

export default function PdfFormCreatorTool({ tool }: ToolComponentProps) {
  const [title, setTitle] = useState('Application form')
  const [heading, setHeading] = useState('Please complete every field below.')
  const [sizeId, setSizeId] = useState('a4')
  const [fields, setFields] = useState<DraftField[]>([blankField(), blankField()])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const size = useMemo(
    () => PAGE_SIZE_PRESETS.find((preset) => preset.id === sizeId) ?? PAGE_SIZE_PRESETS[0],
    [sizeId],
  )

  const named = useMemo(() => {
    const used = new Set<string>()
    return fields.map((field, index) => ({
      field,
      name: fieldName(field.label, index, used),
      choices: splitOptions(field.options),
    }))
  }, [fields])

  const build = async () => {
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.create()
      const font = await doc.embedFont(StandardFonts.Helvetica)
      const bold = await doc.embedFont(StandardFonts.HelveticaBold)
      const form = doc.getForm()

      let page = doc.addPage([size.width, size.height])
      let y = size.height - MARGIN

      page.drawText(title || 'Form', {
        x: MARGIN,
        y,
        size: 20,
        font: bold,
        color: rgb(0.09, 0.09, 0.09),
      })
      y -= 28

      if (heading) {
        page.drawText(heading, { x: MARGIN, y, size: 11, font })
        y -= 30
      }

      for (const { field, name, choices } of named) {
        if (y < MARGIN + ROW_HEIGHT) {
          page = doc.addPage([size.width, size.height])
          y = size.height - MARGIN
        }

        const label = field.label || name
        page.drawText(label, { x: MARGIN, y, size: 11, font })
        if (field.required) {
          const width = font.widthOfTextAtSize(label, 11)
          page.drawText('*', { x: MARGIN + width + 2, y, size: 11, font, color: rgb(0.8, 0.2, 0.15) })
        }

        const boxX = MARGIN + 190
        if (field.type === 'text') {
          const textField = form.createTextField(name)
          textField.addToPage(page, {
            x: boxX,
            y: y - 3,
            width: FIELD_WIDTH,
            height: 20,
            font,
            borderWidth: 1,
            borderColor: rgb(0.09, 0.09, 0.09),
          })
          if (field.required) textField.enableRequired()
        } else if (field.type === 'checkbox') {
          const box = form.createCheckBox(name)
          box.addToPage(page, {
            x: boxX,
            y: y - 1,
            width: 16,
            height: 16,
            borderWidth: 1,
            borderColor: rgb(0.09, 0.09, 0.09),
          })
        } else if (field.type === 'dropdown') {
          const dropdown = form.createDropdown(name)
          dropdown.setOptions(choices.length > 0 ? choices : ['Choose…'])
          dropdown.addToPage(page, {
            x: boxX,
            y: y - 3,
            width: FIELD_WIDTH,
            height: 20,
            font,
            borderWidth: 1,
            borderColor: rgb(0.09, 0.09, 0.09),
          })
        } else if (choices.length > 0) {
          const radio = form.createRadioGroup(name)
          choices.forEach((choice, index) => {
            radio.addOptionToPage(choice, page, {
              x: boxX + index * 120,
              y: y - 1,
              width: 14,
              height: 14,
              borderWidth: 1,
              borderColor: rgb(0.09, 0.09, 0.09),
            })
          })
          // The radio group has no way of listing its own choices, so the
          // /Opt entry is written directly.
          radio.acroField.dict.set(
            PDFName.of('Opt'),
            doc.context.obj(choices.map((choice) => PDFString.of(choice))),
          )
        }

        y -= ROW_HEIGHT
      }

      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${(title || 'form').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'form'}.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not build the form.'))
    } finally {
      setBusy(false)
    }
  }

  const update = (id: string, patch: Partial<DraftField>) => {
    setFields((current) =>
      current.map((field) => (field.id === id ? { ...field, ...patch } : field)),
    )
  }

  const remove = (id: string) => {
    setFields((current) => current.filter((field) => field.id !== id))
  }

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="Form design"
        outputTitle="Your PDF"
        inputAccent="blue"
        outputAccent="yellow"
        settings={
          <div className="card-brutal grid gap-3 p-4 sm:grid-cols-3">
            <div className="min-w-0">
              <label className="label" htmlFor="formcreator-title">
                Form title
              </label>
              <input
                id="formcreator-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="formcreator-size">
                Page size
              </label>
              <select
                id="formcreator-size"
                className="select"
                value={sizeId}
                onChange={(event) => setSizeId(event.target.value)}
              >
                {PAGE_SIZE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label} — {preset.description}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="formcreator-heading">
                Intro line
              </label>
              <input
                id="formcreator-heading"
                className="input"
                value={heading}
                onChange={(event) => setHeading(event.target.value)}
              />
            </div>
          </div>
        }
        input={
          <>
            <div className="flex flex-col gap-3">
              {named.map(({ field, name, choices }, index) => (
                <div key={field.id} className="border-2 border-ink bg-card p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="border-2 border-ink bg-accent-blue px-1.5 font-mono text-[10px] font-bold uppercase tracking-widest">
                      {name}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => remove(field.id)}
                      aria-label={`Remove field ${index + 1}`}
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <div className="min-w-0">
                      <label className="label" htmlFor={`${field.id}-label`}>
                        Label
                      </label>
                      <input
                        id={`${field.id}-label`}
                        className="input"
                        value={field.label}
                        placeholder="Full name"
                        onChange={(event) => update(field.id, { label: event.target.value })}
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="label" htmlFor={`${field.id}-type`}>
                        Kind of field
                      </label>
                      <select
                        id={`${field.id}-type`}
                        className="select"
                        value={field.type}
                        onChange={(event) =>
                          update(field.id, { type: event.target.value as FieldType })
                        }
                      >
                        {FIELD_TYPES.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {(field.type === 'dropdown' || field.type === 'radio') && (
                    <div className="mt-3">
                      <label className="label" htmlFor={`${field.id}-options`}>
                        Choices
                      </label>
                      <input
                        id={`${field.id}-options`}
                        className="input"
                        value={field.options}
                        placeholder="Yes, No, Not sure"
                        onChange={(event) => update(field.id, { options: event.target.value })}
                      />
                      <p className="hint mt-1">Separate the choices with commas.</p>
                    </div>
                  )}
                  <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#171717]"
                      checked={field.required}
                      onChange={(event) => update(field.id, { required: event.target.checked })}
                    />
                    Mark as required
                  </label>
                  {field.type === 'radio' && choices.length === 0 && (
                    <p className="mt-2 border-2 border-ink bg-accent-yellow/40 px-2 py-1 text-[12px]">
                      A radio group needs at least one choice, so add some below.
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setFields((c) => [...c, blankField()])}>
                Add field
              </Button>
              <Button
                variant="primary"
                onClick={() => void build()}
                disabled={busy || fields.length === 0}
              >
                {busy ? 'Building…' : 'Build PDF'}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setFields([blankField(), blankField()])
                  setTitle('Application form')
                  setHeading('Please complete every field below.')
                  setResult(null)
                }}
                disabled={busy}
              >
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
              <StatBox label="Fields" value={named.length} tone="blue" />
              <StatBox
                label="Required"
                value={named.filter(({ field }) => field.required).length}
                tone="yellow"
              />
              <StatBox label="Page size" value={size.label} tone="mint" />
              <StatBox label="Status" value={result ? 'Ready' : 'Draft'} />
            </StatRow>

            {result ? (
              <>
                <Button
                  variant="primary"
                  onClick={() => downloadBlob(result.blob, result.name)}
                >
                  Download the form
                </Button>
                <p className="font-mono text-[11px] text-ink-600">{result.name}</p>
              </>
            ) : (
              <EmptyState
                title="Nothing built yet"
                description="Add your fields on the left, then press Build PDF."
              />
            )}

            <Note>
              The PDF is written in this browser tab — no server, no upload. The fields are
              standard AcroForm fields, so they can be filled in by any PDF reader.
            </Note>
          </>
        }
      />
    </div>
  )
}
