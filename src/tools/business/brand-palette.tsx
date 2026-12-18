import { useMemo, useState } from 'react'
import { Download, RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadJson, downloadText } from '@/utils/download'
import {
  clamp,
  contrastRatio,
  hexToRgb,
  hslToHex,
  normalizeHex,
  readableTextColor,
  rgbToHsl,
} from './shared'

type Harmony = 'complementary' | 'analogous' | 'triadic' | 'monochrome'

const HARMONIES: Array<{ id: Harmony; label: string; description: string }> = [
  {
    id: 'complementary',
    label: 'Complementary',
    description: 'The base hue plus the colour opposite it on the wheel.',
  },
  {
    id: 'analogous',
    label: 'Analogous',
    description: 'Neighbouring hues — calm, cohesive, low tension.',
  },
  {
    id: 'triadic',
    label: 'Triadic',
    description: 'Three hues evenly spaced around the wheel — vivid and balanced.',
  },
  {
    id: 'monochrome',
    label: 'Monochrome',
    description: 'One hue, stepped through lightness — the safest, most corporate option.',
  },
]

interface PaletteColour {
  index: number
  name: string
  hex: string
  hsl: { h: number; s: number; l: number }
  cssVar: string
}

interface PaletteResult {
  colours: PaletteColour[]
  error: string | null
}

function buildPalette(
  primaryHex: string,
  harmony: Harmony,
  size: number,
): PaletteResult {
  const normalized = normalizeHex(primaryHex)
  if (!normalized) {
    return { colours: [], error: 'Enter a valid hex colour, for example #3366FF or 3366ff.' }
  }
  const rgb = hexToRgb(normalized)
  if (!rgb) {
    return { colours: [], error: 'Enter a valid hex colour, for example #3366FF or 3366ff.' }
  }
  const base = rgbToHsl(rgb)
  const count = clamp(Math.round(size), 3, 10)

  const hues: number[] = []
  switch (harmony) {
    case 'complementary':
      hues.push(base.h, (base.h + 180) % 360)
      break
    case 'analogous':
      hues.push(base.h, (base.h + 30) % 360, (base.h + 330) % 360)
      break
    case 'triadic':
      hues.push(base.h, (base.h + 120) % 360, (base.h + 240) % 360)
      break
    case 'monochrome':
    default:
      hues.push(base.h)
      break
  }

  const colours: PaletteColour[] = []
  for (let index = 0; index < count; index += 1) {
    const hue = hues[index % hues.length]
    const cycle = Math.floor(index / hues.length)
    const isMonochrome = harmony === 'monochrome'
    const lightness = isMonochrome
      ? clamp(base.l - cycle * 14, 12, 92)
      : clamp(base.l - cycle * 12, 12, 92)
    const saturation = isMonochrome
      ? clamp(base.s - cycle * 6, 8, 100)
      : clamp(base.s - cycle * 8, 12, 100)
    const hex = hslToHex({ h: hue, s: saturation, l: lightness })
    colours.push({
      index: index + 1,
      name: `brand-${index + 1}`,
      hex,
      hsl: rgbToHsl(hexToRgb(hex) ?? { r: 0, g: 0, b: 0 }),
      cssVar: `--brand-${index + 1}`,
    })
  }

  // Make sure the very first swatch is exactly the colour the user typed.
  colours[0] = {
    ...colours[0],
    hex: normalized,
    hsl: base,
  }

  return { colours, error: null }
}

function cssVariables(colours: PaletteColour[], primaryHex: string): string {
  const lines = [
    ':root {',
    `  --brand-primary: ${primaryHex};`,
    ...colours.map((colour) => `  ${colour.cssVar}: ${colour.hex};`),
    '}',
  ]
  return lines.join('\n')
}

function jsonPayload(colours: PaletteColour[], primaryHex: string, harmony: Harmony) {
  return {
    primary: primaryHex,
    harmony,
    colours: colours.map((colour) => ({
      index: colour.index,
      name: colour.name,
      hex: colour.hex,
      hsl: {
        h: Math.round(colour.hsl.h * 100) / 100,
        s: Math.round(colour.hsl.s * 100) / 100,
        l: Math.round(colour.hsl.l * 100) / 100,
      },
      cssVariable: colour.cssVar,
    })),
  }
}

function tailwindSnippet(colours: PaletteColour[]): string {
  const entries = colours
    .map((colour) => `          '${colour.index}': '${colour.hex}',`)
    .join('\n')
  return `// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      colors: {
        brand: {
${entries}
        },
      },
    },
  },
}`
}

function contrastGrade(ratio: number): string {
  if (ratio >= 7) return 'AAA (large + normal text)'
  if (ratio >= 4.5) return 'AA (normal text)'
  if (ratio >= 3) return 'AA large text only'
  return 'Fails WCAG AA — do not use for body text'
}

export default function BrandColourPaletteTool({ tool }: ToolComponentProps) {
  void tool

  const [primary, setPrimary] = useState('#3366FF')
  const [size, setSize] = useState(5)
  const [harmony, setHarmony] = useState<Harmony>('triadic')

  const palette = useMemo(
    () => buildPalette(primary, harmony, size),
    [primary, harmony, size],
  )

  const normalisedPrimary = normalizeHex(primary) ?? ''

  const contrast = useMemo(() => {
    const rgb = hexToRgb(normalisedPrimary)
    if (!rgb) return null
    const white = { r: 255, g: 255, b: 255 }
    const black = { r: 0, g: 0, b: 0 }
    const onWhite = contrastRatio(rgb, white)
    const onBlack = contrastRatio(rgb, black)
    const best = Math.max(onWhite, onBlack)
    return {
      onWhite,
      onBlack,
      best,
      textColor: readableTextColor(normalisedPrimary),
      grade: contrastGrade(best),
    }
  }, [normalisedPrimary])

  const css = useMemo(
    () => cssVariables(palette.colours, normalisedPrimary),
    [palette.colours, normalisedPrimary],
  )
  const json = useMemo(
    () => JSON.stringify(jsonPayload(palette.colours, normalisedPrimary, harmony), null, 2),
    [palette.colours, normalisedPrimary, harmony],
  )
  const tailwind = useMemo(() => tailwindSnippet(palette.colours), [palette.colours])

  const reset = () => {
    setPrimary('#3366FF')
    setSize(5)
    setHarmony('triadic')
  }

  const activeHarmony = HARMONIES.find((entry) => entry.id === harmony)

  return (
    <ToolShell
      inputTitle="Brand colour"
      outputTitle="Palette"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <div className="min-w-0">
            <label className="label" htmlFor="palette-primary">
              Primary colour
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="palette-primary-text"
                className="input flex-1 font-mono"
                value={primary}
                onChange={(e) => setPrimary(e.target.value)}
                placeholder="#3366FF"
                aria-label="Primary colour hex value"
              />
              <input
                id="palette-primary"
                type="color"
                className="h-10 w-14 shrink-0 cursor-pointer border-2 border-ink bg-card p-1"
                value={normalizeHex(primary) ?? '#3366ff'}
                onChange={(e) => setPrimary(e.target.value)}
                aria-label="Pick a primary colour"
              />
            </div>
            <p className="hint mt-1">
              Three- or six-digit hex. The picker and the text field stay in sync.
            </p>
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="palette-size">
              Palette size: {palette.colours.length || size} colours
            </label>
            <input
              id="palette-size"
              className="input"
              type="range"
              min={3}
              max={10}
              step={1}
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
            />
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="palette-harmony">
              Harmony
            </label>
            <select
              id="palette-harmony"
              className="select"
              value={harmony}
              onChange={(e) => setHarmony(e.target.value as Harmony)}
            >
              {HARMONIES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
            {activeHarmony && <p className="hint mt-1">{activeHarmony.description}</p>}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {palette.error && (
            <ErrorState
              title="Invalid colour"
              message={palette.error}
              onRetry={reset}
            />
          )}

          {!palette.error && palette.colours.length > 0 && (
            <>
              <div className="flex flex-col gap-2">
                {palette.colours.map((colour) => (
                  <div key={colour.name} className="flex items-center gap-3">
                    <span
                      className="h-12 w-12 shrink-0 border-2 border-ink"
                      style={{ background: colour.hex }}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-sm font-bold">{colour.hex}</div>
                      <div className="font-mono text-xs text-ink-400">
                        {colour.name} · hsl({Math.round(colour.hsl.h)},{' '}
                        {Math.round(colour.hsl.s)}%, {Math.round(colour.hsl.l)}%)
                      </div>
                    </div>
                    <CopyButton value={colour.hex} label="Copy hex" size="sm" />
                  </div>
                ))}
              </div>

              {contrast && (
                <StatRow>
                  <StatBox
                    label="vs white"
                    value={`${contrast.onWhite.toFixed(2)}:1`}
                    tone="yellow"
                    hint={contrastGrade(contrast.onWhite)}
                  />
                  <StatBox
                    label="vs black"
                    value={`${contrast.onBlack.toFixed(2)}:1`}
                    tone="blue"
                    hint={contrastGrade(contrast.onBlack)}
                  />
                  <StatBox
                    label="Best text colour"
                    value={contrast.textColor === '#FFFFFF' ? 'White' : 'Black'}
                    tone="mint"
                    hint={contrast.grade}
                  />
                  <StatBox
                    label="Colours"
                    value={palette.colours.length}
                    hint={activeHarmony?.label}
                  />
                </StatRow>
              )}

              <div className="border-2 border-ink bg-accent-mint/40 px-3 py-2 text-sm">
                <strong>Contrast check:</strong>{' '}
                {contrast
                  ? `Your primary ${normalisedPrimary} reaches ${contrast.best.toFixed(
                      2,
                    )}:1 against the better of black or white (${contrast.grade}). Use ${
                      contrast.textColor === '#FFFFFF' ? 'white' : 'black'
                    } text on it.`
                  : 'Enter a valid hex colour to see the contrast ratio.'}
              </div>

              <div className="min-w-0">
                <div className="label">CSS variables</div>
                <pre className="code-area max-h-[240px] overflow-auto whitespace-pre-wrap break-words">
                  {css}
                </pre>
                <div className="mt-2 flex flex-wrap gap-2">
                  <CopyButton value={css} label="Copy CSS" size="sm" />
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Download className="h-4 w-4" aria-hidden />}
                    onClick={() => downloadText(css, 'brand-palette.css', 'text/css;charset=utf-8')}
                  >
                    Download .css
                  </Button>
                </div>
              </div>

              <div className="min-w-0">
                <div className="label">JSON</div>
                <pre className="code-area max-h-[240px] overflow-auto whitespace-pre-wrap break-words">
                  {json}
                </pre>
                <div className="mt-2 flex flex-wrap gap-2">
                  <CopyButton value={json} label="Copy JSON" size="sm" />
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Download className="h-4 w-4" aria-hidden />}
                    onClick={() =>
                      downloadJson(jsonPayload(palette.colours, normalisedPrimary, harmony), 'brand-palette.json')
                    }
                  >
                    Download .json
                  </Button>
                </div>
              </div>

              <div className="min-w-0">
                <div className="label">Tailwind config snippet</div>
                <pre className="code-area max-h-[240px] overflow-auto whitespace-pre-wrap break-words">
                  {tailwind}
                </pre>
                <div className="mt-2 flex flex-wrap gap-2">
                  <CopyButton value={tailwind} label="Copy Tailwind" size="sm" />
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Download className="h-4 w-4" aria-hidden />}
                    onClick={() =>
                      downloadText(tailwind, 'tailwind-brand.js', 'text/javascript;charset=utf-8')
                    }
                  >
                    Download snippet
                  </Button>
                </div>
              </div>
            </>
          )}
        </>
      }
    />
  )
}
