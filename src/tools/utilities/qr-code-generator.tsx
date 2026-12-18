import { useCallback, useEffect, useRef, useState } from 'react'
import { toCanvas } from 'qrcode'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'

type ErrorLevel = 'L' | 'M' | 'Q' | 'H'

const LEVELS: { id: ErrorLevel; label: string; recovery: string }[] = [
  { id: 'L', label: 'L — 7% recovery', recovery: 'Best for clean, short content' },
  { id: 'M', label: 'M — 15% recovery', recovery: 'Default balance of size and safety' },
  { id: 'Q', label: 'Q — 25% recovery', recovery: 'Good for printed codes' },
  { id: 'H', label: 'H — 30% recovery', recovery: 'Best for logos and damage' },
]

const SIZES = [128, 256, 512, 1024]

/**
 * QR Code Generator — renders a QR code to a canvas and lets it be downloaded
 * as a PNG. Everything happens in the browser.
 */
export default function QrCodeGeneratorTool(_props: ToolComponentProps) {
  const [content, setContent] = useState<string>('https://openkit.app')
  const [size, setSize] = useState<number>(512)
  const [level, setLevel] = useState<ErrorLevel>('M')
  const [dark, setDark] = useState<string>('#171717')
  const [light, setLight] = useState<string>('#FFFFFF')
  const [margin, setMargin] = useState<string>('4')
  const [error, setError] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const marginValue = Math.max(0, Math.min(20, Number.parseInt(margin, 10) || 0))

  const render = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (content.trim() === '') {
      setError('Enter the text or URL to encode.')
      return
    }
    try {
      await toCanvas(canvas, content, {
        width: size,
        margin: marginValue,
        errorCorrectionLevel: level,
        color: { dark, light },
      })
      setError(null)
    } catch (renderError) {
      setError(
        renderError instanceof Error
          ? renderError.message
          : 'The QR code could not be rendered.',
      )
    }
  }, [content, dark, level, light, marginValue, size])

  useEffect(() => {
    void render()
  }, [render])

  const download = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'qr-code.png')
    }, 'image/png')
  }

  const bytes = new TextEncoder().encode(content).length

  return (
    <ToolShell
      inputTitle="Content"
      outputTitle="QR code"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="qr-content">
              Text or URL to encode
            </label>
            <textarea
              id="qr-content"
              className="textarea font-mono text-[13px]"
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="https://example.com"
            />
          </div>

          <div>
            <label className="label" htmlFor="qr-size">
              Size (px)
            </label>
            <select
              id="qr-size"
              className="select"
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
            >
              {SIZES.map((s) => (
                <option key={s} value={s}>
                  {s} × {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="qr-level">
              Error correction level
            </label>
            <select
              id="qr-level"
              className="select"
              value={level}
              onChange={(e) => setLevel(e.target.value as ErrorLevel)}
            >
              {LEVELS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
            <p className="hint mt-1">
              {LEVELS.find((l) => l.id === level)?.recovery}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="qr-dark">
                Foreground
              </label>
              <input
                id="qr-dark"
                type="color"
                className="input h-10 p-1"
                value={dark}
                onChange={(e) => setDark(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="qr-light">
                Background
              </label>
              <input
                id="qr-light"
                type="color"
                className="input h-10 p-1"
                value={light}
                onChange={(e) => setLight(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="qr-margin">
              Quiet zone (modules)
            </label>
            <input
              id="qr-margin"
              className="input font-mono"
              inputMode="numeric"
              value={margin}
              onChange={(e) => setMargin(e.target.value)}
            />
            <p className="hint mt-1">
              The blank border around the code. Keep at least 4 modules so
              scanners can lock on.
            </p>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setContent('https://openkit.app')
              setSize(512)
              setLevel('M')
              setDark('#171717')
              setLight('#FFFFFF')
              setMargin('4')
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {error ? (
            <ErrorState
              title="Cannot render the code"
              message={error}
              onRetry={() => void render()}
            />
          ) : (
            <>
              <div className="flex justify-center border-2 border-ink bg-paper p-4">
                <canvas
                  ref={canvasRef}
                  className="h-auto max-w-full"
                  style={{ imageRendering: 'pixelated' }}
                  role="img"
                  aria-label="Generated QR code"
                />
              </div>
              <StatRow>
                <StatBox label="Size" tone="yellow" value={`${size} × ${size} px`} />
                <StatBox label="Error correction" value={level} hint="Recovery level" />
                <StatBox label="Characters" value={bytes} hint="UTF-8 bytes" />
                <StatBox label="Quiet zone" value={`${marginValue} modules`} />
              </StatRow>
              <Button variant="primary" onClick={download}>
                Download PNG
              </Button>
            </>
          )}
        </div>
      }
    />
  )
}
