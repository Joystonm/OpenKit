import { useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { formatBytes } from '@/utils/download'
import { createCanvas, getContext } from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useImageFile,
} from './lib/workspace'
import {
  buildLuminanceField,
  buildMaskField,
  contoursToSvg,
  quantizePixels,
  rgbToHex,
  simplifyContours,
  smoothContours,
  traceContours,
  type ContourGroup,
} from './lib/vectorize'

/**
 * Trace a bitmap into an SVG.
 *
 * In silhouette mode the picture is sampled into a luminance field and the
 * level set at the chosen threshold is traced with marching squares. In
 * colour mode the picture is reduced to a palette and every colour is traced
 * as its own shape — the way a vectoriser handles a flat logo.
 *
 * Nothing is uploaded — the whole trace happens in this tab.
 */
export default function ImageVectorizer(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [mode, setMode] = useState<'silhouette' | 'colour'>('silhouette')
  const [detail, setDetail] = useState(240)
  const [threshold, setThreshold] = useState(128)
  const [colours, setColours] = useState(6)
  const [smoothing, setSmoothing] = useState(2)
  const [minArea, setMinArea] = useState(12)

  const [svg, setSvg] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [stats, setStats] = useState({ contours: 0, points: 0, palette: 0 })
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    if (!img) {
      setSvg(null)
      setBlob(null)
      setStats({ contours: 0, points: 0, palette: 0 })
      return
    }

    const run = async () => {
      try {
        const width = img.naturalWidth
        const height = img.naturalHeight

        // Read the picture once.
        const source = createCanvas(width, height)
        const sourceCtx = getContext(source)
        sourceCtx.drawImage(img, 0, 0)
        const pixels = sourceCtx.getImageData(0, 0, width, height)

        const groups: ContourGroup[] = []
        let gridWidth = detail
        let gridHeight = detail

        if (mode === 'silhouette') {
          const field = buildLuminanceField(pixels.data, width, height, detail)
          gridWidth = field.width
          gridHeight = field.height

          const traced = traceContours(field, { threshold, minArea })
          const prepared = smoothContours(simplifyContours(traced, 0.35), smoothing)
          groups.push({ fill: '#171717', contours: prepared })
        } else {
          const quantised = quantizePixels(pixels.data, colours)

          for (let index = 0; index < quantised.palette.length; index += 1) {
            const mask = buildMaskField(quantised.indices, width, height, detail, index)
            gridWidth = mask.width
            gridHeight = mask.height

            const traced = traceContours(mask, { threshold: 0.5, minArea })
            if (traced.length === 0) continue

            const prepared = smoothContours(simplifyContours(traced, 0.35), smoothing)
            groups.push({ fill: rgbToHex(quantised.palette[index]), contours: prepared })
          }
        }

        const document = contoursToSvg(groups, gridWidth, gridHeight)

        if (cancelled) return

        const contourCount = groups.reduce((sum, group) => sum + group.contours.length, 0)
        const pointCount = groups.reduce(
          (sum, group) => sum + group.contours.reduce((n, contour) => n + contour.points.length, 0),
          0,
        )

        setSvg(document)
        setBlob(new Blob([document], { type: 'image/svg+xml;charset=utf-8' }))
        setStats({ contours: contourCount, points: pointCount, palette: groups.length })
        setError(null)
      } catch (cause) {
        if (!cancelled) {
          setSvg(null)
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The image could not be traced.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, detail, threshold, smoothing, minArea, mode, colours])

  // Render the SVG for the preview pane.
  useEffect(() => {
    if (!svg) {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [svg])

  const filename = useMemo(() => {
    if (!file) return 'vectorized.svg'
    return `${file.name.replace(/\.[^.]+$/, '')}.svg`
  }, [file])

  return (
    <ToolShell
      inputTitle="Picture"
      outputTitle="Vector output"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Trace mode"
            value={mode}
            onChange={(value) => setMode(value as 'silhouette' | 'colour')}
            options={[
              { value: 'silhouette', label: 'Silhouette — one threshold' },
              { value: 'colour', label: 'Colour — one shape per colour' },
            ]}
            hint={
              mode === 'colour'
                ? 'The picture is reduced to a palette and each colour is traced separately.'
                : 'Everything darker than the threshold becomes one shape.'
            }
          />
          {mode === 'colour' ? (
            <SliderField
              label="Colours"
              value={colours}
              onChange={setColours}
              min={2}
              max={16}
              step={1}
              format={(value) => `${value}`}
              hint="How many flat colours the trace keeps."
            />
          ) : (
            <SliderField
              label="Threshold"
              value={threshold}
              onChange={setThreshold}
              min={0}
              max={255}
              step={1}
              format={(value) => `${value}`}
              hint="Luminance level that separates ink from background."
            />
          )}
          <SliderField
            label="Trace detail"
            value={detail}
            onChange={setDetail}
            min={60}
            max={600}
            step={20}
            format={(value) => `${value} px grid`}
            hint="The picture is sampled onto a grid of this size before tracing."
          />
          <SliderField
            label="Smoothing"
            value={smoothing}
            onChange={setSmoothing}
            min={0}
            max={4}
            step={1}
            format={(value) => (value === 0 ? 'none' : `${value}×`)}
            hint="Corner cutting rounds the traced outlines."
          />
          <SliderField
            label="Smallest shape"
            value={minArea}
            onChange={setMinArea}
            min={0}
            max={200}
            step={1}
            format={(value) => `${value} cells`}
            hint="Shapes smaller than this are dropped as speckle."
          />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to vectorise"
            hint="Logos and flat shapes trace best — a PNG with transparency works well"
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

          {svg && (
            <StatRow>
              <StatBox label="Contours" value={stats.contours} tone="mint" />
              <StatBox label="Points" value={stats.points} tone="yellow" />
              <StatBox
                label={mode === 'colour' ? 'Colours' : 'Paths'}
                value={mode === 'colour' ? stats.palette : stats.contours}
                tone="coral"
              />
              <StatBox label="SVG size" value={formatBytes(blob?.size ?? 0)} />
            </StatRow>
          )}

          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Vectorised preview"
              caption="Traced outline — download the SVG to edit it in a vector editor"
            />
          )}

          <div className="flex flex-wrap gap-2">
            <DownloadBlobButton
              blob={blob}
              filename={filename}
              label="Download SVG"
              variant="primary"
            />
            <Button
              variant="secondary"
              disabled={!svg}
              onClick={() => {
                if (!svg) return
                void navigator.clipboard?.writeText(svg)
              }}
            >
              Copy SVG markup
            </Button>
          </div>

          <p className="hint">
            The trace is a real marching-squares level set: the picture is sampled onto a grid,
            the level set is followed and the resulting paths are simplified and smoothed. It is a
            faithful silhouette, not an AI redraw — flat logos and diagrams come out best.
          </p>
        </>
      }
    />
  )
}
