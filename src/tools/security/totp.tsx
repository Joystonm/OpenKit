import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, SelectField, TextField } from './ui'
import { totpFromBase32, type TotpHash } from './totp-core'

const HASH_OPTIONS: { value: TotpHash; label: string }[] = [
  { value: 'SHA-1', label: 'SHA-1 (the usual default)' },
  { value: 'SHA-256', label: 'SHA-256' },
  { value: 'SHA-512', label: 'SHA-512' },
]

/**
 * Generate TOTP codes from a shared secret, with a countdown to the next
 * time window.
 */
export default function TotpGeneratorTool(_props: ToolComponentProps) {
  const [secret, setSecret] = useState('')
  const [hash, setHash] = useState<TotpHash>('SHA-1')
  const [digits, setDigits] = useState(6)
  const [period, setPeriod] = useState(30)
  const [code, setCode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  // Recompute the code whenever the secret or the parameters change, and once
  // a second so a new time window is picked up promptly.
  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (!secret.trim()) {
        setCode(null)
        setError(null)
        return
      }
      try {
        const value = await totpFromBase32(secret, hash, digits, period, Date.now())
        if (!cancelled) {
          setCode(value)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setCode(null)
          setError(err instanceof Error ? err.message : 'The code could not be calculated.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [secret, hash, digits, period, now])

  // Tick once a second so the countdown stays accurate.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const secondsRemaining = useMemo(() => {
    if (period <= 0) return 0
    return period - (Math.floor(now / 1000) % period)
  }, [now, period])

  const reset = () => {
    setSecret('')
    setHash('SHA-1')
    setDigits(6)
    setPeriod(30)
    setCode(null)
    setError(null)
  }

  const progress = period > 0 ? Math.round((secondsRemaining / period) * 100) : 0

  return (
    <ToolShell
      inputTitle="Shared secret"
      outputTitle="One-time code"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Base32 secret"
            htmlFor="totp-secret"
            value={secret}
            onChange={setSecret}
            placeholder="JBSWY3DPEHPK3PXP"
            hint="As shown by the authenticator app when you add an account. Spaces and dashes are ignored."
          />

          <SelectField
            label="HMAC algorithm"
            htmlFor="totp-hash"
            value={hash}
            onChange={setHash}
            options={HASH_OPTIONS}
          />

          <SelectField
            label="Code length"
            htmlFor="totp-digits"
            value={String(digits)}
            onChange={(value) => setDigits(Number(value))}
            options={[
              { value: '6', label: '6 digits' },
              { value: '7', label: '7 digits' },
              { value: '8', label: '8 digits' },
            ]}
          />

          <SelectField
            label="Time step"
            htmlFor="totp-period"
            value={String(period)}
            onChange={(value) => setPeriod(Number(value))}
            options={[
              { value: '15', label: '15 seconds' },
              { value: '30', label: '30 seconds (standard)' },
              { value: '60', label: '60 seconds' },
            ]}
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Could not read that secret" message={error} />}

          <Notice tone="blue">
            TOTP is computed locally with the Web Crypto API (RFC 6238). The secret never leaves
            this tab and is never sent to a server.
          </Notice>
        </>
      }
      output={
        <>
          {!code ? (
            <p className="text-sm text-ink-400">
              Enter the base32 secret from your authenticator app to see the current code.
            </p>
          ) : (
            <>
              <div className="border-2 border-ink bg-card p-4 text-center">
                <div
                  className="font-mono text-4xl font-bold tracking-[0.2em] sm:text-5xl"
                  aria-label={`${code.split('').join(' ')}`}
                >
                  {code}
                </div>
                <p className="mt-2 font-mono text-xs text-ink-600">
                  Expires in {secondsRemaining}s
                </p>
                <div className="mt-2 h-3 w-full border-2 border-ink bg-card">
                  <div className="h-full bg-accent-mint" style={{ width: `${progress}%` }} aria-hidden />
                </div>
              </div>

              <StatRow>
                <StatBox label="Algorithm" value={`HMAC-${hash}`} tone="yellow" />
                <StatBox label="Digits" value={digits} tone="blue" />
                <StatBox label="Period" value={`${period}s`} tone="mint" />
                <StatBox label="Remaining" value={`${secondsRemaining}s`} />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={code} label="Copy code" size="sm" />
              </div>

              <Notice tone="yellow">
                The code is derived from the shared secret and the current time, exactly as an
                authenticator app computes it. It is a live credential — treat it like a password
                while it is on screen.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
