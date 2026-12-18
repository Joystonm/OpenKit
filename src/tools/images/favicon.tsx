import { useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import { buildIco } from './lib/ico'
import { createZip } from './lib/zip'
import { createCanvas, getContext } from './lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ResetButton,
  SliderField,
  useImageFile,
} from './lib/workspace'

const SIZES = [16, 32, 48, 180]

interface GeneratedIcon {
  size: number
  blob: Blob
  /** Data URL used for the preview, so no object URLs leak. */
  preview: string
}

/** Generate favicons and an icon file from an image. */
export default function FaviconGenerator(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()
  const [padding, setPadding] = useState(0)
  const [background, setBackground] = useState('#ffffff')
  const [transparent, setTransparent] = useState(true)
  const [sizes, setSizes] = useState<GeneratedIcon[]>([])
  const [ico, setIco] = useState<Blob | null>(null)
  const [zip, setZip] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setSizes([])
      setIco(null)
      setZip(null)
      return
    }

    const run = async () => {
      try {
        const generated: GeneratedIcon[] = []
        for (const size of SIZES) {
          const canvas = createCanvas(size, size)
          const ctx = getContext(canvas)
          if (!transparent) {
            ctx.fillStyle = background
            ctx.fillRect(0, 0, size, size)
          }
          const inset = Math.round((size * padding) / 100)
          const box = Math.max(1, size - inset * 2)
          const scale = Math.min(box / img.naturalWidth, box / img.naturalHeight)
          const drawWidth = img.naturalWidth * scale
          const drawHeight = img.naturalHeight * scale
          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(
            img,
            (size - drawWidth) / 2,
            (size - drawHeight) / 2,
            drawWidth,
            drawHeight,
          )
          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), 'image/png'),
          )
          if (!blob) throw new Error(`The browser could not encode the ${size}px icon.`)
          generated.push({ size, blob, preview: canvas.toDataURL('image/png') })
        }

        const icoImages = await Promise.all(
          generated.map(async (entry) => ({
            size: entry.size,
            png: new Uint8Array(await entry.blob.arrayBuffer()),
          })),
        )
        const icoBlob = buildIco(icoImages.filter((entry) => entry.size !== 180))

        const archive = await createZip(
          generated.map((entry) => ({
            name: `favicon-${entry.size}x${entry.size}.png`,
            data: entry.blob,
          })),
        )

        if (!cancelled) {
          setSizes(generated)
          setIco(icoBlob)
          setZip(archive)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : 'The icons could not be generated.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, padding, background, transparent])

  const html = useMemo(
    () =>
      [
        '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
        '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
        '<link rel="apple-touch-icon" sizes="180x180" href="/favicon-180x180.png">',
        '<link rel="icon" href="/favicon.ico" sizes="any">',
      ].join('\n'),
    [],
  )

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Icons"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-3">
          <SliderField
            label="Padding"
            value={padding}
            onChange={setPadding}
            min={0}
            max={30}
            step={1}
            format={(value) => `${value}%`}
            hint="Leaves a margin around the artwork inside the square."
          />
          <div className="flex items-end gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={transparent}
                onChange={(event) => setTransparent(event.target.checked)}
              />
              Transparent background
            </label>
          </div>
          {!transparent && (
            <ColorField label="Background" value={background} onChange={setBackground} />
          )}
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop a logo or square image"
            hint="A square image works best — it is scaled to fit every size"
          />
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">
                {file.name} · {img ? `${img.naturalWidth} × ${img.naturalHeight}` : '…'}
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
          {sizes.length > 0 && (
            <>
              <StatRow>
                <StatBox label="Sizes" value={sizes.map((entry) => entry.size).join(', ')} />
                <StatBox label="Icon file" value={formatBytes(ico?.size ?? 0)} tone="mint" />
                <StatBox label="ZIP archive" value={formatBytes(zip?.size ?? 0)} tone="yellow" />
                <StatBox
                  label="Source"
                  value={img ? `${img.naturalWidth} × ${img.naturalHeight}` : '—'}
                />
              </StatRow>

              <div className="flex flex-wrap items-end gap-4">
                {sizes.map((entry) => (
                  <figure key={entry.size} className="flex flex-col items-center gap-1">
                    <img
                      src={entry.preview}
                      alt={`${entry.size} pixel favicon`}
                      width={Math.max(24, entry.size)}
                      height={Math.max(24, entry.size)}
                      className="border-2 border-ink bg-paper"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    <figcaption className="font-mono text-[10px]">
                      {entry.size}×{entry.size}
                    </figcaption>
                  </figure>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <DownloadBlobButton
                  blob={ico}
                  filename="favicon.ico"
                  label="Download favicon.ico"
                  variant="primary"
                />
                <DownloadBlobButton
                  blob={zip}
                  filename="favicons.zip"
                  label="Download all PNGs (zip)"
                  variant="secondary"
                />
                {sizes.map((entry) => (
                  <DownloadBlobButton
                    key={entry.size}
                    blob={entry.blob}
                    filename={`favicon-${entry.size}x${entry.size}.png`}
                    label={`${entry.size}px PNG`}
                    size="sm"
                    variant="default"
                  />
                ))}
              </div>

              <div>
                <label className="label" htmlFor="favicon-html">
                  Link tags for your site
                </label>
                <textarea
                  id="favicon-html"
                  className="textarea font-mono text-xs"
                  rows={5}
                  readOnly
                  value={html}
                />
                <div className="mt-2">
                  <CopyButton value={html} label="Copy link tags" size="sm" />
                </div>
              </div>
            </>
          )}
        </>
      }
    />
  )
}
