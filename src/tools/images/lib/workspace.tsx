/**
 * Small shared building blocks for the image tools: a file-loading hook and a
 * handful of labelled form controls so every tool looks and behaves the same.
 */

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Download, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { downloadBlob, loadImage } from '@/utils/download'

/* -------------------------------------------------------------------------- */
/*                                   Hooks                                    */
/* -------------------------------------------------------------------------- */

export interface ImageFileState {
  file: File | null
  /** The decoded image, available once the file has loaded. */
  img: HTMLImageElement | null
  /** Object URL for the loaded file (used for previews). */
  url: string | null
  error: string | null
  loading: boolean
  /** Load a new file (pass `null` to clear). */
  setFile: (file: File | null) => Promise<void>
  /** Clear the current file and any error. */
  reset: () => void
}

/** Load an image file into an `HTMLImageElement`, entirely in the browser. */
export function useImageFile(): ImageFileState {
  const [file, setFile] = useState<File | null>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const tokenRef = useRef(0)
  const urlRef = useRef<string | null>(null)

  const releaseUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
  }, [])

  const load = useCallback(
    async (next: File | null) => {
      const token = tokenRef.current + 1
      tokenRef.current = token

      if (!next) {
        releaseUrl()
        setFile(null)
        setImg(null)
        setUrl(null)
        setError(null)
        setLoading(false)
        return
      }

      setFile(next)
      setLoading(true)
      setError(null)

      try {
        const objectUrl = URL.createObjectURL(next)
        const element = await loadImage(objectUrl)
        if (tokenRef.current !== token) {
          URL.revokeObjectURL(objectUrl)
          return
        }
        releaseUrl()
        urlRef.current = objectUrl
        setUrl(objectUrl)
        setImg(element)
      } catch {
        if (tokenRef.current === token) {
          releaseUrl()
          setImg(null)
          setUrl(null)
          setError(
            `“${next.name}” could not be decoded as an image. Try a PNG, JPEG, WebP, AVIF or GIF file.`,
          )
        }
      } finally {
        if (tokenRef.current === token) setLoading(false)
      }
    },
    [releaseUrl],
  )

  const reset = useCallback(() => {
    void load(null)
  }, [load])

  useEffect(() => releaseUrl, [releaseUrl])

  return { file, img, url, error, loading, setFile: load, reset }
}

/** Create (and clean up) an object URL for a blob. */
export function useBlobUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!blob) {
      setUrl(null)
      return
    }
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => {
      URL.revokeObjectURL(next)
    }
  }, [blob])

  return url
}

/* -------------------------------------------------------------------------- */
/*                               Form controls                               */
/* -------------------------------------------------------------------------- */

/** A labelled form control. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  className,
}: {
  label: string
  htmlFor?: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A numeric input with a label and optional unit suffix. */
export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix,
  hint,
  disabled,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  suffix?: string
  hint?: string
  disabled?: boolean
}) {
  const id = useId()
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="number"
          className="input"
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onChange={(event) => {
            const next = Number(event.target.value)
            if (Number.isFinite(next)) onChange(next)
          }}
        />
        {suffix && <span className="font-display text-xs font-bold uppercase text-ink-600">{suffix}</span>}
      </div>
    </Field>
  )
}

/** A range slider with a live value readout. */
export function SliderField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  format,
  hint,
  disabled,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  format?: (value: number) => string
  hint?: string
  disabled?: boolean
}) {
  const id = useId()
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="range"
          className="flex-1"
          value={value}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <span className="w-16 shrink-0 text-right font-mono text-xs">
          {format ? format(value) : value}
        </span>
      </div>
    </Field>
  )
}

/** A labelled dropdown. */
export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  hint?: string
  disabled?: boolean
}) {
  const id = useId()
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <select
        id={id}
        className="select"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

/** A labelled colour input that also shows the hex value. */
export function ColorField({
  label,
  value,
  onChange,
  hint,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  disabled?: boolean
}) {
  const id = useId()
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="color"
          className="h-10 w-14 shrink-0 cursor-pointer border-2 border-ink bg-card p-1"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
        <input
          type="text"
          className="input font-mono text-xs"
          value={value}
          disabled={disabled}
          aria-label={`${label} hex value`}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </Field>
  )
}

/* -------------------------------------------------------------------------- */
/*                                 Presentation                               */
/* -------------------------------------------------------------------------- */

const CHECKERBOARD = {
  backgroundColor: '#ffffff',
  backgroundImage:
    'linear-gradient(45deg, #d9d5cb 25%, transparent 25%), linear-gradient(-45deg, #d9d5cb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d9d5cb 75%), linear-gradient(-45deg, transparent 75%, #d9d5cb 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
}

/** An image preview with a checkerboard behind transparent pixels. */
export function ImagePreview({
  src,
  alt,
  className,
  caption,
}: {
  src: string
  alt: string
  className?: string
  caption?: string
}) {
  return (
    <figure className="flex flex-col gap-2">
      <div
        className="flex items-center justify-center overflow-hidden border-2 border-ink bg-card p-2"
        style={CHECKERBOARD}
      >
        <img src={src} alt={alt} className={className ?? 'max-h-[420px] max-w-full object-contain'} />
      </div>
      {caption && <figcaption className="text-xs text-ink-600">{caption}</figcaption>}
    </figure>
  )
}

/** A button that downloads a blob. */
export function DownloadBlobButton({
  blob,
  filename,
  label = 'Download',
  variant = 'primary',
  size = 'md',
  disabled,
  className,
}: {
  blob: Blob | null
  filename: string
  label?: string
  variant?: 'default' | 'primary' | 'secondary' | 'dark' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  className?: string
}) {
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={disabled || !blob}
      icon={<Download className="h-4 w-4" aria-hidden />}
      onClick={() => {
        if (blob) downloadBlob(blob, filename)
      }}
    >
      {label}
    </Button>
  )
}

/** A button that clears the current tool state. */
export function ResetButton({
  onReset,
  label = 'Reset',
  disabled,
}: {
  onReset: () => void
  label?: string
  disabled?: boolean
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={disabled}
      icon={<RotateCcw className="h-4 w-4" aria-hidden />}
      onClick={onReset}
    >
      {label}
    </Button>
  )
}
