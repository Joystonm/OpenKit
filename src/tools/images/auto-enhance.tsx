import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import {
  createCanvas,
  encodeCanvas,
  getContext,
  OUTPUT_EXTENSIONS,
  OUTPUT_LABELS,
  OUTPUT_TYPES,
  type OutputType,
} from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'

/**
 * Fix a flat, dull picture in one pass.
 *
 * The levels are stretched so the darkest and brightest real pixels reach
 * black and white, the colour cast is removed with a grey-world white
 * balance, and a contrast and saturation trim can be dialled in on top.
 */
export default function AutoEnhancePhotoTool(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [levels, setLevels] = useState(true)
  const [whiteBalance, setWhiteBalance] = useState(true)
  const [clipPercentile, setClipPercentile] = useState(0.5)
  const [contrast, setContrast] = useState(0)
  const [saturation, setSaturation] = useState(0)
  const [format, setFormat] = useState<OutputType>('png')
  const [quality, setQuality] = useState(90)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [report, setReport] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      setReport([])
      return
    }

    const run = async () => {
      try {
        const width = img.naturalWidth
        const height = img.naturalHeight

        const source = createCanvas(width, height)
        const sourceCtx = getContext(source)
        sourceCtx.drawImage(img, 0, 0)
        const image = sourceCtx.getImageData(0, 0, width, height)

        const data = image.data
        const notes: string[] = []

        // Gather the channel statistics the corrections need.
        const histograms: Uint32Array[] = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]
        let visible = 0
        let redSum = 0
        let greenSum = 0
        let blueSum = 0

        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 8) continue
          histograms[0][data[i]] += 1
          histograms[1][data[i + 1]] += 1
          histograms[2][data[i + 2]] += 1
          redSum += data[i]
          greenSum += data[i + 1]
          blueSum += data[i + 2]
          visible += 1
        }

        if (visible === 0) {
          throw new Error('This picture has no visible pixels to enhance.')
        }

        // The black and white points, ignoring a small share of the extremes
        // so one stray pixel does not set the whole range.
        let lowPoints = [255, 255, 255]
        let highPoints = [0, 0, 0]
        if (levels) {
          const clip = clipPercentile / 100
          const total = visible
          const lowTarget = total * clip
          const highTarget = total * (1 - clip)

          for (let channel = 0; channel < 3; channel += 1) {
            const histogram = histograms[channel]
            let running = 0
            let low = 0
            for (let bin = 0; bin < 256; bin += 1) {
              running += histogram[bin]
              if (running >= lowTarget) {
                low = bin
                break
              }
            }
            running = 0
            let high = 255
            for (let bin = 0; bin < 256; bin += 1) {
              running += histogram[bin]
              if (running >= highTarget) {
                high = bin
                break
              }
            }
            lowPoints[channel] = low
            highPoints[channel] = high
          }
          notes.push(
            `Levels stretched from ${lowPoints.join('/')} to ${highPoints.join('/')} (${clipPercentile}% clipped).`,
          )
        }

        // Grey-world white balance: scale each channel so the average colour
        // is neutral.
        const gains = [1, 1, 1]
        if (whiteBalance) {
          const meanRed = redSum / visible
          const meanGreen = greenSum / visible
          const meanBlue = blueSum / visible
          const average = (meanRed + meanGreen + meanBlue) / 3
          if (meanRed > 0 && meanGreen > 0 && meanBlue > 0) {
            gains[0] = average / meanRed
            gains[1] = average / meanGreen
            gains[2] = average / meanBlue
            notes.push(
              `White balance gains: R ${gains[0].toFixed(2)}×, G ${gains[1].toFixed(2)}×, B ${gains[2].toFixed(2)}×.`,
            )
          }
        }

        const contrastFactor = Math.tan(((contrast + 100) / 200) * (Math.PI / 4))
        const saturationFactor = 1 + saturation / 100

        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 8) continue

          let red = data[i] * gains[0]
          let green = data[i + 1] * gains[1]
          let blue = data[i + 2] * gains[2]

          if (levels) {
            for (let channel = 0; channel < 3; channel += 1) {
              const low = lowPoints[channel]
              const high = highPoints[channel]
              const value = channel === 0 ? red : channel === 1 ? green : blue
              const stretched =
                high > low ? ((value - low) / (high - low)) * 255 : value
              if (channel === 0) red = stretched
              else if (channel === 1) green = stretched
              else blue = stretched
            }
          }

          if (contrast !== 0) {
            // Contrast pivots around mid grey.
            red = (red - 128) * contrastFactor + 128
            green = (green - 128) * contrastFactor + 128
            blue = (blue - 128) * contrastFactor + 128
          }

          if (saturation !== 0) {
            const luma = 0.299 * red + 0.587 * green + 0.114 * blue
            red = luma + (red - luma) * saturationFactor
            green = luma + (green - luma) * saturationFactor
            blue = luma + (blue - luma) * saturationFactor
          }

          data[i] = Math.max(0, Math.min(255, red))
          data[i + 1] = Math.max(0, Math.min(255, green))
          data[i + 2] = Math.max(0, Math.min(255, blue))
        }

        const out = createCanvas(width, height)
        const outCtx = getContext(out)
        outCtx.putImageData(image, 0, 0)

        const result = await encodeCanvas(
          out,
          OUTPUT_TYPES[format],
          format === 'png' ? undefined : quality / 100,
        )
        if (!cancelled) {
          setBlob(result)
          setReport(notes)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The picture could not be enhanced.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, levels, whiteBalance, clipPercentile, contrast, saturation, format, quality])

  return (
    <ToolShell
      inputTitle="Picture"
      outputTitle="Enhanced picture"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Corrections"
            value={`${levels ? 'levels ' : ''}${whiteBalance ? 'balance' : ''}`.trim() || 'none'}
            onChange={(value) => {
              const parts = value.split(' ').filter(Boolean)
              setLevels(parts.includes('levels'))
              setWhiteBalance(parts.includes('balance'))
            }}
            options={[
              { value: 'levels balance', label: 'Levels and white balance' },
              { value: 'levels', label: 'Levels only' },
              { value: 'balance', label: 'White balance only' },
              { value: 'none', label: 'Neither' },
            ]}
          />
          {levels && (
            <SliderField
              label="Clipping"
              value={clipPercentile}
              onChange={setClipPercentile}
              min={0}
              max={5}
              step={0.1}
              format={(value) => `${value}%`}
              hint="Share of the brightest and darkest pixels ignored when setting the range."
            />
          )}
          <SliderField
            label="Contrast"
            value={contrast}
            onChange={setContrast}
            min={-50}
            max={50}
            step={1}
            format={(value) => `${value > 0 ? '+' : ''}${value}`}
          />
          <SliderField
            label="Saturation"
            value={saturation}
            onChange={setSaturation}
            min={-100}
            max={100}
            step={1}
            format={(value) => `${value > 0 ? '+' : ''}${value}%`}
          />
          <SelectField
            label="Output format"
            value={format}
            onChange={(value) => setFormat(value as OutputType)}
            options={[
              { value: 'png', label: 'PNG — lossless' },
              { value: 'jpeg', label: 'JPEG — smaller' },
              { value: 'webp', label: 'WebP — smallest' },
            ]}
          />
          {format !== 'png' && (
            <SliderField
              label="Quality"
              value={quality}
              onChange={setQuality}
              min={10}
              max={100}
              step={1}
              format={(value) => `${value}%`}
            />
          )}
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop a flat or dull photo"
            hint="Levels, white balance, contrast and saturation in one pass"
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
              <StatBox label="Original" value={`${img.naturalWidth} × ${img.naturalHeight}`} />
              <StatBox
                label="Corrections"
                value={
                  [levels && 'levels', whiteBalance && 'balance', contrast !== 0 && 'contrast', saturation !== 0 && 'saturation']
                    .filter(Boolean)
                    .join(', ') || 'none'
                }
                tone="coral"
              />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview src={previewUrl} alt="Enhanced preview" caption="Enhanced preview" />
          )}
          {report.length > 0 && (
            <ul className="flex flex-col gap-1 border-2 border-ink bg-accent-blue/20 px-3 py-2 text-[13px]">
              {report.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
          <DownloadBlobButton
            blob={blob}
            filename={
              file
                ? `${file.name.replace(/\.[^.]+$/, '')}.${OUTPUT_EXTENSIONS[format]}`
                : `enhanced.${OUTPUT_EXTENSIONS[format]}`
            }
            label="Download enhanced picture"
          />
        </>
      }
    />
  )
}
