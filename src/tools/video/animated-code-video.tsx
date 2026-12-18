import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, readFileAsText } from '@/utils/download'
import { createCanvas, getContext } from '../images/lib/canvas'
import {
  CODE_THEMES,
  LANGUAGES,
  detectLanguage,
  themeById,
  type Language,
} from '../images/lib/code-highlight'
import { drawCodeImage, measureCodeImage } from '../images/lib/code-image'
import { describeMime, pickWebmMime } from './shared'

/**
 * Animated Code Video — types a piece of code out and records it as a video.
 *
 * The frames are drawn on a canvas and captured with `MediaRecorder`, exactly
 * like the screen recorder, so the file never leaves the machine.
 */

const MONO_FONTS = [
  { value: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', label: 'System mono' },
  { value: "'JetBrains Mono', 'Fira Code', ui-monospace, monospace", label: 'JetBrains Mono' },
  { value: "'IBM Plex Mono', ui-monospace, monospace", label: 'IBM Plex Mono' },
  { value: "'Courier New', Courier, monospace", label: 'Courier' },
]

/** How fast the code is typed out, in characters per second. */
const SPEEDS = [8, 15, 25, 40, 70, 120]

const SAMPLE = `const scores = [42, 17, 93, 8, 61]
const best = scores.reduce((a, b) => (a > b ? a : b))
console.log(\`The best score is \${best}\`)`

export default function AnimatedCodeVideoTool(_props: ToolComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const frameRef = useRef<number | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)

  const [code, setCode] = useState(SAMPLE)
  const [language, setLanguage] = useState<Language>('javascript')
  const [theme, setTheme] = useState(CODE_THEMES[0].id)
  const [fontFamily, setFontFamily] = useState(MONO_FONTS[0].value)
  const [fontSize, setFontSize] = useState(20)
  const [title, setTitle] = useState('scores.js')
  const [showChrome, setShowChrome] = useState(true)
  const [showLineNumbers, setShowLineNumbers] = useState(true)
  const [speed, setSpeed] = useState(25)
  const [holdSeconds, setHoldSeconds] = useState(1.5)
  const [fps, setFps] = useState(30)

  const [playing, setPlaying] = useState(false)
  const [recording, setRecording] = useState(false)
  const [result, setResult] = useState<{ blob: Blob; mime: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)

  const colours = useMemo(() => themeById(theme), [theme])
  const mime = pickWebmMime('vp9')

  const totalChars = code.length
  const durationSeconds = totalChars > 0 ? totalChars / speed + holdSeconds : 0

  /** Draw the code with the first `chars` characters visible. */
  const drawFrame = useCallback(
    (chars: number) => {
      const canvas = canvasRef.current
      if (!canvas) return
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
        padding: 28,
        maxWidth: 1600,
        maxChars: chars,
        highlightLine: lineOf(code, chars),
      })
    },
    [code, colours, fontFamily, fontSize, language, showChrome, showLineNumbers, title],
  )

  /** Resize the canvas so it always fits the whole block of code. */
  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const probe = createCanvas(1600, 400)
    const metrics = measureCodeImage(getContext(probe), {
      code,
      language,
      theme: colours,
      fontSize,
      fontFamily,
      showChrome,
      showLineNumbers,
      title,
      padding: 28,
      maxWidth: 1600,
    })
    // Video encoders like even dimensions.
    canvas.width = Math.max(2, Math.round(metrics.width / 2) * 2)
    canvas.height = Math.max(2, Math.round(metrics.height / 2) * 2)
  }, [code, colours, fontFamily, fontSize, language, showChrome, showLineNumbers, title])

  // Keep the canvas the right size, and draw the finished code when idle.
  useEffect(() => {
    try {
      resizeCanvas()
      drawFrame(totalChars)
      setError(null)
    } catch (cause) {
      // A browser without a 2D canvas cannot draw the frames at all.
      setError(
        cause instanceof Error
          ? cause.message
          : 'This browser cannot draw the animation.',
      )
    }
  }, [drawFrame, resizeCanvas, totalChars])

  /** The animation loop: reveal characters as the clock runs. */
  const animate = useCallback(
    async (durationMs: number) => {
      const startedAt = performance.now()
      await new Promise<void>((resolve) => {
        const tick = () => {
          const elapsed = performance.now() - startedAt
          const chars = Math.min(totalChars, Math.floor((elapsed / 1000) * speed))
          drawFrame(chars)
          setProgress(Math.min(1, elapsed / durationMs))
          if (elapsed >= durationMs) {
            resolve()
            return
          }
          frameRef.current = requestAnimationFrame(tick)
        }
        frameRef.current = requestAnimationFrame(tick)
      })
      drawFrame(totalChars)
    },
    [drawFrame, speed, totalChars],
  )

  /** Play the animation in the preview without recording it. */
  const play = useCallback(async () => {
    if (playing || recording) return
    setPlaying(true)
    setError(null)
    try {
      await animate(durationSeconds * 1000)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The preview stopped unexpectedly.')
    } finally {
      setPlaying(false)
    }
  }, [animate, durationSeconds, playing, recording])

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    },
    [],
  )

  /** Record the animation and keep the resulting file. */
  const record = useCallback(async () => {
    if (recording) return
    if (!mime) {
      setError('This browser cannot record WebM video, so the animation cannot be saved here.')
      return
    }
    if (totalChars === 0) {
      setError('There is no code to record.')
      return
    }

    const canvas = canvasRef.current
    if (!canvas) return

    setRecording(true)
    setError(null)
    setResult(null)
    setProgress(0)

    const stream = canvas.captureStream(Math.max(1, Math.min(60, fps)))
    const chunks: BlobPart[] = []
    let recorder: MediaRecorder
    try {
      recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: 4_000_000,
      })
    } catch {
      for (const track of stream.getTracks()) track.stop()
      setRecording(false)
      setError('This browser could not start a MediaRecorder for the selected format.')
      return
    }

    const finished = new Promise<void>((resolve) => {
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunks.push(event.data)
      }
      recorder.onstop = () => resolve()
      recorder.onerror = () => resolve()
    })

    recorderRef.current = recorder
    recorder.start(200)

    try {
      await animate(durationSeconds * 1000)
    } finally {
      try {
        recorder.stop()
      } catch {
        // The recorder may already be inactive.
      }
      await finished
      recorderRef.current = null
      for (const track of stream.getTracks()) track.stop()
      setRecording(false)
    }

    if (chunks.length === 0) {
      setError('The recorder produced no data. The browser may have refused to encode the canvas.')
      return
    }

    setResult({ blob: new Blob(chunks, { type: mime }), mime })
  }, [animate, durationSeconds, fps, mime, recording, totalChars])

  const onFile = useCallback(async (file: File) => {
    try {
      const text = await readFileAsText(file)
      setCode(text)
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
    setResult(null)
    setError(null)
    setProgress(0)
  }, [])

  return (
    <ToolShell
      inputTitle="Your code"
      outputTitle="Animated video"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label" htmlFor="acv-language">
                Language
              </label>
              <select
                id="acv-language"
                className="select"
                value={language}
                onChange={(event) => setLanguage(event.target.value as Language)}
              >
                {LANGUAGES.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="acv-theme">
                Theme
              </label>
              <select
                id="acv-theme"
                className="select"
                value={theme}
                onChange={(event) => setTheme(event.target.value)}
              >
                {CODE_THEMES.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="acv-font">
                Font
              </label>
              <select
                id="acv-font"
                className="select"
                value={fontFamily}
                onChange={(event) => setFontFamily(event.target.value)}
              >
                {MONO_FONTS.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="acv-speed">
                Typing speed
              </label>
              <select
                id="acv-speed"
                className="select"
                value={speed}
                onChange={(event) => setSpeed(Number(event.target.value))}
              >
                {SPEEDS.map((value) => (
                  <option key={value} value={value}>
                    {value} characters a second
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label" htmlFor="acv-fontsize">
                Font size
              </label>
              <input
                id="acv-fontsize"
                type="number"
                className="input"
                min={10}
                max={40}
                value={fontSize}
                onChange={(event) => setFontSize(Number(event.target.value) || 20)}
              />
            </div>
            <div>
              <label className="label" htmlFor="acv-hold">
                Hold at the end (seconds)
              </label>
              <input
                id="acv-hold"
                type="number"
                className="input"
                min={0}
                max={10}
                step={0.5}
                value={holdSeconds}
                onChange={(event) => setHoldSeconds(Number(event.target.value) || 0)}
              />
            </div>
            <div>
              <label className="label" htmlFor="acv-fps">
                Frame rate
              </label>
              <select
                id="acv-fps"
                className="select"
                value={fps}
                onChange={(event) => setFps(Number(event.target.value))}
              >
                {[24, 30, 60].map((value) => (
                  <option key={value} value={value}>
                    {value} fps
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="acv-title">
                Title bar
              </label>
              <input
                id="acv-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="scores.js"
              />
            </div>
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
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setLanguage(detectLanguage(code))}
            >
              Detect the language
            </Button>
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
            <label className="label" htmlFor="acv-code">
              Code
            </label>
            <textarea
              id="acv-code"
              className="textarea font-mono text-xs"
              rows={10}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              spellCheck={false}
              placeholder="Paste your code here"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-600">
              {totalChars} characters · about {durationSeconds.toFixed(1)}s of video
            </span>
            <Button size="sm" variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void play()} disabled={playing || recording || totalChars === 0}>
              {playing ? 'Playing…' : 'Play the preview'}
            </Button>
            <Button
              variant="primary"
              onClick={() => void record()}
              disabled={recording || playing || !mime || totalChars === 0}
            >
              {recording ? 'Recording…' : 'Record the video'}
            </Button>
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}

          <StatRow>
            <StatBox label="Characters" value={totalChars} tone="yellow" />
            <StatBox label="Length" value={`${durationSeconds.toFixed(1)}s`} tone="blue" />
            <StatBox label="Frame rate" value={`${fps} fps`} tone="mint" />
            <StatBox label="File size" value={formatBytes(result?.blob.size ?? 0)} />
          </StatRow>

          <div className="border-2 border-ink bg-card p-2">
            <canvas ref={canvasRef} className="w-full" />
          </div>

          {(playing || recording) && (
            <div className="h-3 w-full border-2 border-ink bg-card">
              <div className="h-full bg-accent-mint" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}

          {result ? (
            <>
              <video
                src={URL.createObjectURL(result.blob)}
                controls
                className="w-full border-2 border-ink bg-black"
              />
              <Button
                variant="primary"
                onClick={() => downloadBlob(result.blob, 'code-animation.webm')}
              >
                Download the video
              </Button>
              <p className="text-sm text-ink-600">
                A {describeMime(result.mime)} file recorded in this browser. Nothing was uploaded.
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-400">
              Record the animation to get a video file you can post.
            </p>
          )}

          <p className="hint">
            Recording happens in real time — the video is as long as the animation takes. Keep the
            code short so the wait stays reasonable.
          </p>
        </>
      }
    />
  )
}

/** The zero-based line the character at `index` falls on. */
function lineOf(code: string, index: number): number {
  let line = 0
  for (let position = 0; position < index && position < code.length; position += 1) {
    if (code[position] === '\n') line += 1
  }
  return line
}
