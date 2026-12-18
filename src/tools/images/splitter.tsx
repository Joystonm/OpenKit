import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, safeFilename } from '@/utils/download'
import { createCanvas, getContext } from './lib/canvas'
import { createZip } from './lib/zip'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'

type SplitMode = 'vertical' | 'horizontal' | 'grid'

interface Piece {
  name: string
  blob: Blob
  width: number
  height: number
}

/** Cut an image into strips or a grid of tiles. */
export default function ImageSplitter(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [mode, setMode] = useState<SplitMode>('vertical')
  const [count, setCount] = useState(4)
  const [rows, setRows] = useState(2)
  const [columns, setColumns] = useState(2)
  const [pieces, setPieces] = useState<Piece[]>([])
  const [zip, setZip] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const firstUrl = useBlobUrl(pieces[0]?.blob ?? null)

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setPieces([])
      setZip(null)
      return
    }

    const run = async () => {
      try {
        const width = img.naturalWidth
        const height = img.naturalHeight
        const base = safeFilename((file?.name ?? 'image').replace(/\.[^.]+$/, ''))

        const results: Piece[] = []

        const cut = async (
          sx: number,
          sy: number,
          sw: number,
          sh: number,
          name: string,
        ) => {
          const pieceWidth = Math.max(1, Math.round(sw))
          const pieceHeight = Math.max(1, Math.round(sh))
          const canvas = createCanvas(pieceWidth, pieceHeight)
          const ctx = getContext(canvas)
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, pieceWidth, pieceHeight)
          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), 'image/png'),
          )
          if (!blob) throw new Error(`The piece “${name}” could not be encoded.`)
          results.push({ name, blob, width: pieceWidth, height: pieceHeight })
        }

        if (mode === 'vertical') {
          const total = Math.max(1, Math.min(30, Math.round(count)))
          const step = width / total
          for (let i = 0; i < total; i += 1) {
            await cut(i * step, 0, step, height, `${base}-strip-${i + 1}.png`)
          }
        } else if (mode === 'horizontal') {
          const total = Math.max(1, Math.min(30, Math.round(count)))
          const step = height / total
          for (let i = 0; i < total; i += 1) {
            await cut(0, i * step, width, step, `${base}-strip-${i + 1}.png`)
          }
        } else {
          const gridRows = Math.max(1, Math.min(20, Math.round(rows)))
          const gridColumns = Math.max(1, Math.min(20, Math.round(columns)))
          const stepX = width / gridColumns
          const stepY = height / gridRows
          for (let r = 0; r < gridRows; r += 1) {
            for (let c = 0; c < gridColumns; c += 1) {
              await cut(
                c * stepX,
                r * stepY,
                stepX,
                stepY,
                `${base}-tile-${r + 1}-${c + 1}.png`,
              )
            }
          }
        }

        const archive = await createZip(
          results.map((piece) => ({ name: piece.name, data: piece.blob })),
        )

        if (!cancelled) {
          setPieces(results)
          setZip(archive)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setPieces([])
          setZip(null)
          setError(cause instanceof Error ? cause.message : 'The image could not be split.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, file, mode, count, rows, columns])

  const totalBytes = pieces.reduce((sum, piece) => sum + piece.blob.size, 0)

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Pieces"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Split mode"
            value={mode}
            onChange={(value) => setMode(value as SplitMode)}
            options={[
              { value: 'vertical', label: 'Vertical strips' },
              { value: 'horizontal', label: 'Horizontal strips' },
              { value: 'grid', label: 'Grid of tiles' },
            ]}
          />
          {mode === 'grid' ? (
            <>
              <SliderField
                label="Rows"
                value={rows}
                onChange={setRows}
                min={1}
                max={20}
                step={1}
                format={(value) => `${value}`}
              />
              <SliderField
                label="Columns"
                value={columns}
                onChange={setColumns}
                min={1}
                max={20}
                step={1}
                format={(value) => `${value}`}
              />
            </>
          ) : (
            <SliderField
              label="Number of strips"
              value={count}
              onChange={setCount}
              min={2}
              max={30}
              step={1}
              format={(value) => `${value}`}
            />
          )}
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to split"
            hint="Each piece is cut from the original pixels — no re-compression"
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
                label="Original"
                value={`${img.naturalWidth} × ${img.naturalHeight}`}
              />
              <StatBox label="Pieces" value={String(pieces.length)} tone="blue" />
              <StatBox
                label="Piece size"
                value={
                  pieces[0] ? `${pieces[0].width} × ${pieces[0].height}` : '—'
                }
                tone="yellow"
              />
              <StatBox label="Total size" value={formatBytes(totalBytes)} tone="mint" />
            </StatRow>
          )}
          {firstUrl && (
            <ImagePreview
              src={firstUrl}
              alt="First split piece"
              caption={`Preview of the first of ${pieces.length} pieces`}
            />
          )}
          {pieces.length > 0 && (
            <>
              <DownloadBlobButton
                blob={zip}
                filename={`${safeFilename((file?.name ?? 'image').replace(/\.[^.]+$/, ''))}-pieces.zip`}
                label="Download all pieces (zip)"
                variant="primary"
              />
              <details className="card-brutal p-3">
                <summary className="cursor-pointer font-display text-sm font-bold">
                  Individual pieces ({pieces.length})
                </summary>
                <ul className="mt-3 flex flex-col gap-2">
                  {pieces.map((piece) => (
                    <li
                      key={piece.name}
                      className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 pb-2"
                    >
                      <span className="min-w-0 truncate font-mono text-xs">{piece.name}</span>
                      <span className="font-mono text-[10px] text-ink-600">
                        {piece.width} × {piece.height} · {formatBytes(piece.blob.size)}
                      </span>
                      <DownloadBlobButton
                        blob={piece.blob}
                        filename={piece.name}
                        label="Download"
                        size="sm"
                        variant="secondary"
                      />
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </>
      }
    />
  )
}
