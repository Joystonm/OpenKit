import { useEffect, useMemo, useRef, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadText } from '@/utils/download'
import { formatNumber, inferTypes, toCsv } from './csv-utils'
import { CsvError, CsvFileDrop, OptionSelect, ResetButton, useCsvFile } from './shared'

type ChartType = 'bar' | 'line' | 'area' | 'scatter'
type Aggregation = 'none' | 'sum' | 'average' | 'count' | 'min' | 'max'

/** Maximum number of rows fed into the renderer before sampling kicks in. */
const MAX_POINTS = 2000
/** Maximum number of bars / categories drawn on a categorical axis. */
const MAX_CATEGORIES = 60

const CHART_W = 780
const CHART_H = 400
const PAD = { top: 18, right: 24, bottom: 58, left: 66 }

const PLOT_LEFT = PAD.left
const PLOT_RIGHT = CHART_W - PAD.right
const PLOT_TOP = PAD.top
const PLOT_BOTTOM = CHART_H - PAD.bottom
const PLOT_W = PLOT_RIGHT - PLOT_LEFT
const PLOT_H = PLOT_BOTTOM - PLOT_TOP

const SERIES_COLORS = ['#FF8066', '#78A9FF', '#FFE45C', '#9FE3BE', '#C4A7FF', '#171717']

interface Series {
  name: string
  color: string
  values: number[]
}

interface ChartModel {
  /** 'categorical' means one slot per group, 'numeric' means a real x scale. */
  mode: 'categorical' | 'numeric'
  categories: string[]
  numericX: number[]
  series: Series[]
  /** Rows that could not be plotted. */
  skipped: number
  /** Categories dropped because there were too many. */
  droppedCategories: number
}

function aggregate(values: number[], mode: Aggregation): number {
  if (values.length === 0) return 0
  switch (mode) {
    case 'sum':
      return values.reduce((total, value) => total + value, 0)
    case 'average':
      return values.reduce((total, value) => total + value, 0) / values.length
    case 'count':
      return values.length
    case 'min':
      return Math.min(...values)
    case 'max':
      return Math.max(...values)
    default:
      return values[0]
  }
}

/** Format a number for an axis label. */
function axisNumber(value: number): string {
  if (!Number.isFinite(value)) return '—'
  if (Math.abs(value) >= 10000) return value.toExponential(1)
  return formatNumber(value, 2)
}

/** Trim a label so it fits on the axis. */
function shortenLabel(label: string, max = 14): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label
}

/**
 * Data Visualizer — bar, line, area and scatter charts drawn as inline SVG.
 *
 * No charting library is used: the geometry is computed here and rendered
 * directly.
 */
export default function DataVisualizerTool(_props: ToolComponentProps) {
  const { fileName, table, error, loading, delimiter, loadFile, reset } = useCsvFile()
  const [chartType, setChartType] = useState<ChartType>('bar')
  const [xIndex, setXIndex] = useState('0')
  const [ySelected, setYSelected] = useState<number[]>([])
  const [aggregation, setAggregation] = useState<Aggregation>('sum')
  const svgRef = useRef<SVGSVGElement | null>(null)

  const types = useMemo(() => inferTypes(table.headers, table.rows), [table])
  const numericColumns = useMemo(
    () =>
      types
        .map((type, index) => ({ type, index }))
        .filter((entry) => entry.type === 'integer' || entry.type === 'decimal')
        .map((entry) => entry.index),
    [types],
  )

  // Pick a sensible default Y column the first time a file is loaded.
  useEffect(() => {
    setYSelected((current) => (current.length > 0 ? current : numericColumns.slice(0, 1)))
  }, [numericColumns])

  const xColumn = Math.max(0, Math.min(table.headers.length - 1, Number(xIndex) || 0))
  const xIsNumeric = types[xColumn] === 'integer' || types[xColumn] === 'decimal'
  const aggregationAllowed = chartType !== 'scatter'

  const model = useMemo<ChartModel | null>(() => {
    if (table.headers.length === 0 || ySelected.length === 0) return null

    const total = table.rows.length
    const step = total > MAX_POINTS ? Math.ceil(total / MAX_POINTS) : 1
    const rows = step > 1 ? table.rows.filter((_, index) => index % step === 0) : table.rows

    const seriesNames = ySelected.map((index) => table.headers[index] ?? `Column ${index + 1}`)

    // ---- group the rows --------------------------------------------------
    interface Group {
      key: string
      values: number[][]
      numeric: number | null
      order: number
    }
    const groups = new Map<string, Group>()
    let skipped = 0

    rows.forEach((row) => {
      const rawX = (row[xColumn] ?? '').trim()
      if (rawX === '') {
        skipped += 1
        return
      }

      const numeric = xIsNumeric ? Number(rawX) : null
      const key = xIsNumeric ? String(numeric) : rawX

      const cells: number[] = []
      for (const yIndex of ySelected) {
        const cell = (row[yIndex] ?? '').trim()
        if (aggregation === 'count') {
          cells.push(1)
        } else {
          const value = Number(cell)
          if (cell === '' || !Number.isFinite(value)) {
            cells.push(Number.NaN)
          } else {
            cells.push(value)
          }
        }
      }

      let group = groups.get(key)
      if (!group) {
        group = { key, values: ySelected.map(() => []), numeric, order: groups.size }
        groups.set(key, group)
      }
      cells.forEach((value, seriesIndex) => {
        if (!Number.isFinite(value)) return
        group!.values[seriesIndex].push(value)
      })
    })

    const ordered = [...groups.values()]

    // ---- shape the result -------------------------------------------------
    if (aggregation === 'none') {
      // Every row is its own point.
      const points: Series[] = ySelected.map((_, seriesIndex) => ({
        name: seriesNames[seriesIndex],
        color: SERIES_COLORS[seriesIndex % SERIES_COLORS.length],
        values: [],
      }))
      const labels: string[] = []
      const numericX: number[] = []
      let index = 0
      rows.forEach((row) => {
        const rawX = (row[xColumn] ?? '').trim()
        if (rawX === '') return
        const usable = ySelected.every((yIndex) => {
          const cell = (row[yIndex] ?? '').trim()
          if (cell === '') return false
          const value = Number(cell)
          return Number.isFinite(value)
        })
        if (!usable) {
          skipped += 1
          return
        }
        ySelected.forEach((yIndex, seriesIndex) => {
          points[seriesIndex].values.push(Number((row[yIndex] ?? '').trim()))
        })
        if (xIsNumeric) numericX.push(Number(rawX))
        else {
          labels.push(rawX)
          numericX.push(index)
        }
        index += 1
      })

      if (xIsNumeric) {
        return {
          mode: 'numeric',
          categories: [],
          numericX,
          series: points,
          skipped,
          droppedCategories: 0,
        }
      }
      return {
        mode: 'categorical',
        categories: labels,
        numericX: [],
        series: points,
        skipped,
        droppedCategories: 0,
      }
    }

    // Aggregated mode: one slot per distinct X value.
    let working = ordered
    let droppedCategories = 0
    if (working.length > MAX_CATEGORIES) {
      // Keep the groups with the largest total so the chart stays readable.
      const scored = working
        .map((group) => ({
          group,
          score: group.values.reduce(
            (total, values) => total + values.reduce((sum, value) => sum + value, 0),
            0,
          ),
        }))
        .sort((a, b) => b.score - a.score)
      droppedCategories = working.length - MAX_CATEGORIES
      working = scored.slice(0, MAX_CATEGORIES).map((entry) => entry.group)
    }

    const series: Series[] = ySelected.map((_, seriesIndex) => ({
      name: seriesNames[seriesIndex],
      color: SERIES_COLORS[seriesIndex % SERIES_COLORS.length],
      values: working.map((group) => aggregate(group.values[seriesIndex], aggregation)),
    }))

    if (xIsNumeric) {
      const sorted = [...working].sort((a, b) => (a.numeric ?? 0) - (b.numeric ?? 0))
      const sortedSeries: Series[] = series.map((entry, seriesIndex) => ({
        ...entry,
        values: sorted.map((group) => aggregate(group.values[seriesIndex], aggregation)),
      }))
      return {
        mode: 'numeric',
        categories: [],
        numericX: sorted.map((group) => group.numeric ?? 0),
        series: sortedSeries,
        skipped,
        droppedCategories,
      }
    }

    return {
      mode: 'categorical',
      categories: working.map((group) => group.key),
      numericX: [],
      series,
      skipped,
      droppedCategories,
    }
  }, [table, ySelected, xColumn, xIsNumeric, aggregation])

  const sampled = table.rows.length > MAX_POINTS
  const sampleStep = sampled ? Math.ceil(table.rows.length / MAX_POINTS) : 1

  const yRange = useMemo(() => {
    if (!model) return { min: 0, max: 1 }
    let min = Number.POSITIVE_INFINITY
    let max = Number.NEGATIVE_INFINITY
    for (const series of model.series) {
      for (const value of series.values) {
        if (!Number.isFinite(value)) continue
        if (value < min) min = value
        if (value > max) max = value
      }
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1 }
    if (chartType === 'bar') min = Math.min(min, 0)
    if (min === max) {
      const pad = Math.abs(min) > 0 ? Math.abs(min) * 0.1 : 1
      return { min: min - pad, max: max + pad }
    }
    return { min, max }
  }, [model, chartType])

  const yTicks = useMemo(() => {
    const count = 5
    const ticks: number[] = []
    for (let index = 0; index <= count; index += 1) {
      ticks.push(yRange.min + ((yRange.max - yRange.min) * index) / count)
    }
    return ticks
  }, [yRange])

  const toY = (value: number) =>
    PLOT_BOTTOM - ((value - yRange.min) / (yRange.max - yRange.min)) * PLOT_H

  const xPositions = useMemo(() => {
    if (!model) return [] as number[]
    if (model.mode === 'categorical') {
      const band = PLOT_W / Math.max(1, model.categories.length)
      return model.categories.map((_, index) => PLOT_LEFT + band * (index + 0.5))
    }
    const xs = model.numericX
    const min = Math.min(...xs)
    const max = Math.max(...xs)
    if (max === min) return xs.map(() => PLOT_LEFT + PLOT_W / 2)
    return xs.map((value) => PLOT_LEFT + ((value - min) / (max - min)) * PLOT_W)
  }, [model])

  const xTickLabels = useMemo(() => {
    if (!model) return [] as { position: number; label: string }[]
    if (model.mode === 'numeric') {
      if (xPositions.length === 0) return []
      const count = Math.min(6, xPositions.length)
      const step = Math.max(1, Math.floor((xPositions.length - 1) / Math.max(1, count - 1)))
      const ticks: { position: number; label: string }[] = []
      for (let index = 0; index < xPositions.length; index += step) {
        ticks.push({
          position: xPositions[index],
          label: axisNumber(model.numericX[index]),
        })
      }
      const last = xPositions[xPositions.length - 1]
      const lastLabel = axisNumber(model.numericX[model.numericX.length - 1])
      if (ticks[ticks.length - 1]?.position !== last) {
        ticks.push({ position: last, label: lastLabel })
      }
      return ticks
    }
    const count = model.categories.length
    if (count === 0) return []
    const labelCount = Math.min(12, count)
    const step = Math.max(1, Math.ceil(count / labelCount))
    const ticks: { position: number; label: string }[] = []
    for (let index = 0; index < count; index += step) {
      ticks.push({ position: xPositions[index], label: shortenLabel(model.categories[index]) })
    }
    return ticks
  }, [model, xPositions])

  const chartDataCsv = useMemo(() => {
    if (!model) return ''
    if (model.mode === 'categorical') {
      const headers = [table.headers[xColumn] ?? 'X', ...model.series.map((series) => series.name)]
      const rows = model.categories.map((category, index) => [
        category,
        ...model.series.map((series) => String(series.values[index] ?? '')),
      ])
      return toCsv(headers, rows)
    }
    const headers = [
      table.headers[xColumn] ?? 'X',
      ...model.series.map((series) => series.name),
    ]
    const rows = model.numericX.map((x, index) => [
      String(x),
      ...model.series.map((series) => String(series.values[index] ?? '')),
    ])
    return toCsv(headers, rows)
  }, [model, table.headers, xColumn])

  function downloadSvg() {
    const node = svgRef.current
    if (!node) return
    const clone = node.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(CHART_W))
    clone.setAttribute('height', String(CHART_H))
    const source = new XMLSerializer().serializeToString(clone)
    downloadText(
      `<?xml version="1.0" encoding="UTF-8"?>\n${source}`,
      'chart.svg',
      'image/svg+xml;charset=utf-8',
    )
  }

  const hasFile = table.headers.length > 0
  const problem =
    table.headers.length > 0 && numericColumns.length === 0
      ? 'None of the columns in this file hold numbers, so there is nothing to plot.'
      : null

  return (
    <ToolShell
      inputTitle="CSV file"
      outputTitle="Chart"
      inputAccent="coral"
      outputAccent="blue"
      input={
        <>
          <CsvFileDrop onFile={(file) => void loadFile(file, delimiter)} loading={loading} />

          <div className="flex flex-wrap items-end gap-3">
            <OptionSelect
              id="viz-type"
              label="Chart type"
              value={chartType}
              onChange={(value) => setChartType(value as ChartType)}
              options={[
                { value: 'bar', label: 'Bar' },
                { value: 'line', label: 'Line' },
                { value: 'area', label: 'Area' },
                { value: 'scatter', label: 'Scatter' },
              ]}
            />
            <OptionSelect
              id="viz-x"
              label="X column"
              value={String(xColumn)}
              onChange={setXIndex}
              options={table.headers.map((header, index) => ({ value: String(index), label: header }))}
            />
            <OptionSelect
              id="viz-aggregation"
              label="Aggregate Y by X"
              value={aggregation}
              onChange={(value) => setAggregation(value as Aggregation)}
              options={[
                { value: 'none', label: 'No aggregation (one point per row)' },
                { value: 'sum', label: 'Sum' },
                { value: 'average', label: 'Average' },
                { value: 'count', label: 'Count of rows' },
                { value: 'min', label: 'Minimum' },
                { value: 'max', label: 'Maximum' },
              ]}
              hint={
                aggregationAllowed
                  ? 'Group rows that share the same X value.'
                  : 'Scatter charts always plot one point per row.'
              }
            />
          </div>

          <div className="border-2 border-ink bg-card p-3">
            <p className="label">Y column(s)</p>
            {numericColumns.length === 0 ? (
              <p className="hint">No numeric columns detected yet.</p>
            ) : (
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {numericColumns.map((index) => {
                  const checked = ySelected.includes(index)
                  return (
                    <label key={index} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-ink"
                        checked={checked}
                        onChange={(event) => {
                          setYSelected((current) =>
                            event.target.checked
                              ? [...current, index].sort((a, b) => a - b)
                              : current.filter((item) => item !== index),
                          )
                        }}
                      />
                      <span>{table.headers[index]}</span>
                    </label>
                  )
                })}
              </div>
            )}
          </div>

          <ResetButton onClick={reset} />
          {fileName && <p className="hint">{fileName}</p>}
          <CsvError error={error} />
        </>
      }
      output={
        hasFile ? (
          <>
            {problem && <ErrorState title="Nothing to plot" message={problem} />}

            {sampled && (
              <p className="hint">
                Large file: every {sampleStep.toLocaleString()}
                {sampleStep === 2 ? 'nd' : sampleStep === 3 ? 'rd' : 'th'} row was sampled
                (max {MAX_POINTS.toLocaleString()} points) out of{' '}
                {table.rows.length.toLocaleString()} rows.
              </p>
            )}
            {model && model.droppedCategories > 0 && (
              <p className="hint">
                {model.droppedCategories.toLocaleString()} lower-value categories were omitted to
                keep the chart readable.
              </p>
            )}
            {model && model.skipped > 0 && (
              <p className="hint">{model.skipped.toLocaleString()} row(s) had no usable value.</p>
            )}

            {model && model.series.length > 0 && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {model.series.map((series) => (
                    <span key={series.name} className="flex items-center gap-1.5 text-xs">
                      <span
                        className="inline-block h-3 w-4 border border-ink"
                        style={{ backgroundColor: series.color }}
                      />
                      {series.name}
                    </span>
                  ))}
                </div>

                <div className="overflow-auto border-2 border-ink bg-card">
                  <svg
                    ref={svgRef}
                    viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                    width="100%"
                    height={CHART_H}
                    role="img"
                    aria-label="Data chart"
                    style={{ minWidth: 520, display: 'block' }}
                  >
                    <rect x={0} y={0} width={CHART_W} height={CHART_H} fill="#ffffff" />

                    {/* horizontal grid + y axis labels */}
                    {yTicks.map((tick) => {
                      const y = toY(tick)
                      return (
                        <g key={`tick-${tick}`}>
                          <line
                            x1={PLOT_LEFT}
                            x2={PLOT_RIGHT}
                            y1={y}
                            y2={y}
                            stroke="#d9d5cb"
                            strokeWidth={1}
                          />
                          <text
                            x={PLOT_LEFT - 8}
                            y={y + 4}
                            textAnchor="end"
                            fontSize={11}
                            fill="#3d3d3d"
                            fontFamily="ui-monospace, monospace"
                          >
                            {axisNumber(tick)}
                          </text>
                        </g>
                      )
                    })}

                    {/* axes */}
                    <line
                      x1={PLOT_LEFT}
                      x2={PLOT_RIGHT}
                      y1={PLOT_BOTTOM}
                      y2={PLOT_BOTTOM}
                      stroke="#171717"
                      strokeWidth={2}
                    />
                    <line
                      x1={PLOT_LEFT}
                      x2={PLOT_LEFT}
                      y1={PLOT_TOP}
                      y2={PLOT_BOTTOM}
                      stroke="#171717"
                      strokeWidth={2}
                    />

                    {/* x axis labels */}
                    {xTickLabels.map((tick, index) => (
                      <text
                        key={`x-${index}`}
                        x={tick.position}
                        y={PLOT_BOTTOM + 18}
                        textAnchor="middle"
                        fontSize={11}
                        fill="#3d3d3d"
                        fontFamily="ui-monospace, monospace"
                      >
                        {tick.label}
                      </text>
                    ))}

                    {/* series */}
                    {model.mode === 'categorical' && chartType === 'bar' && (
                      <>
                        {model.series.map((series, seriesIndex) =>
                          series.values.map((value, index) => {
                            const band = PLOT_W / Math.max(1, model.categories.length)
                            const groupWidth = Math.max(2, Math.min(band * 0.78, 64))
                            const barWidth = Math.max(1, groupWidth / model.series.length)
                            const groupLeft =
                              PLOT_LEFT + band * index + (band - groupWidth) / 2
                            const x = groupLeft + barWidth * seriesIndex
                            const y = toY(value)
                            const baseline = toY(Math.max(yRange.min, Math.min(0, yRange.max)))
                            const top = Math.min(y, baseline)
                            const height = Math.max(1, Math.abs(baseline - y))
                            return (
                              <rect
                                key={`bar-${seriesIndex}-${index}`}
                                x={x}
                                y={top}
                                width={barWidth}
                                height={height}
                                fill={series.color}
                                stroke="#171717"
                                strokeWidth={1.5}
                              >
                                <title>{`${model.categories[index]}: ${axisNumber(value)}`}</title>
                              </rect>
                            )
                          }),
                        )}
                      </>
                    )}

                    {model.mode === 'categorical' && chartType !== 'bar' && (
                      <>
                        {model.series.map((series, seriesIndex) => {
                          const points = series.values
                            .map((value, index) => `${xPositions[index]},${toY(value)}`)
                            .join(' ')
                          if (chartType === 'area') {
                            const baseline = toY(Math.max(yRange.min, Math.min(0, yRange.max)))
                            const area = `M ${xPositions[0]},${baseline} L ${series.values
                              .map((value, index) => `${xPositions[index]},${toY(value)}`)
                              .join(' L ')} L ${xPositions[xPositions.length - 1]},${baseline} Z`
                            return (
                              <path
                                key={`area-${seriesIndex}`}
                                d={area}
                                fill={series.color}
                                fillOpacity={0.45}
                                stroke="#171717"
                                strokeWidth={1.5}
                              />
                            )
                          }
                          return (
                            <polyline
                              key={`line-${seriesIndex}`}
                              points={points}
                              fill="none"
                              stroke={series.color}
                              strokeWidth={2.5}
                              strokeLinejoin="round"
                            />
                          )
                        })}
                        {model.series.map((series, seriesIndex) =>
                          series.values.map((value, index) => (
                            <circle
                              key={`dot-${seriesIndex}-${index}`}
                              cx={xPositions[index]}
                              cy={toY(value)}
                              r={3}
                              fill={series.color}
                              stroke="#171717"
                              strokeWidth={1}
                            >
                              <title>{`${model.categories[index]}: ${axisNumber(value)}`}</title>
                            </circle>
                          )),
                        )}
                      </>
                    )}

                    {model.mode === 'numeric' &&
                      model.series.map((series, seriesIndex) => {
                        if (chartType === 'scatter') {
                          return series.values.map((value, index) => (
                            <circle
                              key={`sc-${seriesIndex}-${index}`}
                              cx={xPositions[index]}
                              cy={toY(value)}
                              r={3.5}
                              fill={series.color}
                              fillOpacity={0.85}
                              stroke="#171717"
                              strokeWidth={1}
                            >
                              <title>{`(${axisNumber(model.numericX[index])}, ${axisNumber(value)})`}</title>
                            </circle>
                          ))
                        }
                        const points = series.values
                          .map((value, index) => `${xPositions[index]},${toY(value)}`)
                          .join(' ')
                        if (chartType === 'area') {
                          const baseline = toY(Math.max(yRange.min, Math.min(0, yRange.max)))
                          const area = `M ${xPositions[0]},${baseline} L ${series.values
                            .map((value, index) => `${xPositions[index]},${toY(value)}`)
                            .join(' L ')} L ${xPositions[xPositions.length - 1]},${baseline} Z`
                          return (
                            <path
                              key={`narea-${seriesIndex}`}
                              d={area}
                              fill={series.color}
                              fillOpacity={0.45}
                              stroke="#171717"
                              strokeWidth={1.5}
                            />
                          )
                        }
                        return (
                          <polyline
                            key={`nline-${seriesIndex}`}
                            points={points}
                            fill="none"
                            stroke={series.color}
                            strokeWidth={2.5}
                            strokeLinejoin="round"
                          />
                        )
                      })}
                  </svg>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <CopyButton value={chartDataCsv} label="Copy chart data" size="sm" />
                  <DownloadButton
                    value={chartDataCsv}
                    filename="chart-data.csv"
                    mime="text/csv;charset=utf-8"
                    label="Download data"
                    size="sm"
                  />
                  <Button variant="secondary" size="sm" onClick={downloadSvg}>
                    Download SVG
                  </Button>
                </div>
              </>
            )}
          </>
        ) : (
          <EmptyState
            title="No CSV loaded"
            description="Drop a CSV file on the left, choose the X and Y columns and a chart type."
          />
        )
      }
    />
  )
}
