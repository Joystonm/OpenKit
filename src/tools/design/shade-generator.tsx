import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { SelectField, TextField } from './ui'
import { SHADE_STEPS, buildShadeScale, parseColor, toHex, toHslString, toRgbString, rgbToHsl } from './color-utils'
import type { RGB } from './color-utils'

type ExportFormat = 'css' | 'json' | 'tailwind'

const EXPORT_OPTIONS: { value: ExportFormat; label: string }[] = [
  { value: 'css', label: 'CSS variables' },
  { value: 'json', label: 'JSON' },
  { value: 'tailwind', label: 'Tailwind config' },
]

/**
 * Build a Tailwind-style 50 → 950 tint/shade scale from a single base colour
 * and export it as CSS variables, JSON or a Tailwind theme extension.
 */
export default function ShadeGeneratorTool(_props: ToolComponentProps) {
  const [baseInput, setBaseInput] = useState('#3B82F6')
  const [committed, setCommitted] = useState('#3B82F6')
  const [name, setName] = useState('brand')
  const [format, setFormat] = useState<ExportFormat>('css')
  const [error, setError] = useState<string | null>(null)

  const base = useMemo(() => parseColor(committed), [committed])

  const scale = useMemo(() => {
    if (!base) return null
    return buildShadeScale(base)
  }, [base])

  const apply = () => {
    const parsed = parseColor(baseInput)
    if (!parsed) {
      setError('That is not a valid colour. Try a hex value such as #3B82F6.')
      return
    }
    setError(null)
    setCommitted(baseInput.trim())
  }

  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'brand'

  const exportText = useMemo(() => {
    if (!scale) return ''
    switch (format) {
      case 'css':
        return [
          ':root {',
          ...SHADE_STEPS.map((step) => `  --${slug}-${step}: ${toHex(scale[String(step)])};`),
          '}',
        ].join('\n')
      case 'json':
        return JSON.stringify(
          {
            name: slug,
            base: toHex(base!),
            scale: Object.fromEntries(
              SHADE_STEPS.map((step) => [
                String(step),
                {
                  hex: toHex(scale[String(step)]),
                  rgb: toRgbString(scale[String(step)]),
                  hsl: toHslString(rgbToHsl(scale[String(step)])),
                },
              ]),
            ),
          },
          null,
          2,
        )
      case 'tailwind':
        return [
          '// tailwind.config.js',
          'module.exports = {',
          '  theme: {',
          '    extend: {',
          '      colors: {',
          `        ${slug}: {`,
          ...SHADE_STEPS.map((step) => `          ${step}: '${toHex(scale[String(step)])}',`),
          '        },',
          '      },',
          '    },',
          '  },',
          '}',
        ].join('\n')
    }
  }, [scale, format, slug, base])

  const reset = () => {
    setBaseInput('#3B82F6')
    setCommitted('#3B82F6')
    setName('brand')
    setFormat('css')
    setError(null)
  }

  const downloadName =
    format === 'json' ? `${slug}.json` : format === 'tailwind' ? 'tailwind.config.js' : `${slug}.css`

  return (
    <ToolShell
      inputTitle="Base colour"
      outputTitle="Shade scale"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Base colour"
            htmlFor="sg-base"
            value={baseInput}
            onChange={setBaseInput}
            onBlur={apply}
            placeholder="#3B82F6"
            hint="The 500 step is your base colour — everything else is derived from it."
          />

          <TextField
            label="Scale name"
            htmlFor="sg-name"
            value={name}
            onChange={setName}
            placeholder="brand"
            hint="Used for the CSS variable and Tailwind names."
          />

          <SelectField
            label="Export format"
            htmlFor="sg-format"
            value={format}
            onChange={setFormat}
            options={EXPORT_OPTIONS}
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={apply}>
              Generate scale
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Invalid colour" message={error} onRetry={apply} />}
        </>
      }
      output={
        <>
          {!scale || !base ? (
            <p className="text-sm text-ink-400">Enter a base colour to generate the scale.</p>
          ) : (
            <>
              <div className="overflow-hidden border-2 border-ink">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-ink bg-accent-yellow text-left">
                      <th className="px-2 py-2 font-display text-xs uppercase tracking-wide">Step</th>
                      <th className="px-2 py-2 font-display text-xs uppercase tracking-wide">Colour</th>
                      <th className="px-2 py-2 font-display text-xs uppercase tracking-wide">HEX</th>
                      <th className="px-2 py-2 font-display text-xs uppercase tracking-wide">RGB</th>
                      <th className="px-2 py-2 font-display text-xs uppercase tracking-wide">HSL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SHADE_STEPS.map((step) => {
                      const c: RGB = scale[String(step)]
                      return (
                        <tr key={step} className="border-b border-ink-200 last:border-b-0">
                          <td className="px-2 py-1.5 font-display text-xs font-bold">{step}</td>
                          <td className="px-2 py-1.5">
                            <span
                              aria-hidden
                              className="block h-7 w-12 border-2 border-ink"
                              style={{ backgroundColor: toHex(c) }}
                            />
                            <span className="sr-only">{toHex(c)}</span>
                          </td>
                          <td className="px-2 py-1.5 font-mono text-[12px]">{toHex(c)}</td>
                          <td className="px-2 py-1.5 font-mono text-[11px] text-ink-600">
                            {toRgbString(c)}
                          </td>
                          <td className="px-2 py-1.5 font-mono text-[11px] text-ink-600">
                            {toHslString(rgbToHsl(c))}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <StatRow>
                <StatBox label="Steps" value={SHADE_STEPS.length} tone="yellow" />
                <StatBox label="Base (500)" value={toHex(base)} tone="blue" />
                <StatBox label="50" value={toHex(scale['50'])} tone="coral" hint="lightest" />
                <StatBox label="950" value={toHex(scale['950'])} tone="mint" hint="darkest" />
              </StatRow>

              <div>
                <span className="label" id="sg-export-label">
                  Export
                </span>
                <pre
                  aria-labelledby="sg-export-label"
                  className="output-area max-h-80 overflow-auto whitespace-pre-wrap break-words"
                >
                  {exportText}
                </pre>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={exportText} label="Copy export" size="sm" />
                <DownloadButton
                  value={exportText}
                  filename={downloadName}
                  mime={format === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8'}
                  label="Download"
                  size="sm"
                />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
