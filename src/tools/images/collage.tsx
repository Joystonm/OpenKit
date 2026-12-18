import { useEffect, useRef, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, loadImage } from '@/utils/download'
import { createCanvas, drawImageFitted, getContext } from './lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
} from './lib/workspace'

interface Loaded {
  file: File
  img: HTMLImageElement
  /** Object URL kept alive so the picture can still be drawn later. */
  url: string
}

/** Arrange several pictures into one grid collage. */
export default function CollageMaker(_props: ToolComponentProps) {
  const [items, setItems] = useState<Loaded[]>([])
  const [columns, setColumns] = useState(3)
  const [cell, setCell] = useState(320)
  const [gap, setGap] = useState(16)
  const [background, setBackground] = useState('#F7F5EF')
  const [fit, setFit] = useState<'cover' | 'contain'>('cover')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  // Keep the object URLs alive for as long as the pictures are in the list;
  // they are released when the tool is cleared or unmounted.
  const itemsRef = useRef<Loaded[]>(items)
  itemsRef.current = items

  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) URL.revokeObjectURL(item.url)
    }
  }, [])

  const onFiles = (files: File[]) => {
    void (async () => {
      const loaded: Loaded[] = []
      for (const file of files) {
        const url = URL.createObjectURL(file)
        try {
          const img = await loadImage(url)
          loaded.push({ file, img, url })
        } catch {
          // Skip files the browser cannot decode; the warning below explains it.
          URL.revokeObjectURL(url)
        }
      }
      setItems((current) => [...current, ...loaded])
      setWarning(
        files.length > loaded.length
          ? `${files.length - loaded.length} file(s) could not be decoded and were skipped.`
          : null,
      )
    })()
  }

  useEffect(() => {
    let cancelled = false
    if (!items.length) {
      setBlob(null)
      return
    }

    const run = async () => {
      try {
        const cols = Math.max(1, Math.min(12, Math.round(columns)))
        const size = Math.max(40, Math.round(cell))
        const space = Math.max(0, Math.round(gap))
        const rows = Math.ceil(items.length / cols)

        const width = cols * size + (cols + 1) * space
        const height = rows * size + (rows + 1) * space
        const canvas = createCanvas(width, height)
        const ctx = getContext(canvas)
        ctx.fillStyle = background
        ctx.fillRect(0, 0, width, height)

        items.forEach((item, index) => {
          const column = index % cols
          const row = Math.floor(index / cols)
          const x = space + column * (size + space)
          const y = space + row * (size + space)
          drawImageFitted(ctx, item.img, x, y, size, size, fit)
        })

        const result = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png'),
        )
        if (!result) throw new Error('The collage could not be encoded.')
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The collage could not be built.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [items, columns, cell, gap, background, fit])

  const cols = Math.max(1, Math.min(12, Math.round(columns)))
  const rows = Math.ceil(items.length / cols)

  return (
    <ToolShell
      inputTitle="Pictures"
      outputTitle="Collage"
      inputAccent="yellow"
      outputAccent="coral"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SliderField
            label="Columns"
            value={columns}
            onChange={setColumns}
            min={1}
            max={12}
            step={1}
            format={(value) => `${value}`}
          />
          <SliderField
            label="Cell size"
            value={cell}
            onChange={setCell}
            min={80}
            max={800}
            step={10}
            format={(value) => `${value}px`}
          />
          <SliderField
            label="Gap"
            value={gap}
            onChange={setGap}
            min={0}
            max={120}
            step={2}
            format={(value) => `${value}px`}
          />
          <SelectField
            label="How pictures fill a cell"
            value={fit}
            onChange={(value) => setFit(value as 'cover' | 'contain')}
            options={[
              { value: 'cover', label: 'Fill the cell (crop the overflow)' },
              { value: 'contain', label: 'Fit inside the cell (letterbox)' },
            ]}
          />
          <ColorField label="Background" value={background} onChange={setBackground} />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={onFiles}
            accept="image/*"
            multiple
            label="Drop several images"
            hint="Each one becomes a cell in the collage"
          />
          {items.length > 0 && (
            <>
              <ul className="flex flex-col gap-1 text-xs">
                {items.map((item) => (
                  <li key={`${item.file.name}-${item.file.size}`} className="truncate font-mono">
                    {item.file.name}
                  </li>
                ))}
              </ul>
              <div className="flex justify-end">
                <ResetButton
                  onReset={() => {
                    for (const item of items) URL.revokeObjectURL(item.url)
                    setItems([])
                    setBlob(null)
                    setError(null)
                    setWarning(null)
                  }}
                  label="Remove all pictures"
                />
              </div>
            </>
          )}
          {error && <ErrorState message={error} />}
          {warning && <p className="hint">{warning}</p>}
        </>
      }
      output={
        <>
          {blob && (
            <StatRow>
              <StatBox label="Pictures" value={String(items.length)} tone="yellow" />
              <StatBox label="Grid" value={`${cols} × ${rows}`} tone="blue" />
              <StatBox
                label="Canvas"
                value={`${cols * cell + (cols + 1) * gap} × ${rows * cell + (rows + 1) * gap}`}
                tone="coral"
              />
              <StatBox label="File size" value={formatBytes(blob.size)} tone="mint" />
            </StatRow>
          )}
          {previewUrl ? (
            <ImagePreview src={previewUrl} alt="Collage preview" caption="Collage preview" />
          ) : (
            <p className="hint">Add at least one picture on the left to build a collage.</p>
          )}
          <DownloadBlobButton blob={blob} filename="collage.png" label="Download collage" />
        </>
      }
    />
  )
}
