import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob } from '@/utils/download'
import {
  LEFT_QUIET_ZONE,
  RIGHT_QUIET_ZONE,
  ean13CheckDigit,
  encodeEan13,
  encodingTablesAreConsistent,
} from './ean13'
import type { ToolComponentProps } from '@/types/tool'

const MODULE_WIDTHS = [2, 3, 4, 6]

/**
 * Barcode Generator — renders a scannable EAN-13 symbol on a canvas.
 *
 * The encoder builds the module pattern itself (guard patterns, L/G/R digit
 * alphabets and the parity table) and the check digit is computed with the
 * standard weighted sum, so the result is a valid EAN-13 barcode.
 */
export default function BarcodeGeneratorTool(_props: ToolComponentProps) {
  const [input, setInput] = useState<string>('4006381333931')
  const [moduleWidth, setModuleWidth] = useState<number>(3)
  const [barHeight, setBarHeight] = useState<string>('80')
  const [showText, setShowText] = useState(true)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const digits = useMemo(() => input.replace(/\D/g, ''), [input])

  const code = useMemo(() => {
    if (digits.length === 0) {
      return { error: 'Enter the digits to encode.', value: null as string | null, check: null as number | null }
    }
    if (digits.length < 12) {
      return {
        error: `An EAN-13 code needs 12 digits plus the check digit — ${digits.length} given.`,
        value: null,
        check: null,
      }
    }
    if (digits.length > 13) {
      return { error: 'An EAN-13 code has 13 digits at most.', value: null, check: null }
    }
    if (digits.length === 12) {
      const check = ean13CheckDigit(digits)
      return { error: null, value: `${digits}${check}`, check }
    }
    const expected = ean13CheckDigit(digits.slice(0, 12))
    const actual = Number(digits[12])
    if (expected !== actual) {
      return {
        error: `The check digit is wrong: this code needs ${expected}, not ${actual}.`,
        value: null,
        check: expected,
      }
    }
    return { error: null, value: digits, check: expected }
  }, [digits])

  const modules = useMemo(() => (code.value ? encodeEan13(code.value) : null), [code.value])

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !modules || !code.value) return

    const mw = moduleWidth
    const barH = Math.max(30, Math.min(200, Number(barHeight) || 80))
    const fontSize = Math.round(mw * 6)
    const textH = showText ? fontSize + 8 : 0
    const totalModules =
      LEFT_QUIET_ZONE + modules.length + RIGHT_QUIET_ZONE

    canvas.width = totalModules * mw
    canvas.height = barH + textH

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#000000'

    for (let i = 0; i < modules.length; i += 1) {
      if (modules[i] !== '1') continue
      const x = (LEFT_QUIET_ZONE + i) * mw
      ctx.fillRect(x, 0, mw, barH)
    }

    if (showText) {
      ctx.fillStyle = '#000000'
      ctx.font = `bold ${fontSize}px "JetBrains Mono", monospace`
      ctx.textBaseline = 'top'

      // Module offsets: 11 quiet, 3 start guard, 42 left digits, 5 centre
      // guard, 42 right digits, 3 end guard, 7 quiet.
      const firstDigitX = LEFT_QUIET_ZONE * mw
      ctx.textAlign = 'right'
      ctx.fillText(code.value[0], firstDigitX - 2, barH + 4)

      const leftStart = (LEFT_QUIET_ZONE + 3) * mw
      const leftEnd = (LEFT_QUIET_ZONE + 3 + 42) * mw
      ctx.textAlign = 'center'
      ctx.fillText(
        code.value.slice(1, 7),
        (leftStart + leftEnd) / 2,
        barH + 4,
      )

      const rightStart = (LEFT_QUIET_ZONE + 3 + 42 + 5) * mw
      const rightEnd = rightStart + 42 * mw
      ctx.fillText(code.value.slice(7, 12), (rightStart + rightEnd) / 2, barH + 4)

      const lastDigitX = (LEFT_QUIET_ZONE + 3 + 42 + 5 + 42 + 3) * mw
      ctx.textAlign = 'left'
      ctx.fillText(code.value[12], lastDigitX + 2, barH + 4)
    }
  }, [barHeight, code.value, moduleWidth, modules, showText])

  useEffect(() => {
    if (!code.error) draw()
  }, [code.error, draw])

  const download = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `ean13-${code.value ?? 'barcode'}.png`)
    }, 'image/png')
  }

  const tablesOk = encodingTablesAreConsistent()

  return (
    <ToolShell
      inputTitle="Digits"
      outputTitle="Barcode"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="bg-code">
              EAN-13 digits
            </label>
            <input
              id="bg-code"
              className="input font-mono"
              inputMode="numeric"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="4006381333931"
            />
            <p className="hint mt-1">
              Type 12 digits and the check digit is computed for you, or type all
              13 to have the check digit verified.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="bg-module">
              Bar width (px)
            </label>
            <select
              id="bg-module"
              className="select"
              value={moduleWidth}
              onChange={(e) => setModuleWidth(Number(e.target.value))}
            >
              {MODULE_WIDTHS.map((w) => (
                <option key={w} value={w}>
                  {w} px
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="bg-height">
              Bar height (px)
            </label>
            <input
              id="bg-height"
              className="input font-mono"
              inputMode="numeric"
              value={barHeight}
              onChange={(e) => setBarHeight(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm" htmlFor="bg-text">
            <input
              id="bg-text"
              type="checkbox"
              className="h-4 w-4 accent-[rgb(var(--c-ink))]"
              checked={showText}
              onChange={(e) => setShowText(e.target.checked)}
            />
            Print the human-readable number
          </label>

          <Button
            variant="ghost"
            onClick={() => {
              setInput('4006381333931')
              setModuleWidth(3)
              setBarHeight('80')
              setShowText(true)
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {code.error ? (
            <ErrorState
              title="Cannot build the barcode"
              message={
                code.check !== null && digits.length === 13
                  ? `${code.error} The full code is ${digits.slice(0, 12)}${code.check}.`
                  : code.error
              }
              onRetry={() => setInput('4006381333931')}
            />
          ) : (
            <>
              <div className="flex justify-center overflow-auto border-2 border-ink bg-card p-4">
                <canvas
                  ref={canvasRef}
                  className="h-auto max-w-full"
                  style={{ imageRendering: 'pixelated' }}
                  role="img"
                  aria-label={`EAN-13 barcode for ${code.value}`}
                />
              </div>

              <StatRow>
                <StatBox label="Symbol" tone="yellow" value="EAN-13" />
                <StatBox label="Code" tone="mint" value={code.value ?? ''} />
                <StatBox label="Check digit" value={code.check ?? ''} />
                <StatBox
                  label="Modules"
                  value={modules?.length ?? 0}
                  hint="Bars and spaces"
                />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={code.value ?? ''} label="Copy number" size="sm" />
                <Button variant="primary" onClick={download}>
                  Download PNG
                </Button>
              </div>

              <p className="font-mono text-sm">{code.value}</p>
              <p className="hint">
                Encoded locally with the EAN-13 parity and check-digit rules
                {tablesOk ? '' : ' — the encoding tables failed their self-check'}.
                Print at a reasonable size: the narrow bars should be at least
                0.25 mm wide.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
