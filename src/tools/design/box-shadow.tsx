import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { CheckRow, RangeField, TextField } from './ui'
import { parseColor, toRgbaString } from './color-utils'

interface ShadowLayer {
  id: number
  x: number
  y: number
  blur: number
  spread: number
  color: string
  inset: boolean
}

let layerCounter = 0
function makeLayer(): ShadowLayer {
  layerCounter += 1
  return {
    id: layerCounter,
    x: 4,
    y: 4,
    blur: 12,
    spread: 0,
    color: '#171717',
    inset: false,
  }
}

function layerToCss(layer: ShadowLayer): string {
  const parsed = parseColor(layer.color)
  const color = parsed ? toRgbaString(parsed, parsed.a) : layer.color
  const parts = [layer.x, layer.y, layer.blur, layer.spread].map((n) => `${n}px`).join(' ')
  return `${layer.inset ? 'inset ' : ''}${parts} ${color}`
}

/**
 * Layered box-shadow builder with offset, blur, spread, colour and an
 * inset toggle — the classic neo-brutalist offset shadow included.
 */
export default function BoxShadowTool(_props: ToolComponentProps) {
  const [layers, setLayers] = useState<ShadowLayer[]>([makeLayer()])
  const [error, setError] = useState<string | null>(null)

  const valid = useMemo(() => layers.every((l) => parseColor(l.color) !== null), [layers])

  const badColor = useMemo(() => {
    const bad = layers.find((l) => !parseColor(l.color))
    return bad ? bad.color : null
  }, [layers])

  useEffect(() => {
    setError(badColor ? `"${badColor}" is not a valid colour.` : null)
  }, [badColor])

  const shadowValue = useMemo(() => {
    if (!valid) return ''
    return layers.map(layerToCss).join(', ')
  }, [layers, valid])

  const css = useMemo(() => {
    if (!valid) return ''
    return `box-shadow: ${shadowValue};`
  }, [shadowValue, valid])

  const update = (id: number, patch: Partial<ShadowLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  }

  const addLayer = () => setLayers((prev) => [...prev, makeLayer()])

  const removeLayer = (id: number) =>
    setLayers((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.id !== id)))

  const reset = () => {
    setLayers([makeLayer()])
    setError(null)
  }

  return (
    <ToolShell
      inputTitle="Shadow layers"
      outputTitle="Preview & CSS"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <div className="flex flex-col gap-3">
            {layers.map((layer, index) => (
              <fieldset key={layer.id} className="border-2 border-ink bg-card p-3">
                <legend className="px-1 font-display text-xs font-bold uppercase tracking-wide">
                  Layer {index + 1}
                </legend>

                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <RangeField
                      label="Offset X"
                      htmlFor={`bs-x-${layer.id}`}
                      min={-50}
                      max={50}
                      value={layer.x}
                      onChange={(v) => update(layer.id, { x: v })}
                      suffix="px"
                    />
                    <RangeField
                      label="Offset Y"
                      htmlFor={`bs-y-${layer.id}`}
                      min={-50}
                      max={50}
                      value={layer.y}
                      onChange={(v) => update(layer.id, { y: v })}
                      suffix="px"
                    />
                    <RangeField
                      label="Blur"
                      htmlFor={`bs-blur-${layer.id}`}
                      min={0}
                      max={100}
                      value={layer.blur}
                      onChange={(v) => update(layer.id, { blur: v })}
                      suffix="px"
                    />
                    <RangeField
                      label="Spread"
                      htmlFor={`bs-spread-${layer.id}`}
                      min={-50}
                      max={50}
                      value={layer.spread}
                      onChange={(v) => update(layer.id, { spread: v })}
                      suffix="px"
                    />
                  </div>

                  <div className="flex flex-wrap items-end gap-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        aria-label={`Shadow colour for layer ${index + 1}`}
                        value={/^#[0-9a-fA-F]{6}$/.test(layer.color) ? layer.color : '#171717'}
                        onChange={(e) => update(layer.id, { color: e.target.value.toUpperCase() })}
                        className="h-10 w-12 shrink-0 cursor-pointer border-2 border-ink bg-card p-0"
                      />
                      <TextField
                        label="Colour"
                        htmlFor={`bs-color-${layer.id}`}
                        value={layer.color}
                        onChange={(v) => update(layer.id, { color: v })}
                      />
                    </div>
                    <CheckRow
                      label="Inset"
                      htmlFor={`bs-inset-${layer.id}`}
                      checked={layer.inset}
                      onChange={(v) => update(layer.id, { inset: v })}
                    />
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => removeLayer(layer.id)}
                      disabled={layers.length <= 1}
                      aria-label={`Remove shadow layer ${index + 1}`}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              </fieldset>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={addLayer}>
              Add layer
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Invalid colour" message={error} />}
        </>
      }
      output={
        <>
          <div className="flex min-h-[200px] items-center justify-center border-2 border-ink bg-[#F7F5EF] p-8">
            <div
              className="h-24 w-40 border-2 border-ink bg-card"
              style={{ boxShadow: valid ? shadowValue : undefined }}
            />
          </div>

          <StatRow>
            <StatBox label="Layers" value={layers.length} tone="yellow" />
            <StatBox
              label="Blur"
              value={`${layers[0]?.blur ?? 0}px`}
              tone="blue"
              hint="first layer"
            />
            <StatBox
              label="Spread"
              value={`${layers[0]?.spread ?? 0}px`}
              tone="coral"
              hint="first layer"
            />
            <StatBox
              label="Inset"
              value={layers.some((l) => l.inset) ? 'Yes' : 'No'}
              tone="mint"
            />
          </StatRow>

          <div>
            <span className="label" id="bs-css-label">
              CSS
            </span>
            <pre aria-labelledby="bs-css-label" className="output-area whitespace-pre-wrap break-words">
              {css || 'Fix the colour to see the CSS.'}
            </pre>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={css} label="Copy CSS" size="sm" />
            <DownloadButton value={css} filename="box-shadow.css" label="Download" size="sm" />
          </div>
        </>
      }
    />
  )
}
