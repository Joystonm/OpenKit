import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  DEFAULT_PBKDF2_ITERATIONS,
  PBKDF2_ALGORITHM,
  formatPhcString,
  parsePhcString,
  pbkdf2Sha256,
  randomBytes,
  toBase64,
  toHex,
  verifyPhcString,
} from './core'
import { LocalOnlyNotice, Notice, RangeField, TextAreaField, TextField } from './ui'

/** Hash lengths offered in the UI, in bytes. */
const KEY_LENGTH_OPTIONS = [
  { value: '16', label: '16 bytes (128 bits)' },
  { value: '32', label: '32 bytes (256 bits)' },
  { value: '64', label: '64 bytes (512 bits)' },
]

interface HashResult {
  phc: string
  saltHex: string
  saltBase64: string
  hashHex: string
  iterations: number
  keyBytes: number
}

/**
 * PBKDF2-SHA-256 password hasher.
 *
 * A fresh random salt is generated for every hash and the result is written in
 * the PHC string format so the salt and the work factor travel with the hash.
 */
export default function SaltedPasswordHasher({ tool }: ToolComponentProps) {
  void tool
  const [password, setPassword] = useState('')
  const [iterations, setIterations] = useState(DEFAULT_PBKDF2_ITERATIONS)
  const [keyBytes, setKeyBytes] = useState('32')
  const [result, setResult] = useState<HashResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Verification panel
  const [verifyPassword, setVerifyPassword] = useState('')
  const [verifyPhc, setVerifyPhc] = useState('')
  const [verifyOutcome, setVerifyOutcome] = useState<'match' | 'mismatch' | null>(null)
  const [verifyError, setVerifyError] = useState<string | null>(null)

  const hash = async () => {
    if (!password) {
      setError('Type a password first.')
      setResult(null)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const salt = randomBytes(16)
      const bytes = Number.parseInt(keyBytes, 10)
      const derived = await pbkdf2Sha256(password, salt, iterations, bytes)
      setResult({
        phc: formatPhcString(PBKDF2_ALGORITHM, iterations, salt, derived),
        saltHex: toHex(salt),
        saltBase64: toBase64(salt).replace(/=+$/, ''),
        hashHex: toHex(derived),
        iterations,
        keyBytes: bytes,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The password could not be hashed.')
      setResult(null)
    } finally {
      setBusy(false)
    }
  }

  const verify = async () => {
    setVerifyError(null)
    setVerifyOutcome(null)
    try {
      // Parse first so a malformed string produces a readable message.
      parsePhcString(verifyPhc)
      const ok = await verifyPhcString(verifyPassword, verifyPhc)
      setVerifyOutcome(ok ? 'match' : 'mismatch')
    } catch (e) {
      setVerifyError(e instanceof Error ? e.message : 'The PHC string could not be checked.')
    }
  }

  const reset = () => {
    setPassword('')
    setIterations(DEFAULT_PBKDF2_ITERATIONS)
    setKeyBytes('32')
    setResult(null)
    setError(null)
    setBusy(false)
    setVerifyPassword('')
    setVerifyPhc('')
    setVerifyOutcome(null)
    setVerifyError(null)
  }

  return (
    <ToolShell
      inputTitle="Password"
      outputTitle="Derived key"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Password"
            htmlFor="sec-hash-password"
            value={password}
            onChange={setPassword}
            rows={4}
            placeholder="The password to derive from"
            hint="The password is never written anywhere. Only the derived key leaves this field."
          />

          <RangeField
            label="Iterations"
            htmlFor="sec-hash-iterations"
            min={10000}
            max={2000000}
            step={10000}
            value={iterations}
            onChange={setIterations}
            hint="The work factor. Higher is slower to compute — which is the point."
          />

          <div className="min-w-0">
            <label className="label" htmlFor="sec-hash-keylength">
              Derived key length
            </label>
            <select
              id="sec-hash-keylength"
              className="select"
              value={keyBytes}
              onChange={(e) => setKeyBytes(e.target.value)}
            >
              {KEY_LENGTH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="hint mt-1">
              How many bytes of derived key material the PBKDF2 output contains.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void hash()} disabled={busy}>
              {busy ? 'Deriving…' : 'Hash password'}
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <LocalOnlyNotice>
            The derivation runs in this tab through{' '}
            <code className="font-mono">crypto.subtle.deriveBits</code>. The password is not stored
            and not transmitted.
          </LocalOnlyNotice>

          <Notice tone="coral">
            <strong className="font-display font-bold">Read this before you rely on it.</strong> PBKDF2
            is a browser-side key derivation, not a substitute for a server-side KDF with a high
            work factor. A hash produced here has not been checked against any password list, and
            this tool cannot tell you whether a password is weak. Store passwords with a memory-hard
            KDF such as Argon2id or scrypt on the server, with a work factor chosen for your
            hardware — this tool is for deriving keys and for seeing how the parameters behave.
          </Notice>
        </>
      }
      output={
        <>
          {error && <ErrorState title="Could not hash" message={error} />}

          {!result && !error && (
            <p className="text-sm text-ink-400">
              Press Hash password to derive a key from the password above.
            </p>
          )}

          {result && (
            <>
              <StatRow>
                <StatBox label="Algorithm" value="PBKDF2" hint="HMAC-SHA-256" tone="coral" />
                <StatBox label="Iterations" value={result.iterations} tone="blue" />
                <StatBox label="Salt" value="16 bytes" hint="random, per hash" tone="mint" />
                <StatBox label="Key" value={`${result.keyBytes * 8}`} hint="bits derived" />
              </StatRow>

              <div className="flex flex-col gap-2">
                <div className="border-2 border-ink bg-card px-3 py-2">
                  <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                    PHC string
                  </div>
                  <div className="mt-1 break-all font-mono text-[12px]">{result.phc}</div>
                </div>
                <div className="border-2 border-ink bg-card px-3 py-2">
                  <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                    Salt (hex)
                  </div>
                  <div className="mt-1 break-all font-mono text-[12px]">{result.saltHex}</div>
                  <div className="mt-1 break-all font-mono text-[11px] text-ink-600">
                    base64 {result.saltBase64}
                  </div>
                </div>
                <div className="border-2 border-ink bg-card px-3 py-2">
                  <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                    Derived key (hex)
                  </div>
                  <div className="mt-1 break-all font-mono text-[12px]">{result.hashHex}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={result.phc} label="Copy PHC string" size="sm" />
                <CopyButton value={result.hashHex} label="Copy key" size="sm" />
                <DownloadButton
                  value={result.phc}
                  filename="pbkdf2.txt"
                  label="Download .txt"
                  size="sm"
                />
              </div>

              <Notice tone="yellow">
                The PHC string carries the algorithm, the iteration count, the salt and the derived
                key, so a verifier can reproduce the derivation from it alone.
              </Notice>
            </>
          )}

          <div className="border-t-2 border-dashed border-ink-200 pt-4">
            <h3 className="font-display text-sm font-bold uppercase tracking-wide">Check a PHC string</h3>
            <p className="mt-1 text-[13px] text-ink-600">
              Paste a PHC string and the password it was derived from. Both are used in this tab
              only.
            </p>

            <div className="mt-3 flex flex-col gap-3">
              <TextField
                label="Password to check"
                htmlFor="sec-verify-password"
                value={verifyPassword}
                onChange={setVerifyPassword}
                type="password"
                placeholder="The candidate password"
              />
              <TextAreaField
                label="PHC string"
                htmlFor="sec-verify-phc"
                value={verifyPhc}
                onChange={setVerifyPhc}
                rows={3}
                placeholder="$pbkdf2-sha256$i=210000$<salt>$<hash>"
              />
              <div>
                <Button variant="secondary" onClick={() => void verify()}>
                  Check
                </Button>
              </div>

              {verifyError && <ErrorState title="Could not check" message={verifyError} />}

              {verifyOutcome && (
                <div aria-live="polite">
                  <Notice tone={verifyOutcome === 'match' ? 'mint' : 'coral'}>
                    {verifyOutcome === 'match'
                      ? 'The derived key matches the hash in that PHC string.'
                      : 'The derived key does not match the hash in that PHC string.'}
                  </Notice>
                </div>
              )}
            </div>
          </div>
        </>
      }
    />
  )
}
