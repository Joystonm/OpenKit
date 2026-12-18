import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { writeToClipboard } from '@/hooks/useCopy'
import type { ToolComponentProps } from '@/types/tool'
import { SelectField, RangeField, TextField } from './ui'
import {
  HARMONY_TYPES,
  buildPalette,
  parseColor,
  rgbToHsl,
  toHex,
  toHslString,
  toRgbString,
} from './color-utils'
import type { HarmonyType, RGB } from './color-utils'

type ExportFormat = 'css' | 'scss' | 'tailwind' | 'json'

const EXPORT_OPTIONS: { value: ExportFormat; label: string }[] = [
  { value: 'css', label: 'CSS variables' },
  { value: 'scss', label: 'SCSS' },
  { value: 'tailwind', label: 'Tailwind config' },
  { value: 'json', label: 'JSON' },
]

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Generate a harmonious palette from a base colour and export it as CSS
 * variables, SCSS, a Tailwind config, JSON or a PNG sprite.
 */
export default function PaletteGeneratorTool(_props: ToolComponentProps) {
  const [baseInput, setBaseInput] = useState('#3B82F6')
  const [base, setBase] = useState<RGB | null>(null)
  const [harmony, setHarmony] = useState<HarmonyType>('analogous')
  const [count, setCount] = useState(5)
  const [variation, setVariation] = useState(50)
  const [format, setFormat] = useState<ExportFormat>('css')
  const [error, setError] = useState<string | null>(null)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)

  const applyBase = () => {
    const parsed = parseColor(baseInput)
    if (!parsed) {
      setError('That is not a valid colour. Try a hex value such as #3B82F6.')
      return
    }
    setError(null)
    setBase(parsed)
  }

  const palette = useMemo(() => {
    if (!base) return []
    return buildPalette(base, harmony, count, variation / 100)
  }, [base, harmony, count, variation])

  const name = slug(harmony) || 'palette'

  const exports = useMemo(() => {
    if (palette.length === 0) return ''
    switch (format) {
      case 'css':
        return [
          ':root {',
          ...palette.map((c, i) => `  --${name}-${i + 1}: ${toHex(c)};`),
          '}',
        ].join('\n')
      case 'scss':
        return [
          `$${name}-base: ${toHex(base!)};`,
          '',
          ...palette.map((c, i) => `$${name}-${i + 1}: ${toHex(c)};`),
        ].join('\n')
      case 'tailwind':
        return [
          '// tailwind.config.js',
          'module.exports = {',
          '  theme: {',
          '    extend: {',
          '      colors: {',
          `        ${name}: {`,
          ...palette.map((c, i) => `          ${i + 1}: '${toHex(c)}',`),
          '        },',
          '      },',
          '    },',
          '  },',
          '}',
        ].join('\n')
      case 'json':
        return JSON.stringify(
          {
            name,
            base: toHex(base!),
            harmony,
            colors: palette.map((c, i) => ({
              name: `${name}-${i + 1}`,
              hex: toHex(c),
              rgb: toRgbString(c),
              hsl: toHslString(rgbToHsl(c)),
            })),
          },
          null,
          2,
        )
    }
  }, [palette, format, name, base, harmony])

  /** Render the palette to a PNG sprite using a canvas. */
  const downloadPng = () => {
    if (palette.length === 0) return
    const swatch = 120
    const canvas = document.createElement('canvas')
    canvas.width = swatch * palette.length
    canvas.height = swatch
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setError('This browser could not create a canvas for the sprite.')
      return
    }
    palette.forEach((c, i) => {
      ctx.fillStyle = toHex(c)
      ctx.fillRect(i * swatch, 0, swatch, swatch)
    })
    canvas.toBlob((blob) => {
      if (!blob) {
        setError('The PNG sprite could not be created.')
        return
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${name}-palette.png`
      a.rel = 'noopener'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    }, 'image/png')
  }

  const reset = () => {
    setBaseInput('#3B82F6')
    setBase(null)
    setHarmony('analogous')
    setCount(5)
    setVariation(50)
    setFormat('css')
    setError(null)
    setCopiedIndex(null)
  }

  return (
    <ToolShell
      inputTitle="Palette"
      outputTitle="Swatches"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Base colour"
            htmlFor="pg-base"
            value={baseInput}
            onChange={setBaseInput}
            onBlur={applyBase}
            placeholder="#3B82F6"
            hint="Change the base and press Generate to rebuild the palette."
          />

          <SelectField
            label="Harmony"
            htmlFor="pg-harmony"
            value={harmony}
            onChange={setHarmony}
            options={HARMONY_TYPES}
          />

          <RangeField
            label="Colours"
            htmlFor="pg-count"
            min={2}
            max={10}
            value={count}
            onChange={setCount}
          />

          <RangeField
            label="Lightness / saturation variation"
            htmlFor="pg-variation"
            min={0}
            max={100}
            value={variation}
            onChange={setVariation}
            suffix="%"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={applyBase}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Palette problem" message={error} onRetry={applyBase} />}
        </>
      }
      output={
        <>
          {!base ? (
            <p className="text-sm text-ink-400">Set a base colour and press Generate.</p>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                {palette.map((c, i) => {
                  const hex = toHex(c)
                  const hsl = rgbToHsl(c)
                  return (
                    <div key={`${hex}-${i}`} className="border-2 border-ink bg-card">
                      <div className="h-12 w-full" style={{ backgroundColor: hex }} />
                      <div className="flex flex-wrap items-center gap-2 px-2 py-1.5">
                        <span className="font-mono text-xs font-bold">{hex}</span>
                        <span className="font-mono text-[11px] text-ink-600">{toRgbString(c)}</span>
                        <span className="font-mono text-[11px] text-ink-600">{toHslString(hsl)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setCopiedIndex(i)
                            void writeToClipboard(hex)
                            setTimeout(() => setCopiedIndex(null), 1500)
                          }}
                          className="ml-auto border-2 border-ink px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide hover:bg-accent-yellow"
                        >
                          {copiedIndex === i ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <StatRow>
                <StatBox label="Colours" value={palette.length} tone="yellow" />
                <StatBox label="Harmony" value={harmony} tone="blue" />
                <StatBox
                  label="Base"
                  value={toHex(base)}
                  tone="mint"
                  hint={`variation ${variation}%`}
                />
                <StatBox
                  label="Lightest"
                  value={toHex(palette[palette.length - 1])}
                  hint="highest lightness"
                />
              </StatRow>

              <SelectField
                label="Export format"
                htmlFor="pg-format"
                value={format}
                onChange={setFormat}
                options={EXPORT_OPTIONS}
              />

              <pre className="output-area max-h-72 overflow-auto">{exports}</pre>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={exports} label="Copy export" size="sm" />
                <DownloadButton
                  value={exports}
                  filename={`${name}.${format === 'json' ? 'json' : format === 'scss' ? 'scss' : format === 'tailwind' ? 'js' : 'css'}`}
                  mime={format === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8'}
                  label="Download"
                  size="sm"
                />
                <Button variant="secondary" size="sm" onClick={downloadPng}>
                  PNG sprite
                </Button>
              </div>
            </>
          )}
        </>
      }
    />
  )
}
