import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { RangeField, SelectField } from './ui'

const DIRECTION_OPTIONS = [
  { value: 'row', label: 'row' },
  { value: 'row-reverse', label: 'row-reverse' },
  { value: 'column', label: 'column' },
  { value: 'column-reverse', label: 'column-reverse' },
]

const WRAP_OPTIONS = [
  { value: 'nowrap', label: 'nowrap' },
  { value: 'wrap', label: 'wrap' },
  { value: 'wrap-reverse', label: 'wrap-reverse' },
]

const JUSTIFY_OPTIONS = [
  { value: 'flex-start', label: 'flex-start' },
  { value: 'flex-end', label: 'flex-end' },
  { value: 'center', label: 'center' },
  { value: 'space-between', label: 'space-between' },
  { value: 'space-around', label: 'space-around' },
  { value: 'space-evenly', label: 'space-evenly' },
]

const ALIGN_ITEMS_OPTIONS = [
  { value: 'stretch', label: 'stretch' },
  { value: 'flex-start', label: 'flex-start' },
  { value: 'flex-end', label: 'flex-end' },
  { value: 'center', label: 'center' },
  { value: 'baseline', label: 'baseline' },
]

const ALIGN_CONTENT_OPTIONS = [
  { value: 'flex-start', label: 'flex-start' },
  { value: 'flex-end', label: 'flex-end' },
  { value: 'center', label: 'center' },
  { value: 'space-between', label: 'space-between' },
  { value: 'space-around', label: 'space-around' },
  { value: 'space-evenly', label: 'space-evenly' },
  { value: 'stretch', label: 'stretch' },
]

/**
 * Configure a flex container — direction, wrapping, distribution and
 * alignment — and copy the CSS.
 */
export default function CssFlexboxTool(_props: ToolComponentProps) {
  const [direction, setDirection] = useState('row')
  const [wrap, setWrap] = useState('nowrap')
  const [justifyContent, setJustifyContent] = useState('flex-start')
  const [alignItems, setAlignItems] = useState('stretch')
  const [alignContent, setAlignContent] = useState('flex-start')
  const [gap, setGap] = useState(16)
  const [rowGap, setRowGap] = useState(16)
  const [columnGap, setColumnGap] = useState(16)
  const [useRowGap, setUseRowGap] = useState(false)
  const [useColumnGap, setUseColumnGap] = useState(false)
  const [items, setItems] = useState(4)
  const [itemFlex, setItemFlex] = useState('1 1 120px')

  /** One place decides the gap so the preview and the CSS never disagree. */
  const gapCss = useMemo(() => {
    if (useRowGap && useColumnGap) return `${rowGap}px ${columnGap}px`
    if (useRowGap) return `${rowGap}px ${gap}px`
    if (useColumnGap) return `${gap}px ${columnGap}px`
    return `${gap}px`
  }, [useRowGap, useColumnGap, rowGap, columnGap, gap])

  const css = useMemo(() => {
    const lines: string[] = []
    lines.push('display: flex;')
    lines.push(`flex-direction: ${direction};`)
    lines.push(`flex-wrap: ${wrap};`)
    lines.push(`justify-content: ${justifyContent};`)
    lines.push(`align-items: ${alignItems};`)
    lines.push(`align-content: ${alignContent};`)
    if (useRowGap && useColumnGap) {
      lines.push(`gap: ${rowGap}px ${columnGap}px;`)
    } else if (useRowGap) {
      lines.push(`row-gap: ${rowGap}px;`)
    } else if (useColumnGap) {
      lines.push(`column-gap: ${columnGap}px;`)
    } else {
      lines.push(`gap: ${gap}px;`)
    }
    lines.push('')
    lines.push('.flex-item {')
    lines.push(`  flex: ${itemFlex};`)
    lines.push('}')
    return `.flex-container {\n  ${lines.join('\n  ')}\n}`
  }, [
    direction,
    wrap,
    justifyContent,
    alignItems,
    alignContent,
    gap,
    rowGap,
    columnGap,
    useRowGap,
    useColumnGap,
    itemFlex,
  ])

  const reset = () => {
    setDirection('row')
    setWrap('nowrap')
    setJustifyContent('flex-start')
    setAlignItems('stretch')
    setAlignContent('flex-start')
    setGap(16)
    setRowGap(16)
    setColumnGap(16)
    setUseRowGap(false)
    setUseColumnGap(false)
    setItems(4)
    setItemFlex('1 1 120px')
  }

  return (
    <ToolShell
      inputTitle="Flex settings"
      outputTitle="Preview & CSS"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="flex-direction"
            htmlFor="cf-direction"
            value={direction}
            onChange={setDirection}
            options={DIRECTION_OPTIONS}
          />
          <SelectField
            label="flex-wrap"
            htmlFor="cf-wrap"
            value={wrap}
            onChange={setWrap}
            options={WRAP_OPTIONS}
          />
          <SelectField
            label="justify-content"
            htmlFor="cf-justify"
            value={justifyContent}
            onChange={setJustifyContent}
            options={JUSTIFY_OPTIONS}
          />
          <SelectField
            label="align-items"
            htmlFor="cf-align-items"
            value={alignItems}
            onChange={setAlignItems}
            options={ALIGN_ITEMS_OPTIONS}
          />
          <SelectField
            label="align-content"
            htmlFor="cf-align-content"
            value={alignContent}
            onChange={setAlignContent}
            options={ALIGN_CONTENT_OPTIONS}
          />

          <RangeField label="gap" htmlFor="cf-gap" min={0} max={80} value={gap} onChange={setGap} suffix="px" />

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
              label="row-gap"
              htmlFor="cf-rowgap"
              min={0}
              max={80}
              value={rowGap}
              onChange={setRowGap}
              suffix="px"
            />
          )}
          {useColumnGap && (
            <RangeField
              label="column-gap"
              htmlFor="cf-colgap"
              min={0}
              max={80}
              value={columnGap}
              onChange={setColumnGap}
              suffix="px"
            />
          )}

          <RangeField
            label="Preview items"
            htmlFor="cf-items"
            min={1}
            max={12}
            value={items}
            onChange={setItems}
          />

          <div>
            <label className="label" htmlFor="cf-item-flex">
              Item flex shorthand
            </label>
            <input
              id="cf-item-flex"
              className="input font-mono text-[13px]"
              value={itemFlex}
              placeholder="1 1 120px"
              onChange={(e) => setItemFlex(e.target.value)}
            />
          </div>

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
              display: 'flex',
              flexDirection: direction as 'row',
              flexWrap: wrap as 'nowrap',
              justifyContent: justifyContent as 'flex-start',
              alignItems: alignItems as 'stretch',
              alignContent: alignContent as 'flex-start',
              gap: gapCss,
            }}
          >
            {Array.from({ length: items }, (_, i) => (
              <div
                key={i}
                className="flex min-h-[56px] flex-1 items-center justify-center border-2 border-ink bg-accent-mint px-3 font-display text-xs font-bold"
                style={{ flex: itemFlex }}
              >
                {i + 1}
              </div>
            ))}
          </div>

          <StatRow>
            <StatBox label="Direction" value={direction} tone="yellow" />
            <StatBox label="Wrap" value={wrap} tone="blue" />
            <StatBox label="Gap" value={gapCss} tone="coral" />
            <StatBox label="Items" value={items} tone="mint" />
          </StatRow>

          <div>
            <span className="label" id="cf-css-label">
              CSS
            </span>
            <pre aria-labelledby="cf-css-label" className="output-area max-h-80 overflow-auto whitespace-pre-wrap break-words">
              {css}
            </pre>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={css} label="Copy CSS" size="sm" />
            <DownloadButton value={css} filename="flexbox.css" label="Download" size="sm" />
          </div>
        </>
      }
    />
  )
}
