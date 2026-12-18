import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { downloadText, formatBytes, loadImage, withExtension } from '@/utils/download'
import {
  createCanvas,
  encodeCanvas,
  getContext,
  OUTPUT_EXTENSIONS,
  OUTPUT_TYPES,
} from './lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  NumberField,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
} from './lib/workspace'
import { createZip } from './lib/zip'
import {
  framesCsv,
  gridFrames,
  planGrid,
  sliceSheet,
  texturePackerJson,
  wastedPixels,
} from './lib/sprite-sheet'
import type { SpriteFrame, SpriteLayout } from './lib/sprite-sheet'
import type { OutputType } from './lib/canvas'

/**
 * Sprite Sheet Maker — packs pictures into one sheet and writes the
 * description file that games need.
 *
 * Two ways in: a set of separate pictures that are laid out into a grid, or
 * one picture that is cut into cells. Either way the output is a sheet, a ZIP
 * of the individual frames, a TexturePacker JSON file and a CSV.
 */

type Mode = 'frames' | 'sheet'

/** Load a list of picture files into images. */
function useImages(files: File[]) {
  const [images, setImages] = useState<(HTMLImageElement | null)[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const urls: string[] = []

    const load = async () => {
      const loaded: (HTMLImageElement | null)[] = []
      for (const file of files) {
        const url = URL.createObjectURL(file)
        urls.push(url)
        try {
          loaded.push(await loadImage(url))
        } catch {
          loaded.push(null)
          if (!cancelled) setError(`“${file.name}” could not be decoded as an image.`)
        }
      }
      if (!cancelled) setImages(loaded)
    }

    void load()
    return () => {
      cancelled = true
      for (const url of urls) URL.revokeObjectURL(url)
    }
  }, [files])

  return { images, error }
}

export default function SpriteSheetMakerTool(_props: ToolComponentProps) {
  const [mode, setMode] = useState<Mode>('frames')
  const [files, setFiles] = useState<File[]>([])
  const [columns, setColumns] = useState(4)
  const [rows, setRows] = useState(4)
  const [cellWidth, setCellWidth] = useState(64)
  const [cellHeight, setCellHeight] = useState(64)
  const [autoCell, setAutoCell] = useState(true)
  const [padding, setPadding] = useState(0)
  const [background, setBackground] = useState('#00000000')
  const [format, setFormat] = useState<OutputType>('png')
  const [sheetBlob, setSheetBlob] = useState<Blob | null>(null)
  const [zipBlob, setZipBlob] = useState<Blob | null>(null)
  const [frames, setFrames] = useState<SpriteFrame[]>([])
  const [layout, setLayout] = useState<SpriteLayout | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { images, error: imageError } = useImages(files)
  const sheetUrl = useBlobUrl(sheetBlob)

  /** The largest picture in the set, used when the cell size is automatic. */
  const largest = useMemo(() => {
    let width = 0
    let height = 0
    for (const image of images) {
      if (!image) continue
      width = Math.max(width, image.naturalWidth)
      height = Math.max(height, image.naturalHeight)
    }
    return { width, height }
  }, [images])

  const usable = useMemo(
    () => images.filter((image): image is HTMLImageElement => image !== null),
    [images],
  )

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (mode === 'frames') {
        if (usable.length === 0) {
          setSheetBlob(null)
          setZipBlob(null)
          setFrames([])
          setLayout(null)
          return
        }
      } else if (!images[0]) {
        setSheetBlob(null)
        setZipBlob(null)
        setFrames([])
        setLayout(null)
        return
      }

      try {
        let sheetCanvas: HTMLCanvasElement
        let frameList: SpriteFrame[]
        let grid: SpriteLayout

        if (mode === 'frames') {
          const cellW = autoCell ? Math.max(1, largest.width) : cellWidth
          const cellH = autoCell ? Math.max(1, largest.height) : cellHeight
          grid = planGrid(usable.length, columns, cellW, cellH, padding)
          sheetCanvas = createCanvas(grid.sheetWidth, grid.sheetHeight)
          const ctx = getContext(sheetCanvas)
          ctx.fillStyle = background
          ctx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height)

          const slots = gridFrames(grid, usable.length)
          frameList = []
          usable.forEach((image, index) => {
            const slot = slots[index]
            // Each picture is centred inside its cell so the sheet looks tidy.
            const drawX = slot.x + Math.round((slot.width - image.naturalWidth) / 2)
            const drawY = slot.y + Math.round((slot.height - image.naturalHeight) / 2)
            ctx.drawImage(image, drawX, drawY)
            frameList.push({
              name: `frame_${String(index).padStart(3, '0')}`,
              x: drawX,
              y: drawY,
              width: image.naturalWidth,
              height: image.naturalHeight,
              source: files[index]?.name,
            })
          })
        } else {
          const image = images[0]
          if (!image) throw new Error('That picture could not be decoded as an image.')
          const cut = sliceSheet(image.naturalWidth, image.naturalHeight, {
            mode: 'fixed',
            columns,
            rows,
            cellWidth,
            cellHeight,
          })
          sheetCanvas = createCanvas(image.naturalWidth, image.naturalHeight)
          const ctx = getContext(sheetCanvas)
          ctx.drawImage(image, 0, 0)
          frameList = cut.frames
          grid = {
            columns: cut.columns,
            rows: cut.rows,
            cellWidth: cut.cellWidth,
            cellHeight: cut.cellHeight,
            padding: 0,
            sheetWidth: sheetCanvas.width,
            sheetHeight: sheetCanvas.height,
          }
        }

        // Cut every frame out of the sheet as its own PNG.
        const entries: Array<{ name: string; data: Blob }> = []
        for (const frame of frameList) {
          const cell = createCanvas(frame.width, frame.height)
          const cellCtx = getContext(cell)
          cellCtx.drawImage(
            sheetCanvas,
            frame.x,
            frame.y,
            frame.width,
            frame.height,
            0,
            0,
            frame.width,
            frame.height,
          )
          const blob = await encodeCanvas(cell, OUTPUT_TYPES[format])
          entries.push({ name: `${frame.name}.png`, data: blob })
        }

        const sheet = await encodeCanvas(sheetCanvas, OUTPUT_TYPES[format])
        const zip = await createZip(entries)

        if (!cancelled) {
          setSheetBlob(sheet)
          setZipBlob(zip)
          setFrames(frameList)
          setLayout(grid)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setSheetBlob(null)
          setZipBlob(null)
          setError(cause instanceof Error ? cause.message : 'The sprite sheet could not be built.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [
    autoCell,
    background,
    cellHeight,
    cellWidth,
    columns,
    files,
    format,
    images,
    largest,
    mode,
    padding,
    rows,
    usable,
  ])

  const reset = useCallback(() => {
    setFiles([])
    setSheetBlob(null)
    setZipBlob(null)
    setFrames([])
    setLayout(null)
    setError(null)
  }, [])

  const frameArea = frames.reduce((total, frame) => total + frame.width * frame.height, 0)
  const sheetName = 'sprite-sheet'

  return (
    <ToolShell
      inputTitle="Your pictures"
      outputTitle="Result"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <SelectField
            label="Source"
            value={mode}
            onChange={(value) => {
              setMode(value as Mode)
              setFiles([])
            }}
            options={[
              { value: 'frames', label: 'Separate pictures — pack them into a sheet' },
              { value: 'sheet', label: 'One picture — cut it into frames' },
            ]}
            hint={
              mode === 'frames'
                ? 'Drop in every frame of an animation and they are laid out in a grid.'
                : 'Drop in a sheet that has already been cut into equal cells.'
            }
          />

          {mode === 'frames' ? (
            <>
              <NumberField
                label="Columns"
                value={columns}
                onChange={setColumns}
                min={1}
                max={64}
                suffix="cols"
                hint="More columns than rows keeps a wide animation wide."
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={autoCell}
                  onChange={(event) => setAutoCell(event.target.checked)}
                />
                Size every cell to the largest picture
              </label>
              {!autoCell && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <NumberField
                    label="Cell width"
                    value={cellWidth}
                    onChange={setCellWidth}
                    min={1}
                    max={4096}
                    suffix="px"
                  />
                  <NumberField
                    label="Cell height"
                    value={cellHeight}
                    onChange={setCellHeight}
                    min={1}
                    max={4096}
                    suffix="px"
                  />
                </div>
              )}
            </>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <NumberField
                  label="Columns"
                  value={columns}
                  onChange={setColumns}
                  min={1}
                  max={64}
                  suffix="cols"
                />
                <NumberField
                  label="Rows"
                  value={rows}
                  onChange={setRows}
                  min={1}
                  max={64}
                  suffix="rows"
                />
                <NumberField
                  label="Cell width"
                  value={cellWidth}
                  onChange={setCellWidth}
                  min={1}
                  max={4096}
                  suffix="px"
                />
                <NumberField
                  label="Cell height"
                  value={cellHeight}
                  onChange={setCellHeight}
                  min={1}
                  max={4096}
                  suffix="px"
                />
              </div>
              <p className="hint">
                The picture is cut into columns × rows equal cells. The cell size shown is the
                size of one cell, not a crop.
              </p>
            </>
          )}

          {mode === 'frames' && (
            <SliderField
              label="Gap between cells"
              value={padding}
              onChange={setPadding}
              min={0}
              max={32}
              step={1}
              format={(value) => `${value}px`}
            />
          )}

          {mode === 'frames' && (
            <ColorField
              label="Sheet background"
              value={background}
              onChange={setBackground}
              hint="Use a transparent background by typing 00000000."
            />
          )}

          <SelectField
            label="Output format"
            value={format}
            onChange={(value) => setFormat(value as OutputType)}
            options={[
              { value: 'png', label: 'PNG — lossless, keeps transparency' },
              { value: 'jpeg', label: 'JPEG — smaller, no transparency' },
              { value: 'webp', label: 'WebP — small, keeps transparency' },
            ]}
          />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(incoming) => {
              if (mode === 'frames') {
                setFiles(incoming)
              } else {
                setFiles(incoming.slice(0, 1))
              }
            }}
            accept="image/*"
            multiple={mode === 'frames'}
            label={
              mode === 'frames'
                ? 'Drop the frames here'
                : 'Drop the picture to cut up here'
            }
            hint={
              mode === 'frames'
                ? 'Select every frame of the animation at once'
                : 'The picture is cut into equal cells'
            }
          />

          {files.length > 0 && (
            <ul className="flex flex-col gap-1 text-xs">
              {files.slice(0, 12).map((file, index) => (
                <li key={`${file.name}-${index}`} className="truncate font-mono">
                  {file.name}
                </li>
              ))}
              {files.length > 12 && <li className="text-ink-400">…and {files.length - 12} more</li>}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <ResetButton onReset={reset} />
          </div>
          {imageError && <ErrorState message={imageError} />}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}

          <StatRow>
            <StatBox label="Frames" value={String(frames.length)} tone="yellow" />
            <StatBox
              label="Sheet"
              value={layout ? `${layout.sheetWidth} × ${layout.sheetHeight} px` : '—'}
              tone="blue"
            />
            <StatBox
              label="Frame size"
              value={layout ? `${layout.cellWidth} × ${layout.cellHeight} px` : '—'}
              tone="mint"
            />
            <StatBox
              label="Sheet size"
              value={formatBytes(sheetBlob?.size ?? 0)}
              tone="coral"
            />
          </StatRow>

          {sheetUrl ? (
            <ImagePreview src={sheetUrl} alt="Sprite sheet preview" caption="The sprite sheet" />
          ) : (
            <p className="text-sm text-ink-400">
              {mode === 'frames'
                ? 'Add some pictures to build a sheet.'
                : 'Add a picture to cut it into frames.'}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <DownloadBlobButton
              blob={sheetBlob}
              filename={withExtension(sheetName, OUTPUT_EXTENSIONS[format])}
              label="Download the sheet"
            />
            <DownloadBlobButton
              blob={zipBlob}
              filename="sprite-frames.zip"
              label="Download the frames (ZIP)"
              variant="secondary"
            />
            <Button
              variant="default"
              size="md"
              disabled={frames.length === 0}
              onClick={() =>
                downloadText(
                  texturePackerJson(frames, {
                    image: `${sheetName}.${OUTPUT_EXTENSIONS[format]}`,
                    width: layout?.sheetWidth ?? 0,
                    height: layout?.sheetHeight ?? 0,
                  }),
                  'sprite-sheet.json',
                  'application/json',
                )
              }
            >
              Download the JSON
            </Button>
            <Button
              variant="default"
              size="md"
              disabled={frames.length === 0}
              onClick={() => downloadText(framesCsv(frames), 'sprite-sheet.csv', 'text/csv')}
            >
              Download the CSV
            </Button>
          </div>

          {frames.length > 0 && (
            <div className="card-brutal overflow-hidden">
              <div className="max-h-[240px] overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-accent-yellow">
                    <tr>
                      <th className="px-2 py-1 font-display uppercase tracking-wide">Frame</th>
                      <th className="px-2 py-1 font-display uppercase tracking-wide">X</th>
                      <th className="px-2 py-1 font-display uppercase tracking-wide">Y</th>
                      <th className="px-2 py-1 font-display uppercase tracking-wide">W</th>
                      <th className="px-2 py-1 font-display uppercase tracking-wide">H</th>
                    </tr>
                  </thead>
                  <tbody>
                    {frames.slice(0, 40).map((frame) => (
                      <tr key={frame.name} className="border-t-2 border-ink/10">
                        <td className="px-2 py-1 font-mono">{frame.name}</td>
                        <td className="px-2 py-1 font-mono">{frame.x}</td>
                        <td className="px-2 py-1 font-mono">{frame.y}</td>
                        <td className="px-2 py-1 font-mono">{frame.width}</td>
                        <td className="px-2 py-1 font-mono">{frame.height}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {layout && (
            <p className="hint">
              {wastedPixels(layout, frameArea).toLocaleString()} of the{' '}
              {(layout.sheetWidth * layout.sheetHeight).toLocaleString()} pixels on the sheet are
              empty. The JSON file is the TexturePacker format that Phaser, Cocos2d-x and Starling
              read.
            </p>
          )}
        </>
      }
    />
  )
}
