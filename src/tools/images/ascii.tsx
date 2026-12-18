import { useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, safeFilename } from '@/utils/download'
import { createCanvas, getContext } from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'

const RAMPS: Record<string, string> = {
  simple: ' .:-=+*#%@',
  blocks: ' ░▒▓█',
  classic: " .'`^\",:;Il!i~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
}

/** Turn an image into ASCII art. */
export default function ImageToAscii(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [width, setWidth] = useState(100)
  const [ramp, setRamp] = useState('simple')
  const [invert, setInvert] = useState(false)
  const [contrast, setContrast] = useState(1)
  const [colour, setColour] = useState(false)

  const [text, setText] = useState('')
  const [colourBlob, setColourBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const colourUrl = useBlobUrl(colourBlob)

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setText('')
      setColourBlob(null)
      return
    }

    const run = async () => {
      try {
        const sourceWidth = img.naturalWidth
        const sourceHeight = img.naturalHeight
        const columns = Math.max(4, Math.min(400, Math.round(width)))
        // Character cells are about twice as tall as they are wide.
        const rows = Math.max(2, Math.round((sourceHeight / sourceWidth) * columns * 0.5))

        const sample = createCanvas(columns, rows)
        const sampleCtx = getContext(sample)
        sampleCtx.imageSmoothingEnabled = true
        sampleCtx.imageSmoothingQuality = 'high'
        sampleCtx.drawImage(img, 0, 0, columns, rows)
        const pixels = sampleCtx.getImageData(0, 0, columns, rows)

        // Work out the luminance range so the contrast slider has something to bite on.
        let min = 1
        let max = 0
        for (let i = 0; i < pixels.data.length; i += 4) {
          const luma =
            (0.299 * pixels.data[i] + 0.587 * pixels.data[i + 1] + 0.114 * pixels.data[i + 2]) /
            255
          if (luma < min) min = luma
          if (luma > max) max = luma
        }
        const range = Math.max(0.05, max - min)

        const characters = RAMPS[ramp] ?? RAMPS.simple
        const lines: string[] = []
        const grid: Array<Array<{ char: string; colour: string }>> = []

        for (let y = 0; y < rows; y += 1) {
          let line = ''
          const row: Array<{ char: string; colour: string }> = []
          for (let x = 0; x < columns; x += 1) {
            const offset = (y * columns + x) * 4
            const r = pixels.data[offset]
            const g = pixels.data[offset + 1]
            const b = pixels.data[offset + 2]
            let luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255
            luma = Math.min(1, Math.max(0, (luma - min) / range))
            luma = Math.min(1, Math.max(0, (luma - 0.5) * contrast + 0.5))
            if (invert) luma = 1 - luma
            const index = Math.min(
              characters.length - 1,
              Math.max(0, Math.round(luma * (characters.length - 1))),
            )
            const char = characters[index]
            line += char
            row.push({
              char,
              colour: `rgb(${r}, ${g}, ${b})`,
            })
          }
          lines.push(line.replace(/\s+$/, ''))
          grid.push(row)
        }

        let blob: Blob | null = null
        if (colour) {
          blob = await renderColourToBlob(grid, 8, 16)
        }

        if (!cancelled) {
          setText(lines.join('\n'))
          setColourBlob(blob)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setText('')
          setColourBlob(null)
          setError(cause instanceof Error ? cause.message : 'The ASCII art could not be created.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, width, ramp, invert, contrast, colour])

  const lineCount = useMemo(() => (text ? text.split('\n').length : 0), [text])

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="ASCII art"
      inputAccent="blue"
      outputAccent="yellow"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SliderField
            label="Width"
            value={width}
            onChange={setWidth}
            min={20}
            max={300}
            step={1}
            format={(value) => `${value} characters`}
            hint="The height follows the aspect ratio of the picture."
          />
          <SelectField
            label="Character set"
            value={ramp}
            onChange={setRamp}
            options={[
              { value: 'simple', label: 'Simple — 10 characters' },
              { value: 'blocks', label: 'Blocks — 5 characters' },
              { value: 'classic', label: 'Classic — 70 characters' },
            ]}
          />
          <SliderField
            label="Contrast"
            value={contrast}
            onChange={setContrast}
            min={0.5}
            max={3}
            step={0.1}
            format={(value) => `${value.toFixed(1)}×`}
          />
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={invert}
                onChange={(event) => setInvert(event.target.checked)}
              />
              Invert light and dark
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={colour}
                onChange={(event) => setColour(event.target.checked)}
              />
              Also render a colour PNG
            </label>
          </div>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to convert"
            hint="The picture is sampled on a canvas in this tab"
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
              <StatBox
                label="Source"
                value={`${img.naturalWidth} × ${img.naturalHeight}`}
              />
              <StatBox label="Grid" value={`${width} × ${lineCount}`} tone="blue" />
              <StatBox label="Characters" value={text.length.toLocaleString()} tone="yellow" />
              <StatBox label="File size" value={formatBytes(file?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {text && (
            <>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={text} label="Copy ASCII art" size="sm" />
                <DownloadButton
                  value={text}
                  filename={`${safeFilename((file?.name ?? 'image').replace(/\.[^.]+$/, ''))}.txt`}
                  label="Download .txt"
                  size="sm"
                  variant="secondary"
                />
              </div>
              <div>
                <label className="label" htmlFor="ascii-output">
                  ASCII art
                </label>
                <textarea
                  id="ascii-output"
                  className="textarea font-mono text-[10px] leading-tight"
                  rows={14}
                  readOnly
                  value={text}
                />
              </div>
              {colourUrl && (
                <ImagePreview
                  src={colourUrl}
                  alt="Colour ASCII rendering"
                  caption="Colour rendering of the same ASCII art"
                />
              )}
              {colour && (
                <DownloadBlobButton
                  blob={colourBlob}
                  filename={`${safeFilename((file?.name ?? 'image').replace(/\.[^.]+$/, ''))}-ascii.png`}
                  label="Download colour PNG"
                  variant="dark"
                />
              )}
            </>
          )}
        </>
      }
    />
  )
}

/** Render the grid to a PNG blob. */
async function renderColourToBlob(
  grid: Array<Array<{ char: string; colour: string }>>,
  cellWidth: number,
  cellHeight: number,
): Promise<Blob> {
  const rows = grid.length
  const cols = rows > 0 ? grid[0].length : 0
  const canvas = createCanvas(Math.max(1, cols * cellWidth), Math.max(1, rows * cellHeight))
  const ctx = getContext(canvas)
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.font = `${Math.round(cellHeight * 0.85)}px "JetBrains Mono", "Courier New", monospace`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const cell = grid[y][x]
      if (!cell || cell.char === ' ') continue
      ctx.fillStyle = cell.colour
      ctx.fillText(cell.char, x * cellWidth + cellWidth / 2, y * cellHeight + cellHeight / 2)
    }
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('The colour PNG could not be encoded.'))
    }, 'image/png')
  })
}
