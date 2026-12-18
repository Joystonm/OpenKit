import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, safeFilename } from '@/utils/download'
import { containsExifSegment, readExif } from './lib/exif'
import { createCanvas, getContext, OUTPUT_TYPES } from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'
import type { ExifResult } from './lib/exif'

/** Read image metadata, or strip the EXIF block from a JPEG. */
export default function MetadataTool({ tool }: ToolComponentProps) {
  return tool.id === 'exif-remover' ? <ExifRemover /> : <MetadataViewer />
}

/** Show everything we can read from an image file. */
function MetadataViewer() {
  const { file, img, error: fileError, setFile, reset } = useImageFile()
  const [exif, setExif] = useState<ExifResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!file) {
      setExif(null)
      setError(null)
      return
    }
    const run = async () => {
      try {
        const result = await readExif(file)
        if (!cancelled) setExif(result)
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : 'The file could not be read.')
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [file])

  const ratio =
    img && img.naturalHeight ? (img.naturalWidth / img.naturalHeight).toFixed(3) : '—'

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Metadata"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*,.jpg,.jpeg,.png,.webp,.gif"
            label="Drop an image to inspect"
            hint="EXIF data is parsed straight from the file bytes"
          />
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">{file.name}</span>
              <ResetButton onReset={reset} />
            </div>
          )}
          {fileError && <ErrorState message={fileError} onRetry={reset} />}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {file && (
            <StatRow>
              <StatBox label="File size" value={formatBytes(file.size)} />
              <StatBox label="Type" value={file.type || 'unknown'} tone="yellow" />
              <StatBox
                label="Dimensions"
                value={img ? `${img.naturalWidth} × ${img.naturalHeight}` : '—'}
                tone="blue"
              />
              <StatBox label="Aspect ratio" value={ratio} tone="mint" />
            </StatRow>
          )}
          {file && (
            <dl className="flex flex-col gap-2 text-sm">
              <Row label="File name" value={file.name} />
              <Row label="Last modified" value={new Date(file.lastModified).toLocaleString()} />
              {exif?.pixelWidth && exif?.pixelHeight && (
                <Row label="Dimensions stored in the file" value={`${exif.pixelWidth} × ${exif.pixelHeight}`} />
              )}
              <Row
                label="EXIF block"
                value={
                  exif?.hasExifSegment
                    ? 'present'
                    : exif?.hasExif
                      ? 'present but empty'
                      : 'not present'
                }
              />
            </dl>
          )}
          {exif?.fields.length ? (
            <div>
              <h3 className="font-display text-sm font-bold uppercase tracking-wider">EXIF fields</h3>
              <dl className="mt-2 flex flex-col gap-2 text-sm">
                {exif.fields.map((field) => (
                  <Row key={field.key} label={field.label} value={field.value} />
                ))}
              </dl>
            </div>
          ) : (
            <p className="hint">
              {exif?.note ??
                'No EXIF metadata was found. Only JPEG files can carry EXIF, and many editors strip it on save.'}
            </p>
          )}
          {exif?.orientation && exif.orientation !== 1 && (
            <p className="hint">
              This file carries an EXIF orientation tag ({exif.orientation}). Browsers apply it
              automatically when they decode the picture, so the preview above may already look rotated.
            </p>
          )}
        </>
      }
    />
  )
}

/** Re-encode a JPEG so the EXIF block is dropped, and prove it. */
function ExifRemover() {
  const { file, img, error: fileError, setFile, reset } = useImageFile()
  const [format, setFormat] = useState<'jpeg' | 'png'>('jpeg')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [before, setBefore] = useState<ExifResult | null>(null)
  const [stillHasExif, setStillHasExif] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false
    if (!file) {
      setBefore(null)
      setBlob(null)
      setStillHasExif(null)
      setError(null)
      return
    }
    void readExif(file)
      .then((result) => {
        if (!cancelled) setBefore(result)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [file])

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      return
    }
    const run = async () => {
      try {
        const canvas = createCanvas(img.naturalWidth, img.naturalHeight)
        const ctx = getContext(canvas)
        ctx.drawImage(img, 0, 0)
        const result = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), OUTPUT_TYPES[format], 0.92),
        )
        if (!result || cancelled) {
          if (!cancelled) setError('The browser could not encode the cleaned image.')
          return
        }
        // Verify the result really has no EXIF segment left.
        const bytes = new Uint8Array(await result.arrayBuffer())
        const hasExif = containsExifSegment(bytes)
        if (!cancelled) {
          setBlob(result)
          setStillHasExif(hasExif)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : 'The image could not be cleaned.')
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [img, format])

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Cleaned image"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Output format"
            value={format}
            onChange={(value) => setFormat(value === 'png' ? 'png' : 'jpeg')}
            options={[
              { value: 'jpeg', label: 'JPEG — keeps photos small' },
              { value: 'png', label: 'PNG — lossless' },
            ]}
            hint="Both formats are re-encoded from the pixels, so EXIF is dropped either way."
          />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/jpeg,image/*"
            label="Drop a photo to strip metadata"
            hint="GPS coordinates, camera model and timestamps are removed"
          />
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">{file.name}</span>
              <ResetButton onReset={reset} />
            </div>
          )}
          {fileError && <ErrorState message={fileError} onRetry={reset} />}
          {before && (
            <div className="border-2 border-ink bg-card p-3">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                Before
              </h3>
              <p className="mt-1 text-sm">
                {before.hasExifSegment
                  ? `EXIF block found with ${before.fields.length} readable field(s).`
                  : 'No EXIF block was found in this file.'}
              </p>
              {before.fields.length > 0 && (
                <ul className="mt-2 flex flex-col gap-1 text-xs text-ink-600">
                  {before.fields.map((field) => (
                    <li key={field.key}>
                      <span className="font-bold">{field.label}:</span> {field.value}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {blob && (
            <StatRow>
              <StatBox label="Original size" value={formatBytes(file?.size ?? 0)} />
              <StatBox label="Clean size" value={formatBytes(blob.size)} tone="mint" />
              <StatBox
                label="EXIF removed"
                value={stillHasExif === null ? '…' : stillHasExif ? 'No — still present' : 'Yes'}
                tone={stillHasExif ? 'coral' : 'mint'}
                hint="Checked by scanning the new file's bytes for an Exif segment"
              />
              <StatBox
                label="Dimensions"
                value={img ? `${img.naturalWidth} × ${img.naturalHeight}` : '—'}
              />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview src={previewUrl} alt="Cleaned image preview" caption="Re-encoded pixels" />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={`${safeFilename((file?.name ?? 'image').replace(/\.[^.]+$/, ''))}-no-exif.${format === 'png' ? 'png' : 'jpg'}`}
            label="Download without metadata"
          />
        </>
      }
    />
  )
}

/** A single metadata row. */
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink-200 pb-1">
      <dt className="font-display text-[11px] font-bold uppercase tracking-wider text-ink-600">
        {label}
      </dt>
      <dd className="min-w-0 break-words text-right font-mono text-xs">{value}</dd>
    </div>
  )
}
