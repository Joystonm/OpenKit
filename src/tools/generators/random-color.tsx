import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField } from './ui'
import { randomInt } from './random-lib'

type Format = 'hex' | 'rgb' | 'hsl'

const FORMAT_OPTIONS: { value: Format; label: string }[] = [
  { value: 'hex', label: 'HEX' },
  { value: 'rgb', label: 'RGB' },
  { value: 'hsl', label: 'HSL' },
]

interface Colour {
  h: number
  s: number
  l: number
}

function toHex(colour: Colour): string {
  const { r, g, b } = toRgb(colour)
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

function toRgb(colour: Colour): { r: number; g: number; b: number } {
  const h = colour.h / 360
  const s = colour.s / 100
  const l = colour.l / 100
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h * 6) % 2) - 1))
  const m = l - c / 2
  const sector = Math.floor(h * 6) % 6

  let rgb: [number, number, number]
  switch (sector) {
    case 0:
      rgb = [c, x, 0]
      break
    case 1:
      rgb = [x, c, 0]
      break
    case 2:
      rgb = [0, c, x]
      break
    case 3:
      rgb = [0, x, c]
      break
    case 4:
      rgb = [x, 0, c]
      break
    default:
      rgb = [c, 0, x]
      break
  }

  return {
    r: Math.round((rgb[0] + m) * 255),
    g: Math.round((rgb[1] + m) * 255),
    b: Math.round((rgb[2] + m) * 255),
  }
}

function formatColour(colour: Colour, format: Format): string {
  if (format === 'hex') return toHex(colour)
  const { r, g, b } = toRgb(colour)
  if (format === 'rgb') return `rgb(${r}, ${g}, ${b})`
  return `hsl(${colour.h}, ${colour.s}%, ${colour.l}%)`
}

/**
 * Generate random colours.
 *
 * The hue is drawn uniformly around the colour wheel while saturation and
 * lightness are kept in a range that stays legible on screen.
 */
export default function RandomColorGeneratorTool(_props: ToolComponentProps) {
  const [count, setCount] = useState(6)
  const [format, setFormat] = useState<Format>('hex')
  const [saturation, setSaturation] = useState(70)
  const [lightness, setLightness] = useState(55)
  const [colours, setColours] = useState<Colour[]>([])

  const generate = () => {
    const next: Colour[] = []
    for (let i = 0; i < count; i++) {
      next.push({
        h: randomInt(360),
        s: Math.max(0, Math.min(100, saturation + randomInt(21) - 10)),
        l: Math.max(0, Math.min(100, lightness + randomInt(21) - 10)),
      })
    }
    setColours(next)
  }

  const reset = () => {
    setCount(6)
    setFormat('hex')
    setSaturation(70)
    setLightness(55)
    setColours([])
  }

  const output = colours.map((colour) => formatColour(colour, format)).join('\n')

  return (
    <ToolShell
      inputTitle="Settings"
      outputTitle="Colours"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="How many"
            htmlFor="rcg-count"
            min={1}
            max={24}
            value={count}
            onChange={setCount}
          />

          <SelectField
            label="Format"
            htmlFor="rcg-format"
            value={format}
            onChange={setFormat}
            options={FORMAT_OPTIONS}
          />

          <RangeField
            label="Saturation"
            htmlFor="rcg-saturation"
            min={0}
            max={100}
            value={saturation}
            onChange={setSaturation}
            suffix="%"
            hint="Each colour is jittered by up to ±10."
          />

          <RangeField
            label="Lightness"
            htmlFor="rcg-lightness"
            min={5}
            max={95}
            value={lightness}
            onChange={setLightness}
            suffix="%"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <Notice tone="blue">
            Colours are drawn with <code className="font-mono">crypto.getRandomValues</code>. The
            saturation and lightness sliders keep the results inside a readable band rather than
            producing unreadable near-black or near-white values.
          </Notice>
        </>
      }
      output={
        <>
          {colours.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create colours.</p>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                {colours.map((colour, index) => {
                  const hex = toHex(colour)
                  const text = formatColour(colour, format)
                  return (
                    <div key={`${hex}-${index}`} className="border-2 border-ink bg-card">
                      <div className="h-12 w-full" style={{ backgroundColor: hex }} />
                      <div className="flex flex-wrap items-center gap-2 px-2 py-1.5">
                        <span className="font-mono text-xs font-bold">{text}</span>
                        <span className="font-mono text-[11px] text-ink-600">{hex}</span>
                        <CopyButton value={text} label="Copy" size="sm" className="ml-auto" />
                      </div>
                    </div>
                  )
                })}
              </div>

              <StatRow>
                <StatBox label="Colours" value={colours.length} tone="yellow" />
                <StatBox label="Format" value={format.toUpperCase()} tone="blue" />
                <StatBox label="Hue range" value="0–359" tone="mint" />
                <StatBox label="Saturation" value={`${saturation}%`} />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="colours.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
