import { PDFDocument, EncryptedPDFError } from 'pdf-lib'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { downloadBlob, formatBytes } from '@/utils/download'
import { PAGE_SIZE_PRESETS } from './page-sizes'

/**
 * Read a file into a byte array.
 *
 * `Blob.arrayBuffer()` is used when it is available and `FileReader` is used
 * as a fallback, because older Safari builds (and some test environments) do
 * not implement it.
 */
export function readFileBytes(file: File): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') {
    return file.arrayBuffer().then((buffer) => new Uint8Array(buffer))
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result
      if (result instanceof ArrayBuffer) resolve(new Uint8Array(result))
      else reject(new Error('Could not read the file contents.'))
    }
    reader.onerror = () => reject(new Error('Could not read the file contents.'))
    reader.readAsArrayBuffer(file)
  })
}

/**
 * Load a PDF, turning the low level pdf-lib errors into messages a person can
 * act on.
 */
export async function loadPdfDocument(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, {
      ignoreEncryption: false,
      updateMetadata: false,
      throwOnInvalidObject: false,
    })
  } catch (error) {
    if (error instanceof EncryptedPDFError) {
      throw new Error(
        'This PDF is password protected. OpenKit cannot open encrypted PDFs — remove the password first.',
      )
    }
    throw new Error(
      'This file could not be read as a PDF. It may be corrupt, or it may not be a PDF at all.',
    )
  }
}

/**
 * A short, human readable message for any thrown value.
 *
 * Internal JavaScript errors ("x is not a function", "Cannot read properties
 * of undefined") are replaced with the fallback so the UI never shows a raw
 * engine message.
 */
export function friendlyError(error: unknown, fallback = 'Something went wrong.'): string {
  const internal = /is not a function|is not defined|Cannot read propert|Cannot convert|undefined is not|of null/i
  if (error instanceof Error && error.message && !internal.test(error.message)) {
    return error.message
  }
  if (typeof error === 'string' && error && !internal.test(error)) return error
  return fallback
}

/** A file ready to be processed. */
export interface LoadedFile {
  file: File
  bytes: Uint8Array
}

/** Name and size of the file currently loaded into a tool. */
export function FileSummary({
  name,
  size,
  onClear,
  clearLabel = 'Remove file',
}: {
  name: string
  size?: number
  onClear: () => void
  clearLabel?: string
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-2 border-ink bg-accent-mint/40 px-3 py-2">
      <div className="min-w-0">
        <p className="truncate font-display text-sm font-bold">{name}</p>
        {typeof size === 'number' && (
          <p className="font-mono text-[11px] text-ink-600">{formatBytes(size)}</p>
        )}
      </div>
      <Button size="sm" variant="ghost" onClick={onClear} aria-label={clearLabel}>
        {clearLabel}
      </Button>
    </div>
  )
}

/** A download button for a produced file. */
export function DownloadResult({
  blob,
  filename,
  label = 'Download',
  disabled,
}: {
  blob: Blob | null
  filename: string
  label?: string
  disabled?: boolean
}) {
  return (
    <Button
      variant="primary"
      onClick={() => {
        if (blob) downloadBlob(blob, filename)
      }}
      disabled={disabled || !blob}
    >
      {label}
    </Button>
  )
}

/** Small helper for a labelled number input. */
export function NumberField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  hint,
}: {
  id: string
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        className="input"
        value={Number.isFinite(value) ? value : ''}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          const next = Number(event.target.value)
          if (!Number.isNaN(next)) onChange(next)
        }}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** Small helper for a labelled select. */
export function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  hint,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="select" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** Small helper for a labelled checkbox. */
export function CheckField({
  id,
  label,
  checked,
  onChange,
  hint,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <label className="flex items-start gap-2 font-display text-xs font-bold uppercase tracking-wider">
        <input
          id={id}
          type="checkbox"
          className="mt-0.5 h-4 w-4 accent-[#171717]"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>{label}</span>
      </label>
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A note rendered inside a panel. */
export function Note({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'warn' }) {
  return (
    <p
      className={
        tone === 'warn'
          ? 'border-2 border-ink bg-accent-yellow/50 px-3 py-2 text-xs leading-relaxed'
          : 'text-xs leading-relaxed text-ink-600'
      }
    >
      {children}
    </p>
  )
}

/** Standard page sizes in PDF points, shared with the page-size converter. */
export const PAGE_SIZES: Record<string, { width: number; height: number; label: string }> =
  Object.fromEntries(
    PAGE_SIZE_PRESETS.map((size) => [
      size.id,
      { width: size.width, height: size.height, label: size.label },
    ]),
  )

/** Format a number of bytes for display. */
export { formatBytes }

/** Where a stamp or signature is pinned on a page. */
export type Anchor =
  | 'centre'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'top-centre'
  | 'bottom-centre'

/**
 * Work out where to place a box of `boxWidth` × `boxHeight` that is rotated by
 * `rotation` degrees so the rotated box lands on the requested anchor.
 *
 * PDF drawing operators rotate around the origin (the bottom left corner of
 * the box), so the origin is offset to keep the visual centre on the anchor.
 */
export function placeBox(
  pageWidth: number,
  pageHeight: number,
  boxWidth: number,
  boxHeight: number,
  rotation: number,
  anchor: Anchor,
  margin: number,
): { x: number; y: number } {
  const radians = (rotation * Math.PI) / 180
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  const rotatedWidth = Math.abs(boxWidth * cos) + Math.abs(boxHeight * sin)
  const rotatedHeight = Math.abs(boxWidth * sin) + Math.abs(boxHeight * cos)

  let centreX = pageWidth / 2
  let centreY = pageHeight / 2
  if (anchor === 'top-left') {
    centreX = margin + rotatedWidth / 2
    centreY = pageHeight - margin - rotatedHeight / 2
  } else if (anchor === 'top-right') {
    centreX = pageWidth - margin - rotatedWidth / 2
    centreY = pageHeight - margin - rotatedHeight / 2
  } else if (anchor === 'bottom-left') {
    centreX = margin + rotatedWidth / 2
    centreY = margin + rotatedHeight / 2
  } else if (anchor === 'bottom-right') {
    centreX = pageWidth - margin - rotatedWidth / 2
    centreY = margin + rotatedHeight / 2
  } else if (anchor === 'top-centre') {
    centreX = pageWidth / 2
    centreY = pageHeight - margin - rotatedHeight / 2
  } else if (anchor === 'bottom-centre') {
    centreX = pageWidth / 2
    centreY = margin + rotatedHeight / 2
  }

  const offsetX = (boxWidth / 2) * cos - (boxHeight / 2) * sin
  const offsetY = (boxWidth / 2) * sin + (boxHeight / 2) * cos

  return { x: centreX - offsetX, y: centreY - offsetY }
}
