import { useCallback, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { parseNumber } from './format'
import type { ToolComponentProps } from '@/types/tool'

const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz'
const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const DIGITS = '0123456789'
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?/'

/** Characters that are easy to confuse with each other. */
const AMBIGUOUS = '0O1lI|`\'"{}[]()/\\~,;:.'

interface Pool {
  lower: boolean
  upper: boolean
  digits: boolean
  symbols: boolean
  excludeAmbiguous: boolean
}

function poolFor(options: Pool): string {
  const parts: string[] = []
  if (options.lower) parts.push(LOWERCASE)
  if (options.upper) parts.push(UPPERCASE)
  if (options.digits) parts.push(DIGITS)
  if (options.symbols) parts.push(SYMBOLS)
  let pool = parts.join('')
  if (options.excludeAmbiguous) {
    pool = pool
      .split('')
      .filter((c) => !AMBIGUOUS.includes(c))
      .join('')
  }
  return pool
}

/** A uniform random index into `length` using the cryptographic RNG. */
function secureIndex(length: number): number {
  const limit = Math.floor(0x100000000 / length) * length
  const buffer = new Uint32Array(1)
  let value = 0
  do {
    crypto.getRandomValues(buffer)
    value = buffer[0]
  } while (value >= limit)
  return value % length
}

function randomChar(pool: string): string {
  return pool[secureIndex(pool.length)]
}

function shuffle(chars: string[]): string[] {
  const result = chars.slice()
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = secureIndex(i + 1)
    const tmp = result[i]
    result[i] = result[j]
    result[j] = tmp
  }
  return result
}

/**
 * Password Generator — builds a password locally with the browser's
 * cryptographic random source.
 *
 * The strength readout describes measurable properties of the generated
 * string (length, alphabet size, estimated entropy). It does not claim that
 * the password has been checked against anything.
 */
export default function PasswordGeneratorTool(_props: ToolComponentProps) {
  const [length, setLength] = useState<string>('20')
  const [options, setOptions] = useState<Pool>({
    lower: true,
    upper: true,
    digits: true,
    symbols: true,
    excludeAmbiguous: true,
  })
  const [minDigits, setMinDigits] = useState<string>('0')
  const [minSymbols, setMinSymbols] = useState<string>('0')
  const [minUpper, setMinUpper] = useState<string>('0')
  const [minLower, setMinLower] = useState<string>('0')
  const [password, setPassword] = useState<string>('')
  const [error, setError] = useState<string | null>(null)

  const pools = useMemo(
    () => ({
      lower: poolFor({ ...options, upper: false, digits: false, symbols: false }),
      upper: poolFor({ ...options, lower: false, digits: false, symbols: false }),
      digits: poolFor({ ...options, lower: false, upper: false, symbols: false }),
      symbols: poolFor({ ...options, lower: false, upper: false, digits: false }),
    }),
    [options],
  )

  const generate = useCallback(() => {
    const total = parseNumber(length)
    if (total === null) return setError('Enter a valid password length.')
    const size = Math.floor(total)
    if (size < 4) return setError('Use at least 4 characters.')
    if (size > 64) return setError('Use at most 64 characters.')

    const combined = poolFor(options)
    if (combined.length === 0) {
      return setError('Select at least one character type.')
    }

    const requirements = [
      { count: parseNumber(minDigits) ?? 0, pool: pools.digits },
      { count: parseNumber(minSymbols) ?? 0, pool: pools.symbols },
      { count: parseNumber(minUpper) ?? 0, pool: pools.upper },
      { count: parseNumber(minLower) ?? 0, pool: pools.lower },
    ].filter((r) => r.count > 0 && r.pool.length > 0)

    const required = requirements.reduce((sum, r) => sum + Math.floor(r.count), 0)
    if (required > size) {
      return setError(
        `The minimum requirements need ${required} characters but the length is ${size}.`,
      )
    }

    const chars: string[] = []
    for (const requirement of requirements) {
      for (let i = 0; i < Math.floor(requirement.count); i += 1) {
        chars.push(randomChar(requirement.pool))
      }
    }
    while (chars.length < size) {
      chars.push(randomChar(combined))
    }

    setPassword(shuffle(chars).join(''))
    setError(null)
  }, [length, minDigits, minLower, minSymbols, minUpper, options, pools])

  const stats = useMemo(() => {
    if (!password) return null
    const combined = poolFor(options)
    const entropy = password.length * Math.log2(combined.length || 1)
    return {
      length: password.length,
      alphabet: combined.length,
      entropy,
      hasLower: /[a-z]/.test(password),
      hasUpper: /[A-Z]/.test(password),
      hasDigit: /[0-9]/.test(password),
      hasSymbol: /[^A-Za-z0-9]/.test(password),
    }
  }, [options, password])

  const toggle = (key: keyof Pool) => {
    setOptions((current) => ({ ...current, [key]: !current[key] }))
  }

  return (
    <ToolShell
      inputTitle="Settings"
      outputTitle="Password"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="pw-length">
              Length
            </label>
            <input
              id="pw-length"
              type="range"
              min={4}
              max={64}
              value={parseNumber(length) ?? 20}
              onChange={(e) => setLength(e.target.value)}
              className="w-full"
            />
            <div className="mt-1 flex items-center gap-2">
              <input
                id="pw-length-number"
                aria-label="Password length as a number"
                className="input w-24 font-mono"
                inputMode="numeric"
                value={length}
                onChange={(e) => setLength(e.target.value)}
              />
              <span className="hint">characters (4–64)</span>
            </div>
          </div>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Character types
            </legend>
            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-2 text-sm" htmlFor="pw-lower">
                <input
                  id="pw-lower"
                  type="checkbox"
                  className="h-4 w-4 accent-[rgb(var(--c-ink))]"
                  checked={options.lower}
                  onChange={() => toggle('lower')}
                />
                Lowercase letters (a–z)
              </label>
              <label className="flex items-center gap-2 text-sm" htmlFor="pw-upper">
                <input
                  id="pw-upper"
                  type="checkbox"
                  className="h-4 w-4 accent-[rgb(var(--c-ink))]"
                  checked={options.upper}
                  onChange={() => toggle('upper')}
                />
                Uppercase letters (A–Z)
              </label>
              <label className="flex items-center gap-2 text-sm" htmlFor="pw-digits">
                <input
                  id="pw-digits"
                  type="checkbox"
                  className="h-4 w-4 accent-[rgb(var(--c-ink))]"
                  checked={options.digits}
                  onChange={() => toggle('digits')}
                />
                Digits (0–9)
              </label>
              <label className="flex items-center gap-2 text-sm" htmlFor="pw-symbols">
                <input
                  id="pw-symbols"
                  type="checkbox"
                  className="h-4 w-4 accent-[rgb(var(--c-ink))]"
                  checked={options.symbols}
                  onChange={() => toggle('symbols')}
                />
                Symbols (!@#$…)
              </label>
              <label
                className="flex items-center gap-2 text-sm"
                htmlFor="pw-ambiguous"
              >
                <input
                  id="pw-ambiguous"
                  type="checkbox"
                  className="h-4 w-4 accent-[rgb(var(--c-ink))]"
                  checked={options.excludeAmbiguous}
                  onChange={() => toggle('excludeAmbiguous')}
                />
                Exclude ambiguous characters (0 O 1 l I …)
              </label>
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="pw-min-digits">
                Min digits
              </label>
              <input
                id="pw-min-digits"
                className="input font-mono"
                inputMode="numeric"
                value={minDigits}
                onChange={(e) => setMinDigits(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="pw-min-symbols">
                Min symbols
              </label>
              <input
                id="pw-min-symbols"
                className="input font-mono"
                inputMode="numeric"
                value={minSymbols}
                onChange={(e) => setMinSymbols(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="pw-min-upper">
                Min uppercase
              </label>
              <input
                id="pw-min-upper"
                className="input font-mono"
                inputMode="numeric"
                value={minUpper}
                onChange={(e) => setMinUpper(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="pw-min-lower">
                Min lowercase
              </label>
              <input
                id="pw-min-lower"
                className="input font-mono"
                inputMode="numeric"
                value={minLower}
                onChange={(e) => setMinLower(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setLength('20')
                setOptions({
                  lower: true,
                  upper: true,
                  digits: true,
                  symbols: true,
                  excludeAmbiguous: true,
                })
                setMinDigits('0')
                setMinSymbols('0')
                setMinUpper('0')
                setMinLower('0')
                setPassword('')
                setError(null)
              }}
            >
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {error ? (
            <ErrorState
              title="Cannot generate a password"
              message={error}
              onRetry={generate}
            />
          ) : password ? (
            <>
              <div className="break-all border-2 border-ink bg-paper p-3 font-mono text-sm">
                {password}
              </div>
              <CopyButton value={password} label="Copy password" size="sm" />

              <StatRow>
                <StatBox label="Length" tone="yellow" value={stats?.length ?? 0} />
                <StatBox
                  label="Alphabet size"
                  value={stats?.alphabet ?? 0}
                  hint="Possible characters"
                />
                <StatBox
                  label="Estimated entropy"
                  tone="mint"
                  value={`${Math.round(stats?.entropy ?? 0)} bits`}
                  hint="length × log2(alphabet)"
                />
                <StatBox
                  label="Character classes"
                  tone="coral"
                  value={[
                    stats?.hasLower ? 'a–z' : '',
                    stats?.hasUpper ? 'A–Z' : '',
                    stats?.hasDigit ? '0–9' : '',
                    stats?.hasSymbol ? 'symbols' : '',
                  ]
                    .filter(Boolean)
                    .join(', ') || '—'}
                />
              </StatRow>

              <p className="hint">
                Generated in your browser with crypto.getRandomValues, so the
                characters are drawn from the operating system&apos;s
                cryptographic random source. The entropy figure above is an
                estimate based on the chosen alphabet — it is not a check
                against any list of leaked or known passwords.
              </p>
            </>
          ) : (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Press Generate to create a password.
            </div>
          )}
        </div>
      }
    />
  )
}
