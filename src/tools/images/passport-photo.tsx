import { useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import { createCanvas, encodeCanvas, getContext } from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'
import {
  aspectForSpec,
  cropRect,
  layoutSheet,
  PASSPORT_SPECS,
  pixelsForSpec,
  SHEET_SIZES,
} from './lib/passport'

/**
 * Cut a photo to a passport size and print it.
 *
 * The picture is cropped to the requested aspect ratio, optionally with the
 * background replaced by a flat studio colour, and it can be tiled across a
 * print sheet at the paper's own resolution.
 */
export default function PassportPhotoTool(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [specId, setSpecId] = useState(PASSPORT_SPECS[0].id)
  const [dpi, setDpi] = useState(300)
  const [zoom, setZoom] = useState(100)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [background, setBackground] = useState<'keep' | 'white' | 'offwhite'>('keep')
  const [sheetId, setSheetId] = useState<string>('none')
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null)
  const [sheetBlob, setSheetBlob] = useState<Blob | null>(null)
  const [placements, setPlacements] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const photoUrl = useBlobUrl(photoBlob)
  const sheetUrl = useBlobUrl(sheetBlob)

  const spec = useMemo(
    () => PASSPORT_SPECS.find((entry) => entry.id === specId) ?? PASSPORT_SPECS[0],
    [specId],
  )

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setPhotoBlob(null)
      setSheetBlob(null)
      setPlacements(0)
      return
    }

    const run = async () => {
      try {
        const width = img.naturalWidth
        const height = img.naturalHeight
        const aspect = aspectForSpec(spec)
        const size = pixelsForSpec(spec, dpi)

        const source = createCanvas(width, height)
        const sourceCtx = getContext(source)
        sourceCtx.drawImage(img, 0, 0)

        // Cut the photo out of the picture.
        const crop = cropRect(width, height, aspect, zoom / 100, offsetX / 100, offsetY / 100)

        const photo = createCanvas(size.width, size.height)
        const photoCtx = getContext(photo)
        photoCtx.fillStyle = background === 'offwhite' ? '#f4f1e9' : '#ffffff'
        photoCtx.fillRect(0, 0, size.width, size.height)
        photoCtx.drawImage(
          source,
          crop.x,
          crop.y,
          crop.width,
          crop.height,
          0,
          0,
          size.width,
          size.height,
        )

        // A flat background can be replaced by flooding the pixels that are
        // close to the corners of the picture. This is a colour replacement,
        // not a cut-out — it only works on a genuinely flat backdrop.
        if (background !== 'keep') {
          const image = photoCtx.getImageData(0, 0, size.width, size.height)
          const target = background === 'white' ? 255 : 244
          const data = image.data
          for (let i = 0; i < data.length; i += 4) {
            const red = data[i]
            const green = data[i + 1]
            const blue = data[i + 2]
            // A pixel counts as backdrop when all three channels are close
            // to the neutral it is supposed to be.
            if (
              Math.abs(red - target) < 26 &&
              Math.abs(green - target) < 26 &&
              Math.abs(blue - target) < 26
            ) {
              data[i] = target
              data[i + 1] = target
              data[i + 2] = target
            }
          }
          photoCtx.putImageData(image, 0, 0)
        }

        const photoResult = await encodeCanvas(photo, 'image/jpeg', 0.95)

        // Tile the photo across a print sheet.
        let sheetResult: Blob | null = null
        let count = 0
        const sheetSize = SHEET_SIZES.find((entry) => entry.id === sheetId)
        if (sheetSize) {
          const sheetWidth = Math.round(sheetSize.widthIn * dpi)
          const sheetHeight = Math.round(sheetSize.heightIn * dpi)
          const gap = Math.round(dpi / 12)

          const tiles = layoutSheet(sheetWidth, sheetHeight, size.width, size.height, gap)
          count = tiles.length

          const sheet = createCanvas(sheetWidth, sheetHeight)
          const sheetCtx = getContext(sheet)
          sheetCtx.fillStyle = '#ffffff'
          sheetCtx.fillRect(0, 0, sheetWidth, sheetHeight)
          for (const tile of tiles) {
            sheetCtx.drawImage(photo, tile.x, tile.y, tile.width, tile.height)
            sheetCtx.strokeStyle = '#d9d5cb'
            sheetCtx.lineWidth = 2
            sheetCtx.strokeRect(tile.x + 1, tile.y + 1, tile.width - 2, tile.height - 2)
          }
          sheetResult = await encodeCanvas(sheet, 'image/jpeg', 0.95)
        }

        if (cancelled) return
        setPhotoBlob(photoResult)
        setSheetBlob(sheetResult)
        setPlacements(count)
        setError(null)
      } catch (cause) {
        if (!cancelled) {
          setPhotoBlob(null)
          setSheetBlob(null)
          setError(cause instanceof Error ? cause.message : 'The photo could not be prepared.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, spec, dpi, zoom, offsetX, offsetY, background, sheetId])

  const size = pixelsForSpec(spec, dpi)

  return (
    <ToolShell
      inputTitle="Photo"
      outputTitle="Passport photo"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Photo size"
            value={specId}
            onChange={setSpecId}
            options={PASSPORT_SPECS.map((entry) => ({
              value: entry.id,
              label: `${entry.name} — ${entry.note}`,
            }))}
          />
          <SelectField
            label="Print resolution"
            value={String(dpi)}
            onChange={(value) => setDpi(Number(value))}
            options={[
              { value: '300', label: '300 dpi — the usual print quality' },
              { value: '600', label: '600 dpi — high resolution' },
              { value: '150', label: '150 dpi — smaller file' },
            ]}
          />
          <SliderField
            label="Zoom"
            value={zoom}
            onChange={setZoom}
            min={100}
            max={250}
            step={1}
            format={(value) => `${value}%`}
            hint="Zoom in to crop tighter around the head."
          />
          <SliderField
            label="Move left / right"
            value={offsetX}
            onChange={setOffsetX}
            min={-50}
            max={50}
            step={1}
            format={(value) => `${value > 0 ? '+' : ''}${value}%`}
          />
          <SliderField
            label="Move up / down"
            value={offsetY}
            onChange={setOffsetY}
            min={-50}
            max={50}
            step={1}
            format={(value) => `${value > 0 ? '+' : ''}${value}%`}
          />
          <SelectField
            label="Background"
            value={background}
            onChange={(value) => setBackground(value as 'keep' | 'white' | 'offwhite')}
            options={[
              { value: 'keep', label: 'Keep the original background' },
              { value: 'white', label: 'Replace a pale background with white' },
              { value: 'offwhite', label: 'Replace a pale background with off-white' },
            ]}
          />
          <SelectField
            label="Print sheet"
            value={sheetId}
            onChange={setSheetId}
            options={[
              { value: 'none', label: 'Single photo only' },
              ...SHEET_SIZES.map((entry) => ({ value: entry.id, label: entry.name })),
            ]}
          />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop a portrait photo"
            hint="Head and shoulders, looking straight at the camera"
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
          {img && (
            <StatRow>
              <StatBox label="Size" value={spec.name} tone="yellow" hint={spec.note} />
              <StatBox label="Pixels" value={`${size.width} × ${size.height}`} tone="coral" />
              <StatBox label="Resolution" value={`${dpi} dpi`} tone="mint" />
              <StatBox label="Print size" value={`${spec.widthMm} × ${spec.heightMm} mm`} />
            </StatRow>
          )}

          {photoUrl && (
            <ImagePreview
              src={photoUrl}
              alt="Passport photo preview"
              caption={`${spec.name} at ${dpi} dpi`}
              className="max-h-[420px] max-w-full object-contain"
            />
          )}
          <DownloadBlobButton
            blob={photoBlob}
            filename={`passport-${spec.widthMm}x${spec.heightMm}mm.jpg`}
            label="Download photo"
          />

          {sheetBlob && (
            <>
              <StatRow>
                <StatBox label="Sheet" value={SHEET_SIZES.find((s) => s.id === sheetId)?.name ?? ''} />
                <StatBox label="Copies" value={placements} tone="mint" />
                <StatBox label="Sheet size" value={formatBytes(sheetBlob.size)} tone="yellow" />
              </StatRow>
              <ImagePreview
                src={sheetUrl ?? ''}
                alt="Print sheet preview"
                caption="Print at 100% scale so the photos come out at the right size"
              />
              <DownloadBlobButton
                blob={sheetBlob}
                filename={`passport-sheet-${sheetId}.jpg`}
                label="Download print sheet"
                variant="secondary"
              />
            </>
          )}

          <p className="hint">
            Sizes follow the common rules, but every authority has its own — check the photo
            requirements of the country you are applying to before you print. The background
            option replaces a flat, pale backdrop by colour; it is not a cut-out, so it will not
            separate a person from a busy scene.
          </p>
        </>
      }
    />
  )
}
