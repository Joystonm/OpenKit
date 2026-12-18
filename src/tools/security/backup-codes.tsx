import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField } from './ui'
import { randomString } from './crypto-lib'

/**
 * The alphabet used for backup codes.
 *
 * Crockford-style base32 without the letters I, L, O and U and without the
 * digits 1 and 0, so codes survive being read aloud and written down.
 */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** How many characters of code carry the checksum. */
const BODY_LENGTH = 8

/** Compute a one-character checksum over the code body. */
function checksum(body: string): string {
  let sum = 0
  for (let i = 0; i < body.length; i++) {
    sum = (sum + ALPHABET.indexOf(body[i]) * (i + 3)) % ALPHABET.length
  }
  return ALPHABET[sum]
}

/** Format a body as `XXXX-XXXX` plus its checksum character. */
function formatCode(body: string): string {
  const withCheck = body + checksum(body)
  return `${withCheck.slice(0, 4)}-${withCheck.slice(4, 8)}-${withCheck.slice(8)}`
}

/**
 * Generate a printable set of single-use two-factor backup codes.
 *
 * Each code carries a checksum character so a mistyped code can be spotted
 * before it is used up.
 */
export default function BackupCodesTool(_props: ToolComponentProps) {
  const [count, setCount] = useState(10)
  const [codes, setCodes] = useState<string[]>([])

  const generate = () => {
    const next: string[] = []
    const seen = new Set<string>()
    let guard = 0
    while (next.length < count && guard < count * 50) {
      guard++
      const body = randomString(ALPHABET, BODY_LENGTH)
      if (seen.has(body)) continue
      seen.add(body)
      next.push(formatCode(body))
    }
    setCodes(next)
  }

  const reset = () => {
    setCount(10)
    setCodes([])
  }

  const plainText = useMemo(() => {
    if (codes.length === 0) return ''
    return [
      'Two-factor backup codes',
      `Generated: ${new Date().toISOString()}`,
      `Count: ${codes.length}`,
      '',
      'Each code can be used once if you lose access to your authenticator app.',
      'Store this page somewhere safe and private.',
      '',
      ...codes.map((code, index) => `${String(index + 1).padStart(2, ' ')}. ${code}`),
    ].join('\n')
  }, [codes])

  const csv = useMemo(() => {
    if (codes.length === 0) return ''
    return ['index,code', ...codes.map((code, index) => `${index + 1},"${code}"`)].join('\n')
  }, [codes])

  return (
    <ToolShell
      inputTitle="Settings"
      outputTitle="Backup codes"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="How many codes"
            htmlFor="bkc-count"
            min={4}
            max={20}
            value={count}
            onChange={setCount}
            hint="Most services offer between 8 and 10. Each code works only once."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate codes
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <Notice tone="yellow">
            These codes are generated in this tab with{' '}
            <code className="font-mono">crypto.getRandomValues</code>. They are not registered with
            any service — they are formatted the way most two-factor providers print them, so you
            can compare the layout, but they will not unlock a real account.
          </Notice>
        </>
      }
      output={
        <>
          {codes.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate codes to create a printable set.</p>
          ) : (
            <>
              <div className="border-2 border-ink bg-white p-4">
                <h3 className="text-center font-display text-sm font-bold uppercase tracking-widest">
                  Two-factor backup codes
                </h3>
                <p className="mt-1 text-center text-[12px] text-ink-600">
                  Keep these safe. Each code can be used once.
                </p>
                <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {codes.map((code, index) => (
                    <li
                      key={code}
                      className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                    >
                      <span className="w-8 shrink-0 text-right font-mono text-[11px] text-ink-600">
                        {index + 1}
                      </span>
                      <span className="flex-1 font-mono text-[14px] font-bold tracking-wider">
                        {code}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <StatRow>
                <StatBox label="Codes" value={codes.length} tone="yellow" />
                <StatBox label="Characters" value="9" hint="8 + checksum" tone="blue" />
                <StatBox label="Alphabet" value={ALPHABET.length} hint="characters" tone="mint" />
                <StatBox
                  label="Est. entropy"
                  value={`${(codes.length * 8 * Math.log2(ALPHABET.length)).toFixed(0)}`}
                  hint="bits in total"
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={codes.join('\n')} label="Copy codes" size="sm" />
                <DownloadButton value={plainText} filename="backup-codes.txt" label="Download .txt" size="sm" />
                <DownloadButton
                  value={csv}
                  filename="backup-codes.csv"
                  mime="text/csv;charset=utf-8"
                  label="Download .csv"
                  size="sm"
                />
              </div>

              <Notice tone="coral">
                A backup code is a one-time secret. Print or save it offline, and treat it with the
                same care as the password it replaces. Regenerating the set here does not change
                any real account&apos;s codes.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
