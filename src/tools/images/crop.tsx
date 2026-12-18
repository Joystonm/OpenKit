import { useEffect, useRef, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import { contentRect, createCanvas, getContext } from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  NumberField,
  ResetButton,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

const MAX_PREVIEW_WIDTH = 640

/** Crop an image with a draggable selection box or exact numbers. */
export default function ImageCropper(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()
  const [selection, setSelection] = useState<Rect | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<{ mode: 'new' | 'move'; x: number; y: number; origin: Rect | null } | null>(
    null,
  )

  useEffect(() => {
    setSelection(null)
    setBlob(null)
  }, [img])

  const naturalWidth = img?.naturalWidth ?? 0
  const naturalHeight = img?.naturalHeight ?? 0

  const clampRect = (rect: Rect): Rect => {
    const width = Math.max(1, Math.min(rect.width, naturalWidth))
    const height = Math.max(1, Math.min(rect.height, naturalHeight))
    const x = Math.max(0, Math.min(rect.x, naturalWidth - width))
    const y = Math.max(0, Math.min(rect.y, naturalHeight - height))
    return { x, y, width, height }
  }

  const pointerToImage = (event: React.PointerEvent): { x: number; y: number } | null => {
    const overlay = overlayRef.current
    if (!overlay || !naturalWidth) return null
    // The overlay has a border, so map against its content box.
    const box = contentRect(overlay)
    const scaleX = naturalWidth / box.width
    const scaleY = naturalHeight / box.height
    return {
      x: (event.clientX - box.left) * scaleX,
      y: (event.clientY - box.top) * scaleY,
    }
  }

  const handlePointerDown = (event: React.PointerEvent) => {
    const point = pointerToImage(event)
    if (!point) return
    event.currentTarget.setPointerCapture(event.pointerId)

    const inside =
      selection &&
      point.x >= selection.x &&
      point.x <= selection.x + selection.width &&
      point.y >= selection.y &&
      point.y <= selection.y + selection.height

    if (inside && selection) {
      dragRef.current = { mode: 'move', x: point.x, y: point.y, origin: selection }
    } else {
      dragRef.current = { mode: 'new', x: point.x, y: point.y, origin: null }
      setSelection({ x: point.x, y: point.y, width: 0, height: 0 })
    }
  }

  const handlePointerMove = (event: React.PointerEvent) => {
    const drag = dragRef.current
    const point = pointerToImage(event)
    if (!drag || !point) return
    setBlob(null)

    if (drag.mode === 'new') {
      setSelection({
        x: Math.min(drag.x, point.x),
        y: Math.min(drag.y, point.y),
        width: Math.abs(point.x - drag.x),
        height: Math.abs(point.y - drag.y),
      })
      return
    }

    const origin = drag.origin
    if (!origin) return
    setSelection(
      clampRect({
        x: origin.x + (point.x - drag.x),
        y: origin.y + (point.y - drag.y),
        width: origin.width,
        height: origin.height,
      }),
    )
  }

  const handlePointerUp = (event: React.PointerEvent) => {
    if (overlayRef.current?.hasPointerCapture(event.pointerId)) {
      overlayRef.current.releasePointerCapture(event.pointerId)
    }
    dragRef.current = null
    setSelection((current) => {
      if (!current) return null
      if (current.width < 2 || current.height < 2) return null
      return clampRect(current)
    })
  }

  const updateSelection = (patch: Partial<Rect>) => {
    setBlob(null)
    setSelection((current) => {
      if (!current) return current
      return clampRect({ ...current, ...patch })
    })
  }

  const applyCrop = async () => {
    if (!img || !selection) return
    try {
      const canvas = createCanvas(selection.width, selection.height)
      const ctx = getContext(canvas)
      ctx.drawImage(
        img,
        selection.x,
        selection.y,
        selection.width,
        selection.height,
        0,
        0,
        selection.width,
        selection.height,
      )
      const result = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      )
      setBlob(result)
      setError(result ? null : 'The browser could not encode the cropped image.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The image could not be cropped.')
    }
  }

  const previewScale = naturalWidth ? Math.min(1, MAX_PREVIEW_WIDTH / naturalWidth) : 1
  const boxWidth = naturalWidth * previewScale

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Cropped image"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-4">
          <NumberField
            label="X"
            value={selection?.x ?? 0}
            onChange={(value) => updateSelection({ x: value })}
            min={0}
            suffix="px"
            disabled={!selection}
          />
          <NumberField
            label="Y"
            value={selection?.y ?? 0}
            onChange={(value) => updateSelection({ y: value })}
            min={0}
            suffix="px"
            disabled={!selection}
          />
          <NumberField
            label="Width"
            value={selection?.width ?? 0}
            onChange={(value) => updateSelection({ width: value })}
            min={1}
            suffix="px"
            disabled={!selection}
          />
          <NumberField
            label="Height"
            value={selection?.height ?? 0}
            onChange={(value) => updateSelection({ height: value })}
            min={1}
            suffix="px"
            disabled={!selection}
          />
          <div className="flex flex-wrap items-center gap-2 sm:col-span-4">
            <Button variant="primary" size="sm" disabled={!selection} onClick={() => void applyCrop()}>
              Apply crop
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!selection}
              onClick={() =>
                setSelection({ x: 0, y: 0, width: naturalWidth, height: naturalHeight })
              }
            >
              Select whole image
            </Button>
            <Button variant="ghost" size="sm" disabled={!selection} onClick={() => setSelection(null)}>
              Clear selection
            </Button>
          </div>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to crop"
            hint="Drag on the preview to select the area you want"
          />
          {img && (
            <div
              ref={overlayRef}
              className="relative mx-auto touch-none select-none border-2 border-ink bg-card"
              style={{
                width: '100%',
                maxWidth: boxWidth,
                aspectRatio: naturalWidth && naturalHeight ? `${naturalWidth} / ${naturalHeight}` : '1 / 1',
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <img
                src={img.src}
                alt="Image to crop"
                className="block h-full w-full object-contain"
                draggable={false}
              />
              {selection && selection.width > 1 && selection.height > 1 && (
                <div
                  className="pointer-events-none absolute border-2 border-ink bg-accent-yellow/25 shadow-brutal-sm"
                  style={{
                    left: `${(selection.x / naturalWidth) * 100}%`,
                    top: `${(selection.y / naturalHeight) * 100}%`,
                    width: `${(selection.width / naturalWidth) * 100}%`,
                    height: `${(selection.height / naturalHeight) * 100}%`,
                  }}
                />
              )}
            </div>
          )}
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">
                {file.name} · {naturalWidth} × {naturalHeight}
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
          {img && selection && (
            <StatRow>
              <StatBox label="Source" value={`${naturalWidth} × ${naturalHeight}`} />
              <StatBox
                label="Crop"
                value={`${Math.round(selection.width)} × ${Math.round(selection.height)}`}
                tone="coral"
              />
              <StatBox
                label="Kept"
                value={`${Math.round((selection.width * selection.height) / (naturalWidth * naturalHeight) * 100)}%`}
                tone="neutral"
              />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Cropped image preview"
              caption="Cropped result — download it to keep it"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, 'png') : 'cropped.png'}
            label="Download cropped image"
            disabled={!selection}
          />
          {img && !selection && (
            <p className="hint">Drag a rectangle on the preview, or type the numbers above.</p>
          )}
        </>
      }
    />
  )
}
