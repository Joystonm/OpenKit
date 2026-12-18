import { useCallback, useEffect, useRef, useState } from 'react'
import { toCanvas } from 'qrcode'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { base32Encode, buildOtpAuthUri, randomBytes } from './core'
import { LocalOnlyNotice, Notice, SelectField, TextField } from './ui'

const DIGIT_OPTIONS = [
  { value: '6', label: '6 digits' },
  { value: '8', label: '8 digits' },
]

const PERIOD_OPTIONS = [
  { value: '30', label: '30 seconds' },
  { value: '60', label: '60 seconds' },
]

const ALGORITHM_OPTIONS: { value: TotpAlgorithm; label: string }[] = [
  { value: 'SHA1', label: 'SHA1 (what most apps use)' },
  { value: 'SHA256', label: 'SHA256' },
  { value: 'SHA512', label: 'SHA512' },
]

const SECRET_BYTE_OPTIONS = [
  { value: '10', label: '10 bytes (80 bits)' },
  { value: '16', label: '16 bytes (128 bits)' },
  { value: '20', label: '20 bytes (160 bits)' },
  { value: '32', label: '32 bytes (256 bits)' },
]

/** The HMAC variants a TOTP enrolment URI can name. */
type TotpAlgorithm = 'SHA1' | 'SHA256' | 'SHA512'

interface TotpResult {
  secret: string
  uri: string
  secretBytes: number
}

/**
 * Generate a TOTP shared secret and the `otpauth://` URI that enrols it.
 *
 * The QR code is rendered locally from that URI.
 */
export default function TotpSecretGeneratorTool({ tool }: ToolComponentProps) {
  void tool
  const [issuer, setIssuer] = useState('OpenKit')
  const [account, setAccount] = useState('')
  const [digits, setDigits] = useState('6')
  const [period, setPeriod] = useState('30')
  const [algorithm, setAlgorithm] = useState<TotpAlgorithm>('SHA1')
  const [secretBytes, setSecretBytes] = useState('20')
  const [result, setResult] = useState<TotpResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const generate = () => {
    try {
      const bytes = Number.parseInt(secretBytes, 10)
      const raw = randomBytes(bytes)
      const secret = base32Encode(raw)
      const uri = buildOtpAuthUri({
        secret,
        issuer,
        account: account || 'user@example.com',
        digits: Number.parseInt(digits, 10),
        period: Number.parseInt(period, 10),
        algorithm,
      })
      setResult({ secret, uri, secretBytes: bytes })
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The secret could not be generated.')
      setResult(null)
    }
  }

  const reset = () => {
    setIssuer('OpenKit')
    setAccount('')
    setDigits('6')
    setPeriod('30')
    setAlgorithm('SHA1')
    setSecretBytes('20')
    setResult(null)
    setError(null)
  }

  // Render the QR code from the URI whenever it changes.
  const renderQr = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas || !result) return
    try {
      await toCanvas(canvas, result.uri, {
        width: 220,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#171717', light: '#FFFFFF' },
      })
    } catch {
      /* The canvas simply stays blank; the URI below is still usable. */
    }
  }, [result])

  useEffect(() => {
    void renderQr()
  }, [renderQr])

  const downloadQr = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'totp-qr.png')
    }, 'image/png')
  }

  return (
    <ToolShell
      inputTitle="Account details"
      outputTitle="Shared secret"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Issuer"
            htmlFor="sec-totp-issuer"
            value={issuer}
            onChange={setIssuer}
            placeholder="The service name"
            hint="Shown at the top of the entry in the authenticator app."
          />

          <TextField
            label="Account"
            htmlFor="sec-totp-account"
            value={account}
            onChange={setAccount}
            placeholder="user@example.com"
            hint="Which account the codes belong to."
          />

          <SelectField
            label="Digits"
            htmlFor="sec-totp-digits"
            value={digits}
            onChange={setDigits}
            options={DIGIT_OPTIONS}
            hint="How many digits the code has."
          />

          <SelectField
            label="Period"
            htmlFor="sec-totp-period"
            value={period}
            onChange={setPeriod}
            options={PERIOD_OPTIONS}
            hint="How long each code stays valid."
          />

          <SelectField
            label="Algorithm"
            htmlFor="sec-totp-algorithm"
            value={algorithm}
            onChange={setAlgorithm}
            options={ALGORITHM_OPTIONS}
            hint="The HMAC the authenticator should use."
          />

          <SelectField
            label="Secret length"
            htmlFor="sec-totp-secret-length"
            value={secretBytes}
            onChange={setSecretBytes}
            options={SECRET_BYTE_OPTIONS}
            hint="Bytes of randomness in the shared secret."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate secret
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <LocalOnlyNotice>
            The secret comes from <code className="font-mono">crypto.getRandomValues</code> and the
            QR code is drawn on a local canvas. No enrolment request is made to any service.
          </LocalOnlyNotice>

          <Notice tone="yellow">
            The shared secret is the thing itself. Anyone who has it can generate valid codes for
            the account, so treat it like a password — do not paste it into a chat, a screenshot or
            a shared document.
          </Notice>
        </>
      }
      output={
        <>
          {error && <ErrorState title="Could not generate" message={error} />}

          {!result && !error && (
            <EmptyState
              title="No secret yet"
              description="Fill in the account details and press Generate secret."
            />
          )}

          {result && (
            <>
              <StatRow>
                <StatBox label="Secret" value={`${result.secretBytes * 8}`} hint="bits" tone="yellow" />
                <StatBox label="Base32 chars" value={result.secret.length} tone="blue" />
                <StatBox label="Digits" value={digits} tone="mint" />
                <StatBox label="Period" value={`${period}s`} />
              </StatRow>

              <div className="flex flex-col gap-2">
                <div className="border-2 border-ink bg-card px-3 py-2">
                  <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                    Base32 secret
                  </div>
                  <div className="mt-1 break-all font-mono text-[13px]">{result.secret}</div>
                </div>
                <div className="border-2 border-ink bg-card px-3 py-2">
                  <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                    otpauth:// URI
                  </div>
                  <div className="mt-1 break-all font-mono text-[12px]">{result.uri}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-start gap-4">
                <div className="shrink-0 border-2 border-ink bg-white p-2">
                  <canvas
                    ref={canvasRef}
                    width={220}
                    height={220}
                    aria-label="QR code containing the TOTP enrolment URI"
                    role="img"
                    className="h-[220px] w-[220px]"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Button variant="secondary" onClick={downloadQr}>
                    Download QR (PNG)
                  </Button>
                  <CopyButton value={result.secret} label="Copy secret" size="sm" />
                  <CopyButton value={result.uri} label="Copy URI" size="sm" />
                  <DownloadButton
                    value={result.uri}
                    filename="otpauth.txt"
                    label="Download URI"
                    size="sm"
                  />
                </div>
              </div>

              <Notice tone="blue">
                Scan the QR code with an authenticator app, or type the base32 secret in by hand.
                Both carry the same {result.secretBytes * 8} bits of randomness. The codes themselves
                are derived on the phone — this tool never computes them and never sees the codes.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
