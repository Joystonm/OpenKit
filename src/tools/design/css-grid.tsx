import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { RangeField, SelectField, TextField } from './ui'

const ALIGN_OPTIONS = [
  { value: 'stretch', label: 'stretch' },
  { value: 'start', label: 'start' },
  { value: 'end', label: 'end' },
  { value: 'center', label: 'center' },
  { value: 'baseline', label: 'baseline' },
]

const CONTENT_OPTIONS = [
  { value: 'normal', label: 'normal' },
  { value: 'start', label: 'start' },
  { value: 'end', label: 'end' },
  { value: 'center', label: 'center' },
  { value: 'space-between', label: 'space-between' },
  { value: 'space-around', label: 'space-around' },
  { value: 'space-evenly', label: 'space-evenly' },
]

const FLOW_OPTIONS = [
  { value: 'row', label: 'row' },
  { value: 'column', label: 'column' },
  { value: 'row dense', label: 'row dense' },
  { value: 'column dense', label: 'column dense' },
]

/**
 * Configure a CSS Grid layout — tracks, gaps, template areas and alignment —
 * and see the result live.
 */
export default function CssGridTool(_props: ToolComponentProps) {
  const [columns, setColumns] = useState(3)
  const [rows, setRows] = useState(2)
  const [gap, setGap] = useState(16)
  const [rowGap, setRowGap] = useState(16)
  const [columnGap, setColumnGap] = useState(16)
  const [useRowGap, setUseRowGap] = useState(false)
  const [useColumnGap, setUseColumnGap] = useState(false)
  const [templateAreas, setTemplateAreas] = useState('')
  const [justifyItems, setJustifyItems] = useState('stretch')
  const [alignItems, setAlignItems] = useState('stretch')
  const [justifyContent, setJustifyContent] = useState('normal')
  const [alignContent, setAlignContent] = useState('normal')
  const [autoFlow, setAutoFlow] = useState('row')
  const [autoColumns, setAutoColumns] = useState('')
  const [autoRows, setAutoRows] = useState('')
  const [items, setItems] = useState(6)

  /** One place decides the gap so the preview and the CSS never disagree. */
  const gapCss = useMemo(() => {
    if (useRowGap && useColumnGap) return `${rowGap}px ${columnGap}px`
    if (useRowGap) return `${rowGap}px ${gap}px`
    if (useColumnGap) return `${gap}px ${columnGap}px`
    return `${gap}px`
  }, [useRowGap, useColumnGap, rowGap, columnGap, gap])

  const css = useMemo(() => {
    const lines: string[] = []
    lines.push('display: grid;')
    lines.push(`grid-template-columns: repeat(${columns}, 1fr);`)
    lines.push(`grid-template-rows: repeat(${rows}, 1fr);`)

    const areas = templateAreas
      .trim()
      .split('\n')
      .map((line) => line.replace(/"/g, '').trim())
      .filter(Boolean)
    if (areas.length > 0) {
      lines.push('grid-template-areas:')
      for (const area of areas) {
        lines.push(`  "${area}"`)
      }
      lines.push(';')
    }

    if (useRowGap && useColumnGap) {
      lines.push(`gap: ${rowGap}px ${columnGap}px;`)
    } else if (useRowGap) {
      lines.push(`row-gap: ${rowGap}px;`)
    } else if (useColumnGap) {
      lines.push(`column-gap: ${columnGap}px;`)
    } else {
      lines.push(`gap: ${gap}px;`)
    }

    lines.push(`justify-items: ${justifyItems};`)
    lines.push(`align-items: ${alignItems};`)
    lines.push(`justify-content: ${justifyContent};`)
    lines.push(`align-content: ${alignContent};`)
    lines.push(`grid-auto-flow: ${autoFlow};`)
    if (autoColumns.trim()) lines.push(`grid-auto-columns: ${autoColumns.trim()};`)
    if (autoRows.trim()) lines.push(`grid-auto-rows: ${autoRows.trim()};`)

    return `.grid-container {\n  ${lines.join('\n  ')}\n}`
  }, [
    columns,
    rows,
    gap,
    rowGap,
    columnGap,
    useRowGap,
    useColumnGap,
    templateAreas,
    justifyItems,
    alignItems,
    justifyContent,
    alignContent,
    autoFlow,
    autoColumns,
    autoRows,
  ])

  const areaRows = useMemo(
    () =>
      templateAreas
        .trim()
        .split('\n')
        .map((line) => line.replace(/"/g, '').trim())
        .filter(Boolean),
    [templateAreas],
  )

  const areaGrid = useMemo(() => {
    const names = new Set<string>()
    for (const row of areaRows) {
      for (const cell of row.split(/\s+/)) {
        if (cell && cell !== '.') names.add(cell)
      }
    }
    return [...names]
  }, [areaRows])

  const reset = () => {
    setColumns(3)
    setRows(2)
    setGap(16)
    setRowGap(16)
    setColumnGap(16)
    setUseRowGap(false)
    setUseColumnGap(false)
    setTemplateAreas('')
    setJustifyItems('stretch')
    setAlignItems('stretch')
    setJustifyContent('normal')
    setAlignContent('normal')
    setAutoFlow('row')
    setAutoColumns('')
    setAutoRows('')
    setItems(6)
  }

  return (
    <ToolShell
      inputTitle="Grid settings"
      outputTitle="Preview & CSS"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <div className="grid grid-cols-2 gap-3">
            <RangeField
              label="Columns"
              htmlFor="cg-cols"
              min={1}
              max={12}
              value={columns}
              onChange={setColumns}
            />
            <RangeField
              label="Rows"
              htmlFor="cg-rows"
              min={1}
              max={12}
              value={rows}
              onChange={setRows}
            />
          </div>

          <RangeField
            label="Gap"
            htmlFor="cg-gap"
            min={0}
            max={80}
            value={gap}
            onChange={setGap}
            suffix="px"
          />

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wide">
              <input
                type="checkbox"
                checked={useRowGap}
                onChange={(e) => setUseRowGap(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[#171717]"
              />
              Separate row gap
            </label>
            <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wide">
              <input
                type="checkbox"
                checked={useColumnGap}
                onChange={(e) => setUseColumnGap(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[#171717]"
              />
              Separate column gap
            </label>
          </div>

          {useRowGap && (
            <RangeField
              label="Row gap"
              htmlFor="cg-rowgap"
              min={0}
              max={80}
              value={rowGap}
              onChange={setRowGap}
              suffix="px"
            />
          )}
          {useColumnGap && (
            <RangeField
              label="Column gap"
              htmlFor="cg-colgap"
              min={0}
              max={80}
              value={columnGap}
              onChange={setColumnGap}
              suffix="px"
            />
          )}

          <TextField
            label="Template areas"
            htmlFor="cg-areas"
            value={templateAreas}
            onChange={setTemplateAreas}
            placeholder="header header  /  sidebar main"
            hint="One row per line. Use . for an empty cell and repeat an area name to span it. Do not add quotes."
          />

          <SelectField
            label="justify-items"
            htmlFor="cg-ji"
            value={justifyItems}
            onChange={setJustifyItems}
            options={ALIGN_OPTIONS}
          />
          <SelectField
            label="align-items"
            htmlFor="cg-ai"
            value={alignItems}
            onChange={setAlignItems}
            options={ALIGN_OPTIONS}
          />
          <SelectField
            label="justify-content"
            htmlFor="cg-jc"
            value={justifyContent}
            onChange={setJustifyContent}
            options={CONTENT_OPTIONS}
          />
          <SelectField
            label="align-content"
            htmlFor="cg-ac"
            value={alignContent}
            onChange={setAlignContent}
            options={CONTENT_OPTIONS}
          />
          <SelectField
            label="grid-auto-flow"
            htmlFor="cg-flow"
            value={autoFlow}
            onChange={setAutoFlow}
            options={FLOW_OPTIONS}
          />
          <TextField
            label="grid-auto-columns"
            htmlFor="cg-autocols"
            value={autoColumns}
            onChange={setAutoColumns}
            placeholder="minmax(150px, auto)"
          />
          <TextField
            label="grid-auto-rows"
            htmlFor="cg-autorows"
            value={autoRows}
            onChange={setAutoRows}
            placeholder="minmax(120px, auto)"
          />

          <RangeField
            label="Preview items"
            htmlFor="cg-items"
            min={1}
            max={24}
            value={items}
            onChange={setItems}
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          <div
            className="min-h-[260px] w-full border-2 border-ink bg-card p-3"
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${columns}, 1fr)`,
              gridTemplateRows: `repeat(${rows}, minmax(48px, auto))`,
              gap: gapCss,
              gridAutoFlow: autoFlow,
              justifyItems,
              alignItems,
              justifyContent,
              alignContent,
            }}
          >
            {Array.from({ length: items }, (_, i) => (
              <div
                key={i}
                className="flex items-center justify-center border-2 border-ink bg-accent-yellow font-display text-xs font-bold"
              >
                {i + 1}
              </div>
            ))}
          </div>

          {areaRows.length > 0 && (
            <div className="border-2 border-ink p-3">
              <span className="label">Named areas</span>
              <div className="flex flex-wrap gap-2">
                {areaGrid.map((name) => (
                  <span key={name} className="chip bg-accent-blue">
                    {name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <StatRow>
            <StatBox label="Columns" value={columns} tone="yellow" />
            <StatBox label="Rows" value={rows} tone="blue" />
            <StatBox label="Gap" value={gapCss} tone="coral" />
            <StatBox label="Items" value={items} tone="mint" />
          </StatRow>

          <div>
            <span className="label" id="cg-css-label">
              CSS
            </span>
            <pre aria-labelledby="cg-css-label" className="output-area max-h-80 overflow-auto whitespace-pre-wrap break-words">
              {css}
            </pre>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={css} label="Copy CSS" size="sm" />
            <DownloadButton value={css} filename="grid.css" label="Download" size="sm" />
          </div>
        </>
      }
    />
  )
}
