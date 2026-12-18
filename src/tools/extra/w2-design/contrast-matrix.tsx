import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { contrastRatio, parseHexColor, rgbToHex, type Rgb } from './lib'
import { LiveRegion, Swatch } from './shared'

const DEFAULT_PALETTE = [
  '#171717',
  '#F7F5EF',
  '#FFE45C',
  '#78A9FF',
  '#FF8066',
  '#9FE3BE',
]

const MAX_COLOURS = 8

interface PaletteEntry {
  hex: string
  rgb: Rgb
}

function statusFor(ratio: number): { label: string; tone: 'good' | 'mid' | 'bad' } {
  if (ratio >= 7) return { label: 'AAA', tone: 'good' }
  if (ratio >= 4.5) return { label: 'AA', tone: 'good' }
  if (ratio >= 3) return { label: 'AA large only', tone: 'mid' }
  return { label: 'fails AA', tone: 'bad' }
}

/**
 * Contrast ratio matrix.
 *
 * Compares every pair in a palette and flags the ones that fall below the
 * WCAG AA thresholds.
 */
export default function ContrastRatioMatrix({ tool }: ToolComponentProps) {
  const [palette, setPalette] = useState(DEFAULT_PALETTE.join('\n'))

  const entries = useMemo<PaletteEntry[]>(() => {
    const seen = new Set<string>()
    const list: PaletteEntry[] = []
    for (const line of palette.split('\n')) {
      const text = line.trim()
      if (!text) continue
      const rgb = parseHexColor(text)
      if (!rgb) continue
      const hex = rgbToHex(rgb)
      if (seen.has(hex)) continue
      seen.add(hex)
      list.push({ hex, rgb })
      if (list.length >= MAX_COLOURS) break
    }
    return list
  }, [palette])

  const matrix = useMemo(() => {
    return entries.map((row) =>
      entries.map((column) => (row.hex === column.hex ? null : contrastRatio(row.rgb, column.rgb))),
    )
  }, [entries])

  const pairs = useMemo(() => {
    const list: { a: string; b: string; ratio: number }[] = []
    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) {
        list.push({ a: entries[i].hex, b: entries[j].hex, ratio: matrix[i][j] ?? 0 })
      }
    }
    return list
  }, [entries, matrix])

  const failingAA = pairs.filter((pair) => pair.ratio < 4.5)
  const failingLarge = pairs.filter((pair) => pair.ratio < 3)
  const passing = pairs.filter((pair) => pair.ratio >= 4.5)

  const report = useMemo(() => {
    const lines = [
      `${tool.name.toUpperCase()} — ${entries.length} colours, ${pairs.length} pairs`,
      '',
      'Pairs below WCAG AA (4.5:1) for body text:',
      ...(failingAA.length
        ? failingAA.map((pair) => `  ${pair.a} on ${pair.b} — ${pair.ratio}:1 (fails AA, passes AA large)`)
        : ['  none']),
      '',
      'Pairs below AA large (3:1):',
      ...(failingLarge.length
        ? failingLarge.map((pair) => `  ${pair.a} on ${pair.b} — ${pair.ratio}:1`)
        : ['  none']),
      '',
      'Pairs that pass AA:',
      ...(passing.length
        ? passing.map((pair) => `  ${pair.a} on ${pair.b} — ${pair.ratio}:1`)
        : ['  none']),
    ]
    return lines.join('\n')
  }, [tool.name, entries.length, pairs.length, failingAA, failingLarge, passing])

  return (
    <ToolShell
      inputTitle="Palette"
      outputTitle={`${tool.name} output`}
      inputAccent="blue"
      outputAccent="coral"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <span className="hint">
            Up to {MAX_COLOURS} colours are compared. Duplicate colours are
            ignored.
          </span>
          <Button variant="secondary" onClick={() => setPalette(DEFAULT_PALETTE.join('\n'))}>
            Reset palette
          </Button>
        </div>
      }
      input={
        <div className="flex min-w-0 flex-col gap-4">
          <div className="min-w-0">
            <label className="label" htmlFor="contrast-palette">
              Colours (one hex colour per line)
            </label>
            <textarea
              id="contrast-palette"
              className="textarea font-mono text-[13px]"
              rows={8}
              value={palette}
              onChange={(event) => setPalette(event.target.value)}
              spellCheck={false}
            />
            <p className="hint mt-1">
              Every unordered pair is compared using the WCAG 2.1 relative
              luminance formula.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {entries.map((entry) => (
              <Swatch
                key={entry.hex}
                hex={entry.hex}
                label={entry.hex}
                className="w-24"
              />
            ))}
          </div>
        </div>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Colours" value={entries.length} tone="blue" />
            <StatBox label="Pairs" value={pairs.length} tone="yellow" />
            <StatBox
              label="Below AA"
              value={failingAA.length}
              tone="coral"
              hint="4.5:1 needed for body text"
            />
          </StatRow>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <caption className="sr-only">
                Contrast ratio between every pair of colours in the palette
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="border-2 border-ink bg-card px-2 py-1 font-display text-[11px] uppercase tracking-wider text-ink-600">
                    Ratio
                  </th>
                  {entries.map((entry) => (
                    <th
                      key={entry.hex}
                      scope="col"
                      className="border-2 border-ink bg-card px-2 py-1 font-mono text-[11px] text-ink"
                    >
                      {entry.hex}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {entries.map((row, rowIndex) => (
                  <tr key={row.hex}>
                    <th
                      scope="row"
                      className="border-2 border-ink bg-card px-2 py-1 font-mono text-[11px] text-ink"
                    >
                      {row.hex}
                    </th>
                    {entries.map((column, columnIndex) => {
                      const ratio = matrix[rowIndex][columnIndex]
                      if (ratio === null) {
                        return (
                          <td
                            key={column.hex}
                            className="border-2 border-ink bg-paper px-2 py-1 text-center text-ink-400"
                          >
                            —
                          </td>
                        )
                      }
                      const status = statusFor(ratio)
                      const cellTone =
                        status.tone === 'good'
                          ? 'bg-accent-mint'
                          : status.tone === 'mid'
                            ? 'bg-accent-yellow'
                            : 'bg-accent-coral'
                      return (
                        <td
                          key={column.hex}
                          className={`border-2 border-ink px-2 py-1 text-center ${cellTone}`}
                        >
                          <span className="block font-mono font-bold text-ink">
                            {ratio}:1
                          </span>
                          <span className="block text-[10px] text-ink-600">
                            {status.label}
                          </span>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Pairs that fail AA
            </span>
            {failingAA.length === 0 ? (
              <p className="hint">
                Every pair passes 4.5:1. Note that AA applies to the combination
                you actually use — a colour can pass against one background and
                fail against another.
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {failingAA.map((pair) => (
                  <li
                    key={`${pair.a}-${pair.b}`}
                    className="flex flex-wrap items-center gap-2 border-2 border-ink bg-card px-2 py-1 text-xs"
                  >
                    <span
                      className="h-4 w-4 border-2 border-ink"
                      style={{ backgroundColor: pair.a }}
                      aria-hidden="true"
                    />
                    <span className="font-mono">{pair.a}</span>
                    <span className="text-ink-400">on</span>
                    <span
                      className="h-4 w-4 border-2 border-ink"
                      style={{ backgroundColor: pair.b }}
                      aria-hidden="true"
                    />
                    <span className="font-mono">{pair.b}</span>
                    <span className="font-mono font-bold">{pair.ratio}:1</span>
                    <span className="text-ink-600">
                      {pair.ratio >= 3 ? 'passes AA large only' : 'fails AA large too'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <ToolOutput
            value={report}
            downloadName="contrast-report.txt"
            emptyMessage="The report appears here."
          />
        </LiveRegion>
      }
    />
  )
}
