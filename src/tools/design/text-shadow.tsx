import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { RangeField, TextField } from './ui'
import { parseColor, toRgbaString } from './color-utils'

interface ShadowLayer {
  id: number
  x: number
  y: number
  blur: number
  color: string
}

let layerCounter = 0
function makeLayer(): ShadowLayer {
  layerCounter += 1
  return { id: layerCounter, x: 2, y: 2, blur: 4, color: '#171717' }
}

/**
 * Layered text-shadow generator with a live preview and copyable CSS.
 */
export default function TextShadowTool(_props: ToolComponentProps) {
  const [text, setText] = useState('Neo Brutalism')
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
    if (!valid) return 'none'
    return layers
      .map((l) => {
        const parsed = parseColor(l.color)
        const colour = parsed ? toRgbaString(parsed, parsed.a) : l.color
        return `${l.x}px ${l.y}px ${l.blur}px ${colour}`
      })
      .join(', ')
  }, [layers, valid])

  const css = `text-shadow: ${shadowValue};`

  const update = (id: number, patch: Partial<ShadowLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  }

  const addLayer = () => setLayers((prev) => [...prev, makeLayer()])

  const removeLayer = (id: number) =>
    setLayers((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.id !== id)))

  const reset = () => {
    setText('Neo Brutalism')
    setLayers([makeLayer()])
    setError(null)
  }

  return (
    <ToolShell
      inputTitle="Shadow layers"
      outputTitle="Preview & CSS"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Preview text"
            htmlFor="ts-text"
            value={text}
            onChange={setText}
            placeholder="Type something…"
          />

          <div className="flex flex-col gap-3">
            {layers.map((layer, index) => (
              <fieldset key={layer.id} className="border-2 border-ink bg-card p-3">
                <legend className="px-1 font-display text-xs font-bold uppercase tracking-wide">
                  Layer {index + 1}
                </legend>

                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-3 gap-3">
                    <RangeField
                      label="Offset X"
                      htmlFor={`ts-x-${layer.id}`}
                      min={-40}
                      max={40}
                      value={layer.x}
                      onChange={(v) => update(layer.id, { x: v })}
                      suffix="px"
                    />
                    <RangeField
                      label="Offset Y"
                      htmlFor={`ts-y-${layer.id}`}
                      min={-40}
                      max={40}
                      value={layer.y}
                      onChange={(v) => update(layer.id, { y: v })}
                      suffix="px"
                    />
                    <RangeField
                      label="Blur"
                      htmlFor={`ts-blur-${layer.id}`}
                      min={0}
                      max={60}
                      value={layer.blur}
                      onChange={(v) => update(layer.id, { blur: v })}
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
                        htmlFor={`ts-color-${layer.id}`}
                        value={layer.color}
                        onChange={(v) => update(layer.id, { color: v })}
                      />
                    </div>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => removeLayer(layer.id)}
                      disabled={layers.length <= 1}
                      aria-label={`Remove text shadow layer ${index + 1}`}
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
          <div className="flex min-h-[180px] items-center justify-center overflow-hidden border-2 border-ink bg-card p-6">
            <span
              className="break-words text-center font-display text-4xl font-bold"
              style={{ textShadow: shadowValue }}
            >
              {text || 'Your text'}
            </span>
          </div>

          <StatRow>
            <StatBox label="Layers" value={layers.length} tone="yellow" />
            <StatBox label="Offset X" value={`${layers[0]?.x ?? 0}px`} tone="blue" />
            <StatBox label="Offset Y" value={`${layers[0]?.y ?? 0}px`} tone="coral" />
            <StatBox label="Blur" value={`${layers[0]?.blur ?? 0}px`} tone="mint" />
          </StatRow>

          <div>
            <span className="label" id="ts-css-label">
              CSS
            </span>
            <pre aria-labelledby="ts-css-label" className="output-area whitespace-pre-wrap break-words">
              {css}
            </pre>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={css} label="Copy CSS" size="sm" />
            <DownloadButton value={css} filename="text-shadow.css" label="Download" size="sm" />
          </div>
        </>
      }
    />
  )
}
