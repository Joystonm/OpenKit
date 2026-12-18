import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Field, RangeField, TextField } from './ui'
import {
  clamp,
  contrastRatio,
  hsvToRgb,
  parseColor,
  readableForeground,
  rgbToHsl,
  rgbToHsv,
  round,
  toHex,
  toHslString,
  toHsvString,
  toRgbaString,
  toRgbString,
} from './color-utils'
import type { HSV, RGB } from './color-utils'

/** Minimal shape of the browser EyeDropper API (Chromium only). */
interface EyeDropperLike {
  open: (options?: { signal?: AbortSignal }) => Promise<{ sRGBHex: string }>
}

interface EyeDropperConstructor {
  new (): EyeDropperLike
}

function getEyeDropperConstructor(): EyeDropperConstructor | null {
  if (typeof window === 'undefined') return null
  const ctor = (window as unknown as { EyeDropper?: EyeDropperConstructor }).EyeDropper
  return ctor ?? null
}

const DEFAULT_HSV: HSV = { h: 210, s: 0.72, v: 0.85 }

/**
 * A full colour picker: saturation/value canvas, hue + alpha sliders,
 * typed hex / rgb / hsl / hsv inputs and — where the browser supports it —
 * an eyedropper that samples any pixel on screen.
 */
export default function ColorPickerTool(_props: ToolComponentProps) {
  const [hsv, setHsv] = useState<HSV>(DEFAULT_HSV)
  const [alpha, setAlpha] = useState(1)
  const [hexInput, setHexInput] = useState(toHex(hsvToRgb(DEFAULT_HSV)))
  const [rgbInput, setRgbInput] = useState(toRgbString(hsvToRgb(DEFAULT_HSV)))
  const [hslInput, setHslInput] = useState(toHslString(rgbToHsl(hsvToRgb(DEFAULT_HSV))))
  const [hsvInput, setHsvInput] = useState(toHsvString(DEFAULT_HSV))
  const [activeField, setActiveField] = useState<'hex' | 'rgb' | 'hsl' | 'hsv' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [eyedropperError, setEyedropperError] = useState<string | null>(null)
  const [dragging, setDragging] = useState<'sv' | null>(null)
  const svRef = useRef<HTMLDivElement | null>(null)

  const rgb = useMemo(() => hsvToRgb(hsv), [hsv])

  const hsl = useMemo(() => rgbToHsl(rgb), [rgb])

  const foreground = useMemo(() => readableForeground(rgb), [rgb])
  const ratio = useMemo(() => contrastRatio(rgb, foreground), [rgb, foreground])

  // Keep the typed fields in sync unless the user is mid-edit in that field.
  useEffect(() => {
    if (activeField !== 'hex') setHexInput(toHex(rgb))
    if (activeField !== 'rgb') setRgbInput(toRgbString(rgb))
    if (activeField !== 'hsl') setHslInput(toHslString(hsl))
    if (activeField !== 'hsv') setHsvInput(toHsvString(hsv))
  }, [rgb, hsl, hsv, activeField])

  const applyRgb = useCallback((next: RGB, nextAlpha: number) => {
    setHsv(rgbToHsv(next))
    setAlpha(clamp(nextAlpha))
  }, [])

  const handleSvPointer = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const el = svRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      const x = clamp((event.clientX - rect.left) / rect.width, 0, 1)
      const y = clamp((event.clientY - rect.top) / rect.height, 0, 1)
      setHsv((prev) => ({ ...prev, s: round(x, 4), v: round(1 - y, 4) }))
    },
    [],
  )

  const onSvPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging('sv')
    handleSvPointer(event)
  }

  const onSvPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragging !== 'sv') return
    handleSvPointer(event)
  }

  const endSvDrag = () => setDragging(null)

  const commitHex = (value: string) => {
    const parsed = parseColor(value)
    setActiveField(null)
    if (!parsed) {
      setError('That is not a valid HEX colour. Try #1A2B3C or #1A2B3CFF.')
      return
    }
    setError(null)
    applyRgb(parsed, parsed.a)
  }

  const commitRgb = (value: string) => {
    const parsed = parseColor(value)
    setActiveField(null)
    if (!parsed) {
      setError('That is not a valid RGB colour. Try rgb(26, 43, 60) or rgba(26, 43, 60, 0.5).')
      return
    }
    setError(null)
    applyRgb(parsed, parsed.a)
  }

  const commitHsl = (value: string) => {
    const parsed = parseColor(value)
    setActiveField(null)
    if (!parsed) {
      setError('That is not a valid HSL colour. Try hsl(210, 56%, 40%).')
      return
    }
    setError(null)
    applyRgb(parsed, parsed.a)
  }

  const commitHsv = (value: string) => {
    const parsed = parseColor(value)
    setActiveField(null)
    if (!parsed) {
      setError('That is not a valid HSV colour. Try hsv(210, 72%, 85%).')
      return
    }
    setError(null)
    applyRgb(parsed, parsed.a)
  }

  const pickWithEyedropper = async () => {
    const Ctor = getEyeDropperConstructor()
    if (!Ctor) {
      setEyedropperError('This browser does not support the EyeDropper API. Type a colour instead.')
      return
    }
    setEyedropperError(null)
    try {
      const result = await new Ctor().open()
      const parsed = parseColor(result.sRGBHex)
      if (!parsed) {
        setEyedropperError('The picked colour could not be read.')
        return
      }
      applyRgb(parsed, parsed.a)
    } catch (e) {
      // The user cancelling the picker is normal — do not treat it as an error.
      if (e instanceof Error && e.name === 'AbortError') return
      setEyedropperError('The eyedropper could not be started in this browser.')
    }
  }

  const reset = () => {
    setHsv(DEFAULT_HSV)
    setAlpha(1)
    setError(null)
    setEyedropperError(null)
    setActiveField(null)
  }

  const cssLines = [
    `/* ${toHex(rgb)} */`,
    `--brand: ${toHex(rgb)};`,
    `--brand-rgb: ${toRgbString(rgb)};`,
    `--brand-hsl: ${toHslString(hsl)};`,
    `--brand-alpha: ${toRgbaString(rgb, alpha)};`,
  ].join('\n')

  const svgCursor = useMemo(() => {
    const x = hsv.s * 100
    const y = (1 - hsv.v) * 100
    return { left: `${x}%`, top: `${y}%` }
  }, [hsv])

  return (
    <ToolShell
      inputTitle="Picker"
      outputTitle="Colour"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="flex flex-col gap-3">
            <div
              ref={svRef}
              onPointerDown={onSvPointerDown}
              onPointerMove={onSvPointerMove}
              onPointerUp={endSvDrag}
              onPointerCancel={endSvDrag}
              className="relative aspect-[4/3] w-full cursor-crosshair touch-none border-2 border-ink"
              style={{
                backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
                backgroundImage:
                  'linear-gradient(to top, #000000, rgba(0,0,0,0)), linear-gradient(to right, #ffffff, rgba(255,255,255,0))',
              }}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_#171717]"
                style={svgCursor}
              />
            </div>

            <RangeField
              label="Hue"
              htmlFor="cp-hue"
              min={0}
              max={360}
              value={Math.round(hsv.h)}
              onChange={(v) => setHsv((prev) => ({ ...prev, h: v }))}
              suffix="°"
            />
            <RangeField
              label="Saturation"
              htmlFor="cp-sat"
              min={0}
              max={100}
              value={Math.round(hsv.s * 100)}
              onChange={(v) => setHsv((prev) => ({ ...prev, s: v / 100 }))}
              suffix="%"
            />
            <RangeField
              label="Value / Lightness"
              htmlFor="cp-val"
              min={0}
              max={100}
              value={Math.round(hsv.v * 100)}
              onChange={(v) => setHsv((prev) => ({ ...prev, v: v / 100 }))}
              suffix="%"
            />
            <RangeField
              label="Alpha"
              htmlFor="cp-alpha"
              min={0}
              max={100}
              value={Math.round(alpha * 100)}
              onChange={setAlpha}
              suffix="%"
              hint="Alpha applies to the preview and to the CSS output."
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void pickWithEyedropper()}>
              Eyedropper
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>
          {eyedropperError && (
            <p role="alert" className="border-2 border-ink bg-accent-coral/40 px-3 py-2 text-xs font-medium">
              {eyedropperError}
            </p>
          )}
        </>
      }
      output={
        <>
          <div
            className="flex min-h-[110px] items-center justify-center border-2 border-ink p-4"
            style={{ backgroundColor: toRgbaString(rgb, alpha) }}
          >
            <span
              className="font-display text-xl font-bold"
              style={{ color: toHex(foreground) }}
            >
              Sample text
            </span>
          </div>

          <StatRow>
            <StatBox label="HEX" value={toHex(rgb)} tone="yellow" />
            <StatBox label="RGB" value={toRgbString(rgb)} tone="blue" />
            <StatBox label="HSL" value={toHslString(hsl)} tone="mint" />
            <StatBox
              label="Contrast"
              value={`${ratio}:1`}
              hint={`vs ${foreground.r === 0 ? 'black' : 'white'} text`}
            />
          </StatRow>

          <div className="flex flex-col gap-3">
            <TextField
              label="HEX"
              htmlFor="cp-hex"
              value={hexInput}
              mono
              placeholder="#1A2B3C"
              onChange={(v) => {
                setActiveField('hex')
                setHexInput(v)
              }}
              onBlur={commitHex}
            />
            <TextField
              label="RGB"
              htmlFor="cp-rgb"
              value={rgbInput}
              mono
              placeholder="rgb(26, 43, 60)"
              onChange={(v) => {
                setActiveField('rgb')
                setRgbInput(v)
              }}
              onBlur={commitRgb}
            />
            <TextField
              label="HSL"
              htmlFor="cp-hsl"
              value={hslInput}
              mono
              placeholder="hsl(210, 56%, 17%)"
              onChange={(v) => {
                setActiveField('hsl')
                setHslInput(v)
              }}
              onBlur={commitHsl}
            />
            <TextField
              label="HSV"
              htmlFor="cp-hsv"
              value={hsvInput}
              mono
              placeholder="hsv(210, 72%, 24%)"
              onChange={(v) => {
                setActiveField('hsv')
                setHsvInput(v)
              }}
              onBlur={commitHsv}
            />
          </div>

          {error && (
            <p role="alert" className="border-2 border-ink bg-accent-coral/40 px-3 py-2 text-xs font-medium">
              {error}
            </p>
          )}

          <Field label="CSS" htmlFor="cp-css">
            <pre id="cp-css" className="output-area max-h-56 overflow-auto">
              {cssLines}
            </pre>
          </Field>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={toHex(rgb)} label="Copy HEX" size="sm" />
            <CopyButton value={toRgbaString(rgb, alpha)} label="Copy RGBA" size="sm" />
            <CopyButton value={cssLines} label="Copy CSS" size="sm" />
          </div>

          <p className="hint">
            Text colour flips between black and white automatically so the preview stays legible.
            Your colour never leaves this page.
          </p>
        </>
      }
    />
  )
}
