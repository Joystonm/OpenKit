import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, loadImageFile } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  DEFAULT_BRANDED_QR,
  brandedQrLayout,
  composeBrandedQr,
  renderQrCanvas,
  type BrandedQrErrorLevel,
  type BrandedQrOptions,
} from './branded-qr'

/**
 * Branded QR Code — a QR code with a frame, a logo and a caption around it.
 *
 * The code is drawn on a canvas in this tab. The logo is read from the local
 * file the visitor picks and never leaves the machine.
 */

const LEVELS: { id: BrandedQrErrorLevel; label: string; hint: string }[] = [
  { id: 'L', label: 'L — 7% recovery', hint: 'Smallest code' },
  { id: 'M', label: 'M — 15% recovery', hint: 'A good default' },
  { id: 'Q', label: 'Q — 25% recovery', hint: 'Good for print' },
  { id: 'H', label: 'H — 30% recovery', hint: 'Needed when a logo covers the code' },
]

const FRAME_COLOURS = [
  { label: 'Ink', value: '#171717' },
  { label: 'Blue', value: '#78A9FF' },
  { label: 'Coral', value: '#FF8066' },
  { label: 'Mint', value: '#9FE3BE' },
  { label: 'Yellow', value: '#FFE45C' },
]

export default function BrandedQrCodeTool(_props: ToolComponentProps) {
  const [content, setContent] = useState(DEFAULT_BRANDED_QR.content)
  const [qrSize, setQrSize] = useState(DEFAULT_BRANDED_QR.qrSize)
  const [dark, setDark] = useState(DEFAULT_BRANDED_QR.dark)
  const [light, setLight] = useState(DEFAULT_BRANDED_QR.light)
  const [frameColour, setFrameColour] = useState(DEFAULT_BRANDED_QR.frameColour)
  const [frameWidth, setFrameWidth] = useState(DEFAULT_BRANDED_QR.frameWidth)
  const [cornerRadius, setCornerRadius] = useState(DEFAULT_BRANDED_QR.cornerRadius)
  const [logoScale, setLogoScale] = useState(DEFAULT_BRANDED_QR.logoScale)
  const [logo, setLogo] = useState<HTMLImageElement | null>(null)
  const [logoName, setLogoName] = useState<string | null>(null)
  const [label, setLabel] = useState(DEFAULT_BRANDED_QR.label)
  const [labelColour, setLabelColour] = useState(DEFAULT_BRANDED_QR.labelColour)
  const [labelBackground, setLabelBackground] = useState(DEFAULT_BRANDED_QR.labelBackground)
  const [level, setLevel] = useState<BrandedQrErrorLevel>('M')
  const [error, setError] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const options: BrandedQrOptions = useMemo(
    () => ({
      content,
      qrSize,
      dark,
      light,
      frameColour,
      frameWidth,
      cornerRadius,
      logoScale,
      logo,
      label,
      labelColour,
      labelBackground,
    }),
    [
      content,
      cornerRadius,
      dark,
      frameColour,
      frameWidth,
      label,
      labelBackground,
      labelColour,
      light,
      logo,
      logoScale,
      qrSize,
    ],
  )

  const layout = brandedQrLayout(options)

  const render = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!content.trim()) {
      setError('Enter the text or URL to encode.')
      return
    }
    try {
      const qr = await renderQrCanvas(options, level)
      composeBrandedQr(canvas, qr, options)
      setError(null)
    } catch (renderError) {
      setError(
        renderError instanceof Error
          ? renderError.message
          : 'The QR code could not be rendered.',
      )
    }
  }, [content, level, options])

  useEffect(() => {
    void render()
  }, [render])

  const handleLogo = async (file: File | undefined) => {
    if (!file) return
    try {
      const img = await loadImageFile(file)
      setLogo(img)
      setLogoName(file.name)
    } catch {
      setError('That file could not be read as an image.')
    }
  }

  const download = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'branded-qr.png')
    }, 'image/png')
  }

  const reset = () => {
    setContent(DEFAULT_BRANDED_QR.content)
    setQrSize(DEFAULT_BRANDED_QR.qrSize)
    setDark(DEFAULT_BRANDED_QR.dark)
    setLight(DEFAULT_BRANDED_QR.light)
    setFrameColour(DEFAULT_BRANDED_QR.frameColour)
    setFrameWidth(DEFAULT_BRANDED_QR.frameWidth)
    setCornerRadius(DEFAULT_BRANDED_QR.cornerRadius)
    setLogoScale(DEFAULT_BRANDED_QR.logoScale)
    setLogo(null)
    setLogoName(null)
    setLabel(DEFAULT_BRANDED_QR.label)
    setLabelColour(DEFAULT_BRANDED_QR.labelColour)
    setLabelBackground(DEFAULT_BRANDED_QR.labelBackground)
    setLevel('M')
  }

  const hasLogo = Boolean(logo) && logoScale > 0

  return (
    <ToolShell
      inputTitle="Code"
      outputTitle="Branded QR"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="branded-content">
              Text or URL to encode
            </label>
            <textarea
              id="branded-content"
              className="textarea font-mono text-[13px]"
              rows={3}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="https://example.com"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="branded-size">
                Code size (px)
              </label>
              <input
                id="branded-size"
                type="number"
                className="input"
                min={120}
                max={1000}
                step={20}
                value={qrSize}
                onChange={(event) =>
                  setQrSize(Math.min(1000, Math.max(120, Number(event.target.value) || 420)))
                }
              />
            </div>
            <div>
              <label className="label" htmlFor="branded-level">
                Error correction
              </label>
              <select
                id="branded-level"
                className="select"
                value={level}
                onChange={(event) => setLevel(event.target.value as BrandedQrErrorLevel)}
              >
                {LEVELS.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
              <p className="hint mt-1">
                {hasLogo ? 'Forced to H — a logo needs the extra recovery.' : LEVELS.find((l) => l.id === level)?.hint}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="branded-dark">
                Code colour
              </label>
              <input
                id="branded-dark"
                type="color"
                className="input h-10 p-1"
                value={dark}
                onChange={(event) => setDark(event.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="branded-light">
                Background
              </label>
              <input
                id="branded-light"
                type="color"
                className="input h-10 p-1"
                value={light}
                onChange={(event) => setLight(event.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="branded-frame">
                Frame colour
              </label>
              <input
                id="branded-frame"
                type="color"
                className="input h-10 p-1"
                value={frameColour}
                onChange={(event) => setFrameColour(event.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="branded-frame-width">
                Frame thickness
              </label>
              <input
                id="branded-frame-width"
                type="number"
                className="input"
                min={0}
                max={40}
                value={frameWidth}
                onChange={(event) =>
                  setFrameWidth(Math.min(40, Math.max(0, Number(event.target.value) || 0)))
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {FRAME_COLOURS.map((entry) => (
              <button
                key={entry.value}
                type="button"
                className="border-2 border-ink px-2 py-1 font-mono text-[11px]"
                style={{ backgroundColor: entry.value, color: '#FFFFFF' }}
                onClick={() => setFrameColour(entry.value)}
              >
                {entry.label}
              </button>
            ))}
          </div>

          <div>
            <label className="label" htmlFor="branded-radius">
              Corner radius (px)
            </label>
            <input
              id="branded-radius"
              type="number"
              className="input"
              min={0}
              max={80}
              value={cornerRadius}
              onChange={(event) =>
                setCornerRadius(Math.min(80, Math.max(0, Number(event.target.value) || 0)))
              }
            />
          </div>

          <div>
            <label className="label" htmlFor="branded-logo">
              Logo
            </label>
            <input
              id="branded-logo"
              type="file"
              accept="image/*"
              className="input file:mr-3 file:border-0 file:bg-accent-yellow file:px-3 file:py-1 file:font-display file:text-xs file:font-bold"
              onChange={(event) => void handleLogo(event.target.files?.[0])}
            />
            <p className="hint mt-1">
              {logoName
                ? `“${logoName}” — ${logoScale > 0 ? `${Math.round(logoScale * 100)}% of the code` : 'not shown until you set a size below'}. The file stays on your machine.`
                : 'Optional. The file is read in your browser and never uploaded.'}
            </p>
          </div>

          {logo && (
            <div>
              <label className="label" htmlFor="branded-logo-scale">
                Logo size ({Math.round(logoScale * 100)}% of the code)
              </label>
              <input
                id="branded-logo-scale"
                type="range"
                className="w-full accent-[#171717]"
                min={0}
                max={30}
                value={Math.round(logoScale * 100)}
                onChange={(event) => setLogoScale(Number(event.target.value) / 100)}
              />
              <p className="hint mt-1">
                Keep it under about 20% — a bigger logo covers too many modules and some scanners
                will struggle.
              </p>
            </div>
          )}

          <div>
            <label className="label" htmlFor="branded-label">
              Caption
            </label>
            <input
              id="branded-label"
              className="input"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Scan to open"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="branded-label-bg">
                Caption band
              </label>
              <input
                id="branded-label-bg"
                type="color"
                className="input h-10 p-1"
                value={labelBackground}
                onChange={(event) => setLabelBackground(event.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="branded-label-colour">
                Caption text
              </label>
              <input
                id="branded-label-colour"
                type="color"
                className="input h-10 p-1"
                value={labelColour}
                onChange={(event) => setLabelColour(event.target.value)}
              />
            </div>
          </div>

          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {error ? (
            <ErrorState title="Cannot render the code" message={error} onRetry={() => void render()} />
          ) : (
            <>
              <div className="flex justify-center border-2 border-ink bg-paper p-4">
                <canvas
                  ref={canvasRef}
                  className="h-auto max-w-full"
                  style={{ imageRendering: 'pixelated' }}
                  role="img"
                  aria-label="Branded QR code"
                />
              </div>
              <StatRow>
                <StatBox label="Image size" value={`${layout.width} × ${layout.height} px`} tone="yellow" />
                <StatBox
                  label="Error correction"
                  value={hasLogo ? 'H (forced)' : level}
                  tone="blue"
                  hint={hasLogo ? 'a logo needs it' : undefined}
                />
                <StatBox label="Frame" value={`${frameWidth} px`} tone="mint" />
                <StatBox label="Caption" value={label.trim() ? label.trim().length + ' chars' : 'none'} />
              </StatRow>
              <Button variant="primary" onClick={download}>
                Download PNG
              </Button>
              <p className="hint">
                The code is drawn here on a canvas — nothing is uploaded and no QR service is called.
                Scan it with a phone to check it before you print it.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
