import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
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
import { diffLines, toLines, type DiffLine } from '../developer/lib/diff'

/**
 * Code Diff Image — renders the difference between two versions of a file as
 * a picture you can drop into a pull request or a slide.
 *
 * The diff is computed in the browser with the same longest-common-subsequence
 * routine the diff tool uses. Nothing is uploaded.
 */

interface DiffTheme {
  id: string
  label: string
  background: string
  chrome: string
  text: string
  dim: string
  addedBackground: string
  addedText: string
  removedBackground: string
  removedText: string
  addedMark: string
  removedMark: string
}

const DIFF_THEMES: DiffTheme[] = [
  {
    id: 'light',
    label: 'Light',
    background: '#FFFFFF',
    chrome: '#F1EFE8',
    text: '#171717',
    dim: '#8A857A',
    addedBackground: '#DCF3E4',
    addedText: '#14532D',
    removedBackground: '#FBE0DE',
    removedText: '#7F1D1D',
    addedMark: '+',
    removedMark: '-',
  },
  {
    id: 'dark',
    label: 'Dark',
    background: '#12151C',
    chrome: '#1B2029',
    text: '#E6E8EE',
    dim: '#6C7689',
    addedBackground: '#14301F',
    addedText: '#9FE3BE',
    removedBackground: '#3A1A1C',
    removedText: '#FFA79B',
    addedMark: '+',
    removedMark: '-',
  },
]

const BEFORE_SAMPLE = `function total(items) {
  return items.reduce((sum, item) => sum + item.price, 0)
}`

const AFTER_SAMPLE = `function total(items) {
  return items
    .filter((item) => item.price > 0)
    .reduce((sum, item) => sum + item.price * item.quantity, 0)
}`

export default function CodeDiffImageTool(_props: ToolComponentProps) {
  const [before, setBefore] = useState(BEFORE_SAMPLE)
  const [after, setAfter] = useState(AFTER_SAMPLE)
  const [theme, setTheme] = useState(DIFF_THEMES[0].id)
  const [fontSize, setFontSize] = useState(15)
  const [width, setWidth] = useState(1000)
  const [showNumbers, setShowNumbers] = useState(true)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)
  const colours = useMemo(
    () => DIFF_THEMES.find((entry) => entry.id === theme) ?? DIFF_THEMES[0],
    [theme],
  )

  const lines = useMemo<DiffLine[]>(() => {
    if (!before.trim() && !after.trim()) return []
    return diffLines(toLines(before), toLines(after))
  }, [after, before])

  const stats = useMemo(() => {
    let added = 0
    let removed = 0
    for (const line of lines) {
      if (line.kind === 'added') added += 1
      if (line.kind === 'removed') removed += 1
    }
    return { added, removed }
  }, [lines])

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (!lines.length) {
        setBlob(null)
        return
      }
      try {
        const canvas = createCanvas(width, 200)
        const ctx = getContext(canvas)

        ctx.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
        const charWidth = Math.max(1, ctx.measureText('0').width)
        const lineHeight = Math.round(fontSize * 1.65)
        const gutter = showNumbers ? Math.round(charWidth * 7) : 0
        const chromeHeight = 34

        const longest = lines.reduce((max, line) => Math.max(max, line.text.length), 0)
        const needed = gutter + charWidth * 2 + longest * charWidth + 24
        const finalWidth = Math.max(width, Math.min(1600, Math.round(needed)))
        const height = chromeHeight + lines.length * lineHeight + 8

        canvas.width = finalWidth
        canvas.height = height
        const ctx2 = getContext(canvas)

        ctx2.fillStyle = colours.background
        ctx2.fillRect(0, 0, finalWidth, height)

        ctx2.fillStyle = colours.chrome
        ctx2.fillRect(0, 0, finalWidth, chromeHeight)
        ctx2.fillStyle = colours.dim
        ctx2.font = `600 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
        ctx2.textAlign = 'left'
        ctx2.textBaseline = 'middle'
        ctx2.fillText('diff', 14, chromeHeight / 2)

        ctx2.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
        ctx2.textBaseline = 'middle'

        lines.forEach((line, index) => {
          const y = chromeHeight + index * lineHeight

          if (line.kind === 'added') {
            ctx2.fillStyle = colours.addedBackground
            ctx2.fillRect(0, y, finalWidth, lineHeight)
          } else if (line.kind === 'removed') {
            ctx2.fillStyle = colours.removedBackground
            ctx2.fillRect(0, y, finalWidth, lineHeight)
          }

          let x = 12
          ctx2.fillStyle = line.kind === 'added' ? colours.addedText : colours.removedText
          ctx2.fillText(line.kind === 'added' ? colours.addedMark : colours.removedMark, x, y + lineHeight / 2)
          x += charWidth * 2

          if (showNumbers) {
            ctx2.fillStyle = colours.dim
            ctx2.textAlign = 'right'
            ctx2.fillText(line.leftNumber === null ? '' : String(line.leftNumber), x - charWidth * 2, y + lineHeight / 2)
            ctx2.fillText(line.rightNumber === null ? '' : String(line.rightNumber), x - charWidth * 0.5, y + lineHeight / 2)
            ctx2.textAlign = 'left'
            x += charWidth * 0.5
          }

          ctx2.fillStyle =
            line.kind === 'added'
              ? colours.addedText
              : line.kind === 'removed'
                ? colours.removedText
                : colours.text
          ctx2.fillText(line.text, x + charWidth * 2, y + lineHeight / 2)
        })

        const result = await encodeCanvas(canvas, 'image/png')
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The diff could not be drawn.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [colours, fontSize, lines, showNumbers, width])

  const reset = useCallback(() => {
    setBefore('')
    setAfter('')
    setBlob(null)
    setError(null)
  }, [])

  const onFile = useCallback(async (file: File) => {
    try {
      const text = await readFileAsText(file)
      setBefore(text)
      setAfter(text)
      setError(null)
    } catch {
      setError('That file could not be read as text.')
    }
  }, [])

  return (
    <ToolShell
      inputTitle="Before and after"
      outputTitle="Diff image"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <SelectField
              label="Theme"
              value={theme}
              onChange={setTheme}
              options={DIFF_THEMES.map((entry) => ({ value: entry.id, label: entry.label }))}
            />
            <SliderField
              label="Font size"
              value={fontSize}
              onChange={setFontSize}
              min={10}
              max={26}
              step={1}
              format={(value) => `${value}px`}
            />
            <SliderField
              label="Width"
              value={width}
              onChange={setWidth}
              min={520}
              max={1600}
              step={20}
              format={(value) => `${value}px`}
              hint="The image grows if a line is wider than this."
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={showNumbers}
              onChange={(event) => setShowNumbers(event.target.checked)}
            />
            Show line numbers
          </label>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              const file = files[0]
              if (file) void onFile(file)
            }}
            accept=".ts,.tsx,.js,.jsx,.py,.go,.rs,.sh,.json,.html,.css,.txt"
            label="Drop a file to start from it"
            hint="it fills both boxes so you can edit the 'after' side"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="diff-before">
                Before
              </label>
              <textarea
                id="diff-before"
                className="textarea font-mono text-xs"
                rows={10}
                value={before}
                onChange={(event) => setBefore(event.target.value)}
                spellCheck={false}
              />
            </div>
            <div>
              <label className="label" htmlFor="diff-after">
                After
              </label>
              <textarea
                id="diff-after"
                className="textarea font-mono text-xs"
                rows={10}
                value={after}
                onChange={(event) => setAfter(event.target.value)}
                spellCheck={false}
              />
            </div>
          </div>

          <p className="hint">
            Paste a file into either box to start from the same text on both sides. The comparison
            runs in this tab.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-600">
              {lines.length} line{lines.length === 1 ? '' : 's'} compared
            </span>
            <ResetButton onReset={reset} />
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}

          <StatRow>
            <StatBox label="Added" value={`+${stats.added}`} tone="mint" />
            <StatBox label="Removed" value={`-${stats.removed}`} tone="coral" />
            <StatBox label="Compared lines" value={lines.length} tone="blue" />
            <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} />
          </StatRow>

          {previewUrl ? (
            <ImagePreview src={previewUrl} alt="Code diff preview" caption="Diff preview" />
          ) : (
            <p className="text-sm text-ink-400">Put some text on both sides to see the diff.</p>
          )}

          <DownloadBlobButton blob={blob} filename="code-diff.png" label="Download the diff image" />

          <p className="hint">
            The diff is calculated with a longest-common-subsequence routine in this tab. No code is
            sent to a server.
          </p>
        </>
      }
    />
  )
}
