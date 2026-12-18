import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { downloadText, formatBytes, readFileAsText } from '@/utils/download'
import { createCanvas, encodeCanvas, getContext } from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
} from './lib/workspace'
import {
  TERMINAL_SHELLS,
  TERMINAL_THEMES,
  drawTerminalWindow,
  parseTerminalScript,
  terminalAnimatedSvg,
  terminalLayout,
  terminalSvg,
  terminalThemeById,
  type TerminalShell,
} from './lib/terminal-window'

/**
 * Terminal Mockup — turns a shell transcript into a terminal screenshot.
 *
 * The window is drawn on a canvas, and the same window is written out as SVG
 * (static or with the lines fading in) so it can be dropped into a slide.
 */

const SAMPLE = `$ npm run build
> openkit@1.0.0 build
> vite build

vite v6.0.7 building for production...
✓ 1423 modules transformed.
dist/index.html                  0.46 kB
dist/assets/index-a1b2c3.js   184.22 kB
✓ built in 3.42s`

export default function TerminalMockupTool(_props: ToolComponentProps) {
  const [text, setText] = useState(SAMPLE)
  const [shell, setShell] = useState<TerminalShell>('zsh')
  const [theme, setTheme] = useState(TERMINAL_THEMES[0].id)
  const [title, setTitle] = useState('zsh — ~/projects/openkit')
  const [fontSize, setFontSize] = useState(16)
  const [width, setWidth] = useState(900)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  const shellInfo = useMemo(
    () => TERMINAL_SHELLS.find((entry) => entry.value === shell) ?? TERMINAL_SHELLS[0],
    [shell],
  )
  const colours = useMemo(() => terminalThemeById(theme), [theme])

  const script = useMemo(
    () => parseTerminalScript(text, shellInfo.prompt),
    [shellInfo.prompt, text],
  )

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (!text.trim()) {
        setBlob(null)
        setSvg(null)
        return
      }
      try {
        const layout = terminalLayout(width, script.lines.length, fontSize)
        const canvas = createCanvas(layout.width, layout.height)
        const ctx = getContext(canvas)

        drawTerminalWindow(ctx, {
          x: 0,
          y: 0,
          width: layout.width,
          height: layout.height,
          lines: script.lines,
          theme: colours,
          fontSize,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          title,
        })

        const result = await encodeCanvas(canvas, 'image/png')
        if (!cancelled) {
          setBlob(result)
          setSvg(
            terminalSvg({
              width: layout.width,
              height: layout.height,
              lines: script.lines,
              theme: colours,
              fontSize,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              title,
            }),
          )
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setSvg(null)
          setError(cause instanceof Error ? cause.message : 'The terminal could not be drawn.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [colours, fontSize, script.lines, text, title, width])

  const reset = useCallback(() => {
    setText('')
    setTitle('')
    setBlob(null)
    setSvg(null)
    setError(null)
  }, [])

  const onFile = useCallback(async (file: File) => {
    try {
      const content = await readFileAsText(file)
      setText(content)
      setError(null)
    } catch {
      setError('That file could not be read as text.')
    }
  }, [])

  const downloadAnimated = useCallback(() => {
    if (!svg) return
    const layout = terminalLayout(width, script.lines.length, fontSize)
    const animated = terminalAnimatedSvg({
      width: layout.width,
      height: layout.height,
      lines: script.lines,
      theme: colours,
      fontSize,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      title,
    })
    downloadText(animated, 'terminal-mockup.svg', 'image/svg+xml;charset=utf-8')
  }, [colours, fontSize, script.lines, svg, title, width])

  return (
    <ToolShell
      inputTitle="Transcript"
      outputTitle="Terminal image"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SelectField
              label="Shell"
              value={shell}
              onChange={(value) => setShell(value as TerminalShell)}
              options={TERMINAL_SHELLS.map((entry) => ({ value: entry.value, label: entry.label }))}
            />
            <SelectField
              label="Theme"
              value={theme}
              onChange={setTheme}
              options={TERMINAL_THEMES.map((entry) => ({ value: entry.id, label: entry.label }))}
            />
            <SliderField
              label="Font size"
              value={fontSize}
              onChange={setFontSize}
              min={10}
              max={28}
              step={1}
              format={(value) => `${value}px`}
            />
            <SliderField
              label="Width"
              value={width}
              onChange={setWidth}
              min={520}
              max={1400}
              step={20}
              format={(value) => `${value}px`}
            />
          </div>
          <div>
            <label className="label" htmlFor="terminal-title">
              Window title
            </label>
            <input
              id="terminal-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="zsh — ~/projects/openkit"
            />
          </div>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              const file = files[0]
              if (file) void onFile(file)
            }}
            accept=".txt,.log,.sh,.md"
            label="Drop a log file here"
            hint="or paste the transcript below"
          />

          <div>
            <label className="label" htmlFor="terminal-text">
              Transcript
            </label>
            <textarea
              id="terminal-text"
              className="textarea font-mono text-xs"
              rows={14}
              value={text}
              onChange={(event) => setText(event.target.value)}
              spellCheck={false}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-600">
              {script.lines.length} line{script.lines.length === 1 ? '' : 's'} ·{' '}
              {script.commandCount} command{script.commandCount === 1 ? '' : 's'}
            </span>
            <ResetButton onReset={reset} />
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}

          <StatRow>
            <StatBox label="Lines" value={script.lines.length} tone="yellow" />
            <StatBox label="Commands" value={script.commandCount} tone="blue" />
            <StatBox label="Theme" value={colours.label} tone="mint" />
            <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} />
          </StatRow>

          {previewUrl ? (
            <ImagePreview src={previewUrl} alt="Terminal preview" caption="Terminal preview" />
          ) : (
            <p className="text-sm text-ink-400">Paste a transcript to see the terminal.</p>
          )}

          <div className="flex flex-wrap gap-2">
            <DownloadBlobButton blob={blob} filename="terminal-mockup.png" label="Download the PNG" />
            <Button
              variant="secondary"
              disabled={!svg}
              onClick={() => {
                if (svg) downloadText(svg, 'terminal-mockup.svg', 'image/svg+xml;charset=utf-8')
              }}
            >
              Download the SVG
            </Button>
            <Button variant="secondary" disabled={!svg} onClick={downloadAnimated}>
              Download the animated SVG
            </Button>
          </div>

          <p className="hint">
            Lines that start with the shell prompt are treated as commands and drawn in the normal
            colour; everything else is output. The SVG keeps its text, so it stays sharp at any size.
          </p>
        </>
      }
    />
  )
}
