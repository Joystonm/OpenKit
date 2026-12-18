import { useEffect, useMemo, useRef, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { createCanvas, getContext } from './lib/canvas'
import { ResetButton, SelectField, useImageFile } from './lib/workspace'

/** Statistics for one channel. */
interface ChannelStats {
  min: number
  max: number
  mean: number
  median: number
  stdDev: number
}

/** A histogram with 256 bins. */
type Histogram = Uint32Array

/**
 * Show the tone distribution of a picture.
 *
 * The histogram is computed from the actual pixels — the same numbers a
 * colour-grading tool shows — and drawn as a chart, with the statistics for
 * each channel listed underneath.
 */
export default function ImageHistogramTool(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [channel, setChannel] = useState<'rgb' | 'luma'>('rgb')
  const [histogram, setHistogram] = useState<{
    red: Histogram
    green: Histogram
    blue: Histogram
    luma: Histogram
  } | null>(null)
  const [stats, setStats] = useState<Record<string, ChannelStats> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setHistogram(null)
      setStats(null)
      return
    }

    const run = () => {
      try {
        const width = img.naturalWidth
        const height = img.naturalHeight

        const source = createCanvas(width, height)
        const ctx = getContext(source)
        ctx.drawImage(img, 0, 0)
        const { data } = ctx.getImageData(0, 0, width, height)

        const red: Histogram = new Uint32Array(256)
        const green: Histogram = new Uint32Array(256)
        const blue: Histogram = new Uint32Array(256)
        const luma: Histogram = new Uint32Array(256)
        const lumaValues: number[] = []

        let redSum = 0
        let greenSum = 0
        let blueSum = 0
        let lumaSum = 0
        let lumaSquaredSum = 0
        let redMin = 255
        let redMax = 0
        let greenMin = 255
        let greenMax = 0
        let blueMin = 255
        let blueMax = 0

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          // Fully transparent pixels say nothing about the tone, so they are
          // left out of the statistics.
          if (data[i + 3] < 8) continue

          red[r] += 1
          green[g] += 1
          blue[b] += 1

          const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b)
          luma[l] += 1
          lumaValues.push(l)

          redSum += r
          greenSum += g
          blueSum += b
          lumaSum += l
          lumaSquaredSum += l * l

          if (r < redMin) redMin = r
          if (r > redMax) redMax = r
          if (g < greenMin) greenMin = g
          if (g > greenMax) greenMax = g
          if (b < blueMin) blueMin = b
          if (b > blueMax) blueMax = b
        }

        const count = lumaValues.length
        if (count === 0) {
          throw new Error('This picture has no visible pixels to measure.')
        }

        lumaValues.sort((a, b) => a - b)
        const median = lumaValues[Math.floor(count / 2)]

        if (cancelled) return

        setHistogram({ red, green, blue, luma })
        setStats({
          red: summarise(red, redSum, count, redMin, redMax),
          green: summarise(green, greenSum, count, greenMin, greenMax),
          blue: summarise(blue, blueSum, count, blueMin, blueMax),
          luma: summarise(luma, lumaSum, count, 0, 255, median),
        })
        setError(null)
      } catch (cause) {
        if (!cancelled) {
          setHistogram(null)
          setStats(null)
          setError(cause instanceof Error ? cause.message : 'The histogram could not be read.')
        }
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [img])

  // Draw the chart whenever the data or the selected channel changes.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !histogram) return

    const ctx = getContext(canvas)
    const width = canvas.width
    const height = canvas.height

    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, width, height)

    // Grid lines.
    ctx.strokeStyle = '#E3E0D8'
    ctx.lineWidth = 1
    for (let i = 1; i < 4; i += 1) {
      const y = Math.round((height / 4) * i) + 0.5
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }

    const series: { data: Histogram; colour: string }[] =
      channel === 'rgb'
        ? [
            { data: histogram.red, colour: '#FF8066' },
            { data: histogram.green, colour: '#9FE3BE' },
            { data: histogram.blue, colour: '#78A9FF' },
          ]
        : [{ data: histogram.luma, colour: '#171717' }]

    // The tallest bar sets the scale, so the shape stays comparable.
    let peak = 0
    for (const entry of series) {
      for (const value of entry.data) {
        if (value > peak) peak = value
      }
    }
    if (peak === 0) return

    for (const entry of series) {
      ctx.fillStyle = entry.colour
      ctx.globalAlpha = channel === 'rgb' ? 0.55 : 1
      for (let bin = 0; bin < 256; bin += 1) {
        const value = entry.data[bin]
        if (value === 0) continue
        const barHeight = Math.max(1, Math.round((value / peak) * (height - 2)))
        const x = Math.round((bin / 256) * width)
        const barWidth = Math.max(1, Math.round(width / 256))
        ctx.fillRect(x, height - barHeight, barWidth, barHeight)
      }
    }
    ctx.globalAlpha = 1
  }, [histogram, channel])

  const channelRows = useMemo(() => {
    if (!stats) return []
    if (channel === 'rgb') {
      return [
        { name: 'Red', stats: stats.red, colour: '#FF8066' },
        { name: 'Green', stats: stats.green, colour: '#9FE3BE' },
        { name: 'Blue', stats: stats.blue, colour: '#78A9FF' },
      ]
    }
    return [{ name: 'Luminance', stats: stats.luma, colour: '#171717' }]
  }, [stats, channel])

  return (
    <ToolShell
      inputTitle="Picture"
      outputTitle="Tone distribution"
      inputAccent="coral"
      outputAccent="blue"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Channels"
            value={channel}
            onChange={(value) => setChannel(value as 'rgb' | 'luma')}
            options={[
              { value: 'rgb', label: 'Red, green and blue' },
              { value: 'luma', label: 'Luminance only' },
            ]}
          />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to measure"
            hint="The histogram is read from the pixels themselves"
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
          {histogram && (
            <>
              <canvas
                ref={canvasRef}
                width={720}
                height={280}
                className="w-full border-2 border-ink bg-card"
                role="img"
                aria-label="Histogram of the picture's tone distribution"
              />
              <p className="hint">
                0 on the left is black, 255 on the right is white. A chart crowded at the left
                means a dark picture; one pushed to the right means a bright one.
              </p>

              {channelRows.map((row) => (
                <StatRow key={row.name}>
                  <StatBox label={`${row.name} mean`} value={row.stats.mean.toFixed(1)} tone="yellow" />
                  <StatBox label={`${row.name} median`} value={row.stats.median.toFixed(0)} tone="blue" />
                  <StatBox label={`${row.name} range`} value={`${row.stats.min}–${row.stats.max}`} />
                  <StatBox
                    label={`${row.name} deviation`}
                    value={row.stats.stdDev.toFixed(1)}
                    tone="coral"
                    hint="standard deviation"
                  />
                </StatRow>
              ))}
            </>
          )}
        </>
      }
    />
  )
}

/** Summarise one channel from its histogram. */
function summarise(
  histogram: Histogram,
  sum: number,
  count: number,
  min: number,
  max: number,
  knownMedian?: number,
): ChannelStats {
  const mean = sum / count
  let variance = 0
  for (let bin = 0; bin < 256; bin += 1) {
    const deviation = bin - mean
    variance += deviation * deviation * histogram[bin]
  }
  variance /= count

  let median = knownMedian ?? 0
  if (knownMedian === undefined) {
    let running = 0
    for (let bin = 0; bin < 256; bin += 1) {
      running += histogram[bin]
      if (running >= count / 2) {
        median = bin
        break
      }
    }
  }

  return { min, max, mean, median, stdDev: Math.sqrt(variance) }
}
