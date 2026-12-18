import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, safeFilename } from '@/utils/download'
import { base64ToBytes } from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'

/** Guess an image type from the first bytes of a buffer. */
function sniffImageType(bytes: Uint8Array): string {
  if (bytes.length > 3 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e) {
    return 'image/png'
  }
  if (bytes.length > 2 && bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg'
  if (bytes.length > 3 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return 'image/gif'
  }
  if (
    bytes.length > 11 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45
  ) {
    return 'image/webp'
  }
  // AVIF and HEIC are ISO base media files: the brand sits at byte 4.
  if (bytes.length > 11 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11])
    if (brand === 'avif' || brand === 'avis') return 'image/avif'
  }
  if (bytes.length > 3 && bytes[0] === 0x42 && bytes[1] === 0x4d) return 'image/bmp'
  return 'application/octet-stream'
}

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/bmp': 'bmp',
}

/** Convert an image to base64, or turn base64 back into an image. */
export default function Base64Tool({ tool }: ToolComponentProps) {
  const toBase64 = tool.id === 'image-to-base64'

  if (toBase64) return <ImageToBase64 />
  return <Base64ToImage />
}

/** Encode an image file as a base64 string or data URL. */
function ImageToBase64() {
  const { file, error: fileError, setFile, reset } = useImageFile()
  const [dataUrl, setDataUrl] = useState('')
  const [plain, setPlain] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!file) {
      setDataUrl('')
      setPlain('')
      setError(null)
      return
    }
    const run = async () => {
      try {
        const buffer = await file.arrayBuffer()
        const bytes = new Uint8Array(buffer)
        let binary = ''
        const chunk = 0x8000
        for (let i = 0; i < bytes.length; i += chunk) {
          binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
        }
        const body = btoa(binary)
        if (cancelled) return
        setPlain(body)
        setDataUrl(`data:${file.type || 'application/octet-stream'};base64,${body}`)
        setError(null)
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

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Base64"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to encode"
            hint="The file is read in the browser and never uploaded"
          />
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">
                {file.name} · {formatBytes(file.size)}
              </span>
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
              <StatBox label="Base64 length" value={`${plain.length.toLocaleString()} chars`} tone="blue" />
              <StatBox label="Overhead" value={`${Math.round(((plain.length - file.size) / Math.max(1, file.size)) * 100)}%`} tone="neutral" />
              <StatBox label="Type" value={file.type || 'unknown'} tone="yellow" />
            </StatRow>
          )}
          {plain && (
            <>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={dataUrl} label="Copy data URL" size="sm" />
                <CopyButton value={plain} label="Copy raw base64" size="sm" variant="secondary" />
                <DownloadButton
                  value={dataUrl}
                  filename={`${safeFilename(file?.name ?? 'image')}.base64.txt`}
                  label="Download .txt"
                  size="sm"
                  variant="ghost"
                />
              </div>
              <div>
                <label className="label" htmlFor="base64-data-url">
                  Data URL
                </label>
                <textarea
                  id="base64-data-url"
                  className="textarea font-mono text-xs"
                  rows={5}
                  readOnly
                  value={dataUrl}
                />
              </div>
              <div>
                <label className="label" htmlFor="base64-plain">
                  Raw base64
                </label>
                <textarea
                  id="base64-plain"
                  className="textarea font-mono text-xs"
                  rows={8}
                  readOnly
                  value={plain}
                />
              </div>
            </>
          )}
        </>
      }
    />
  )
}

/** Turn a base64 string (or data URL) back into a downloadable image. */
function Base64ToImage() {
  const [text, setText] = useState('')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    const trimmed = text.trim()
    if (!trimmed) {
      setBlob(null)
      setError(null)
      return
    }

    // A data URL looks like `data:<type>[;charset=…][;base64],<payload>`.
    // Only the base64 form can be decoded here, so a non-base64 data URL is
    // reported instead of being mangled.
    let payload = trimmed
    let declaredType = ''
    if (/^data:/i.test(trimmed)) {
      const comma = trimmed.indexOf(',')
      if (comma === -1) {
        setBlob(null)
        setError('That data URL has no comma separating the header from the payload.')
        return
      }
      const header = trimmed.slice(5, comma)
      const parts = header.split(';')
      declaredType = parts[0] ?? ''
      const isBase64 = parts.some((part) => part.trim().toLowerCase() === 'base64')
      if (!isBase64) {
        setBlob(null)
        setError('That data URL is not base64 encoded, so it cannot be turned back into a picture here.')
        return
      }
      payload = trimmed.slice(comma + 1)
    }

    try {
      const bytes = base64ToBytes(payload)
      if (!bytes.length) throw new Error('No data was found in the text.')
      const type = declaredType || sniffImageType(bytes)
      const result = new Blob([bytes], { type })
      setBlob(result)
      setError(null)
    } catch (cause) {
      setBlob(null)
      setError(
        cause instanceof Error
          ? `${cause.message} The text must be a base64 payload or a full data URL.`
          : 'The base64 payload could not be decoded.',
      )
    }
  }, [text])

  const extension = blob ? EXTENSIONS[blob.type] ?? 'png' : 'png'

  return (
    <ToolShell
      inputTitle="Base64"
      outputTitle="Image"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <div>
            <label className="label" htmlFor="base64-input">
              Base64 payload or data URL
            </label>
            <textarea
              id="base64-input"
              className="textarea font-mono text-xs"
              rows={10}
              value={text}
              placeholder="data:image/png;base64,iVBORw0KGgo…"
              onChange={(event) => setText(event.target.value)}
            />
            <p className="hint mt-1">
              Accepts a full data URL or the raw base64 body. Paste it in and the image appears on the
              right.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ResetButton
              onReset={() => {
                setText('')
                setBlob(null)
                setError(null)
              }}
            />
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {blob && (
            <StatRow>
              <StatBox label="Type" value={blob.type} tone="yellow" />
              <StatBox label="Size" value={formatBytes(blob.size)} tone="mint" />
              <StatBox label="Characters" value={text.trim().length.toLocaleString()} />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview src={previewUrl} alt="Decoded image preview" caption={blob?.type} />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={`decoded.${extension}`}
            label="Download image"
          />
        </>
      }
    />
  )
}
