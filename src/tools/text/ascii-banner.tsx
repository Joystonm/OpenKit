import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import {
  BANNER_STYLES,
  DEFAULT_BANNER_OPTIONS,
  bannerWidth,
  renderBanner,
  supportedCharacters,
  type BannerOptions,
  type BannerStyle,
} from './lib/ascii-fonts'

/**
 * ASCII Banner — turns a word into a block of ASCII art.
 *
 * The glyph set is drawn in `lib/ascii-fonts.ts`; nothing is fetched and no
 * image service is involved.
 */

const PRESETS = [
  { value: 'OPENKIT', label: 'OPENKIT' },
  { value: 'hello', label: 'hello' },
  { value: 'Ship it', label: 'Ship it' },
  { value: 'dev.to', label: 'dev.to' },
]

export default function AsciiBannerTool(_props: ToolComponentProps) {
  const [text, setText] = useState('OPENKIT')
  const [style, setStyle] = useState<BannerStyle>('block')
  const [onChar, setOnChar] = useState(DEFAULT_BANNER_OPTIONS.onChar)
  const [offChar, setOffChar] = useState(DEFAULT_BANNER_OPTIONS.offChar)
  const [shadowChar, setShadowChar] = useState(DEFAULT_BANNER_OPTIONS.shadowChar)
  const [letterSpacing, setLetterSpacing] = useState(DEFAULT_BANNER_OPTIONS.letterSpacing)

  const options: BannerOptions = { style, onChar, offChar, shadowChar, letterSpacing }

  const banner = useMemo(() => renderBanner(text, options), [options, text])
  const output = useMemo(() => banner.join('\n'), [banner])
  const width = useMemo(() => bannerWidth(text, options), [options, text])

  const unsupported = useMemo(() => {
    const known = new Set(supportedCharacters())
    return [...new Set([...text])].filter((char) => !known.has(char.toUpperCase()))
  }, [text])

  return (
    <ToolShell
      inputTitle="Banner"
      outputTitle="ASCII art"
      input={
        <>
          <ToolInput
            label="Text"
            id="banner-text"
            value={text}
            onChange={setText}
            placeholder="OPENKIT"
            hint="Letters, digits and punctuation. Spaces are kept."
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="banner-style">
                Style
              </label>
              <select
                id="banner-style"
                className="select"
                value={style}
                onChange={(event) => setStyle(event.target.value as BannerStyle)}
              >
                {BANNER_STYLES.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.label}
                  </option>
                ))}
              </select>
              {BANNER_STYLES.find((entry) => entry.value === style)?.hint && (
                <p className="hint mt-1">
                  {BANNER_STYLES.find((entry) => entry.value === style)?.hint}
                </p>
              )}
            </div>
            <div>
              <label className="label" htmlFor="banner-spacing">
                Letter spacing
              </label>
              <input
                id="banner-spacing"
                type="number"
                className="input"
                min={0}
                max={6}
                value={letterSpacing}
                onChange={(event) =>
                  setLetterSpacing(Math.min(6, Math.max(0, Number(event.target.value) || 0)))
                }
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="banner-on">
                Block character
              </label>
              <input
                id="banner-on"
                className="input font-mono"
                maxLength={1}
                value={onChar}
                onChange={(event) => setOnChar(event.target.value.slice(0, 1) || '#')}
              />
            </div>
            <div>
              <label className="label" htmlFor="banner-off">
                Space character
              </label>
              <input
                id="banner-off"
                className="input font-mono"
                maxLength={1}
                value={offChar}
                onChange={(event) => setOffChar(event.target.value.slice(0, 1) || ' ')}
              />
            </div>
            <div>
              <label className="label" htmlFor="banner-shadow">
                Shadow character
              </label>
              <input
                id="banner-shadow"
                className="input font-mono"
                maxLength={1}
                value={shadowChar}
                onChange={(event) => setShadowChar(event.target.value.slice(0, 1) || '.')}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <Button
                key={preset.value}
                size="sm"
                variant="secondary"
                onClick={() => setText(preset.value)}
              >
                {preset.label}
              </Button>
            ))}
          </div>

          {unsupported.length > 0 && (
            <p className="border-2 border-ink bg-accent-yellow/50 px-3 py-2 text-xs">
              No glyph for {unsupported.map((char) => `"${char}"`).join(', ')} — those characters are
              drawn as a plain box.
            </p>
          )}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Characters" value={text.length} tone="yellow" />
            <StatBox label="Width" value={`${width} cols`} tone="blue" />
            <StatBox label="Height" value={`${banner.length} rows`} tone="mint" />
            <StatBox label="Style" value={BANNER_STYLES.find((entry) => entry.value === style)?.label ?? style} />
          </StatRow>

          <ToolOutput
            value={output}
            downloadName="banner.txt"
            emptyMessage="Your banner appears here."
            className="output-area max-h-[420px] overflow-auto whitespace-pre text-[10px] leading-[1.15]"
          />

          <p className="hint">
            The art is made of ordinary characters, so it pastes straight into a terminal, a commit
            message or a code comment. It is drawn here, not fetched from a font service.
          </p>
        </>
      }
    />
  )
}
