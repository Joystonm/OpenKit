import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { formatBytes, readFileAsText } from '@/utils/download'
import { createCanvas, encodeCanvas, getContext } from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
} from './lib/workspace'
import { CODE_THEMES, LANGUAGES, detectLanguage, themeById, type Language } from './lib/code-highlight'
import { drawCodeImage } from './lib/code-image'

/**
 * Code Snippet Studio — turns a piece of code into a picture you can post.
 *
 * The code is coloured with the small highlighter in `lib/code-highlight.ts`,
 * laid out in a monospace font and drawn on a canvas. Nothing is uploaded and
 * no highlighting service is called.
 */

const MONO_FONTS = [
  { value: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', label: 'System mono' },
  { value: "'JetBrains Mono', 'Fira Code', ui-monospace, monospace", label: 'JetBrains Mono' },
  { value: "'IBM Plex Mono', ui-monospace, monospace", label: 'IBM Plex Mono' },
  { value: "'Courier New', Courier, monospace", label: 'Courier' },
]

const SAMPLE = `export function greet(name: string): string {
  // Say hello, politely.
  const greeting = \`Hello, \${name}!\`
  return greeting.trim()
}`

export default function CodeSnippetStudioTool(_props: ToolComponentProps) {
  const [code, setCode] = useState(SAMPLE)
  const [language, setLanguage] = useState<Language>('typescript')
  const [theme, setTheme] = useState(CODE_THEMES[0].id)
  const [fontSize, setFontSize] = useState(18)
  const [fontFamily, setFontFamily] = useState(MONO_FONTS[0].value)
  const [padding, setPadding] = useState(28)
  const [title, setTitle] = useState('hello.ts')
  const [showChrome, setShowChrome] = useState(true)
  const [showLineNumbers, setShowLineNumbers] = useState(true)
  const [maxWidth, setMaxWidth] = useState(900)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)
  const colours = useMemo(() => themeById(theme), [theme])

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (!code.trim()) {
        setBlob(null)
        return
      }
      try {
        // Draw once on a scratch canvas to learn the size the code needs,
        // then resize the canvas and draw again at the right size.
        const probe = createCanvas(maxWidth, 400)
        const probeCtx = getContext(probe)
        const metrics = drawCodeImage(probeCtx, {
          code,
          language,
          theme: colours,
          fontSize,
          fontFamily,
          showChrome,
          showLineNumbers,
          title,
          padding,
          maxWidth,
        })

        const canvas = createCanvas(metrics.width, metrics.height)
        const ctx = getContext(canvas)
        drawCodeImage(ctx, {
          code,
          language,
          theme: colours,
          fontSize,
          fontFamily,
          showChrome,
          showLineNumbers,
          title,
          padding,
          maxWidth,
        })

        const result = await encodeCanvas(canvas, 'image/png')
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The snippet could not be drawn.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [
    code,
    colours,
    fontFamily,
    fontSize,
    language,
    maxWidth,
    padding,
    showChrome,
    showLineNumbers,
    title,
  ])

  const detect = useCallback(() => {
    setLanguage(detectLanguage(code))
  }, [code])

  const onFile = useCallback(async (file: File) => {
    try {
      const text = await readFileAsText(file)
      setCode(text)
      setFileName(file.name)
      setTitle(file.name)
      setLanguage(detectLanguage(text))
      setError(null)
    } catch {
      setError('That file could not be read as text.')
    }
  }, [])

  const reset = useCallback(() => {
    setCode('')
    setTitle('')
    setFileName(null)
    setBlob(null)
    setError(null)
  }, [])

  const lineCount = code ? code.split('\n').length : 0

  return (
    <ToolShell
      inputTitle="Your code"
      outputTitle="Snippet image"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <SelectField
              label="Language"
              value={language}
              onChange={(value) => setLanguage(value as Language)}
              options={LANGUAGES}
            />
            <SelectField
              label="Theme"
              value={theme}
              onChange={setTheme}
              options={CODE_THEMES.map((entry) => ({ value: entry.id, label: entry.label }))}
            />
            <SelectField
              label="Font"
              value={fontFamily}
              onChange={setFontFamily}
              options={MONO_FONTS}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SliderField
              label="Font size"
              value={fontSize}
              onChange={setFontSize}
              min={11}
              max={34}
              step={1}
              format={(value) => `${value}px`}
            />
            <SliderField
              label="Padding"
              value={padding}
              onChange={setPadding}
              min={8}
              max={72}
              step={2}
              format={(value) => `${value}px`}
            />
            <SliderField
              label="Maximum width"
              value={maxWidth}
              onChange={setMaxWidth}
              min={320}
              max={1600}
              step={20}
              format={(value) => `${value}px`}
            />
            <div className="flex flex-col gap-2 justify-end">
              <Button size="sm" variant="secondary" onClick={detect}>
                Detect the language
              </Button>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="snippet-title">
              Title bar
            </label>
            <input
              id="snippet-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="hello.ts"
            />
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={showChrome}
                onChange={(event) => setShowChrome(event.target.checked)}
              />
              Window chrome
            </label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={showLineNumbers}
                onChange={(event) => setShowLineNumbers(event.target.checked)}
              />
              Line numbers
            </label>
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
            accept=".ts,.tsx,.js,.jsx,.py,.go,.rs,.sh,.json,.html,.css,.java,.cs,.rb,.php,.txt"
            label="Drop a source file here"
            hint="or paste the code below"
          />

          <div>
            <label className="label" htmlFor="snippet-code">
              Code
            </label>
            <textarea
              id="snippet-code"
              className="textarea font-mono text-xs"
              rows={12}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              spellCheck={false}
              placeholder="Paste your code here"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="truncate font-mono text-ink-600">
              {fileName ? `${fileName} — ` : ''}
              {lineCount} line{lineCount === 1 ? '' : 's'}
            </span>
            <ResetButton onReset={reset} />
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}

          <StatRow>
            <StatBox label="Lines" value={lineCount} tone="yellow" />
            <StatBox label="Language" value={LANGUAGES.find((l) => l.value === language)?.label ?? language} tone="blue" />
            <StatBox label="Theme" value={colours.label} tone="mint" />
            <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} />
          </StatRow>

          {previewUrl ? (
            <ImagePreview src={previewUrl} alt="Code snippet preview" caption="Snippet preview" />
          ) : (
            <p className="text-sm text-ink-400">Paste some code to see the snippet.</p>
          )}

          <DownloadBlobButton
            blob={blob}
            filename="code-snippet.png"
            label="Download the snippet"
          />

          <p className="hint">
            The colours come from a highlighter that runs in this tab — the code is never sent
            anywhere, and no image service is involved.
          </p>
        </>
      }
    />
  )
}
