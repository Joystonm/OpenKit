import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { CheckRow, Notice, RangeField, SelectField } from './ui'
import { entropyBits, pick, randomInt, randomString, shuffle } from './crypto-lib'

type Mode = 'random' | 'pin' | 'word'

const LOWER = 'abcdefghijklmnopqrstuvwxyz'
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const DIGITS = '0123456789'
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.<>?/'

/** A short word list used by passphrase mode. */
const WORDS = [
  'amber', 'anchor', 'apple', 'arrow', 'aspen', 'atlas', 'badge', 'basil',
  'beacon', 'birch', 'bison', 'boulder', 'bramble', 'bronze', 'cactus',
  'candle', 'canoe', 'cedar', 'cinder', 'cobalt', 'comet', 'copper', 'coral',
  'crater', 'cypress', 'dahlia', 'delta', 'ember', 'falcon', 'fennel', 'fern',
  'flint', 'fog', 'garnet', 'glacier', 'granite', 'harbor', 'hazel', 'heather',
  'heron', 'hollow', 'indigo', 'ivory', 'jasper', 'juniper', 'kelp', 'lagoon',
  'lantern', 'larch', 'lichen', 'lotus', 'lumen', 'maple', 'marble', 'meadow',
  'mesa', 'moss', 'nectar', 'north', 'nutmeg', 'oasis', 'olive', 'onyx',
  'orchid', 'osprey', 'pebble', 'peony', 'pepper', 'pilot', 'pine', 'plum',
  'quartz', 'quill', 'raven', 'reef', 'ridge', 'river', 'robin', 'rowan',
  'sage', 'saffron', 'sand', 'sequoia', 'shadow', 'sierra', 'silver', 'spruce',
  'stone', 'summit', 'tango', 'thistle', 'timber', 'topaz', 'tulip', 'valley',
  'velvet', 'violet', 'walnut', 'willow', 'wind', 'yarrow', 'zephyr', 'zinc',
]

/** Ambiguous characters removed when "avoid confusing characters" is on. */
const AMBIGUOUS = 'Il1O0oB8S5Z2'

/**
 * Generate a password locally with `crypto.getRandomValues`.
 *
 * The readout describes the properties of the generated string — length,
 * alphabet and entropy in bits — which are facts we can compute. It makes no
 * claim about the password having been checked anywhere.
 */
export default function SecurePasswordGeneratorTool(_props: ToolComponentProps) {
  const [mode, setMode] = useState<Mode>('random')
  const [length, setLength] = useState(20)
  const [count, setCount] = useState(5)
  const [words, setWords] = useState(4)
  const [separator, setSeparator] = useState('-')
  const [useLower, setUseLower] = useState(true)
  const [useUpper, setUseUpper] = useState(true)
  const [useDigits, setUseDigits] = useState(true)
  const [useSymbols, setUseSymbols] = useState(true)
  const [avoidAmbiguous, setAvoidAmbiguous] = useState(false)
  const [requireEach, setRequireEach] = useState(true)
  const [passwords, setPasswords] = useState<string[]>([])

  const alphabet = useMemo(() => {
    let chars = ''
    if (useLower) chars += LOWER
    if (useUpper) chars += UPPER
    if (useDigits) chars += DIGITS
    if (useSymbols) chars += SYMBOLS
    if (avoidAmbiguous) {
      chars = [...chars].filter((c) => !AMBIGUOUS.includes(c)).join('')
    }
    return chars
  }, [useLower, useUpper, useDigits, useSymbols, avoidAmbiguous])

  const classCount =
    (useLower ? 1 : 0) + (useUpper ? 1 : 0) + (useDigits ? 1 : 0) + (useSymbols ? 1 : 0)

  const poolSize = useMemo(() => {
    let size = 0
    if (useLower) size += 26
    if (useUpper) size += 26
    if (useDigits) size += 10
    if (useSymbols) size += 33
    return size
  }, [useLower, useUpper, useDigits, useSymbols])

  /** Build one password that contains at least one character from each class. */
  const buildRandomPassword = (): string => {
    const groups: string[] = []
    if (useLower) groups.push(LOWER)
    if (useUpper) groups.push(UPPER)
    if (useDigits) groups.push(DIGITS)
    if (useSymbols) groups.push(SYMBOLS)

    const usable = avoidAmbiguous
      ? groups.map((g) => [...g].filter((c) => !AMBIGUOUS.includes(c)).join(''))
      : groups

    const chars: string[] = []
    if (requireEach && usable.length > 0 && length >= usable.length) {
      for (const group of usable) chars.push(randomString(group, 1))
    }

    while (chars.length < length) {
      chars.push(randomString(alphabet, 1))
    }

    return shuffle(chars).join('')
  }

  const buildPassphrase = (): string => {
    const chosen: string[] = []
    for (let i = 0; i < words; i++) {
      const word = pick(WORDS)
      chosen.push(randomInt(2) === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1))
    }
    const joined = chosen.join(separator)
    if (requireEach && length > joined.length) {
      // Pad with random characters so the requested minimum length is honoured.
      const extra = length - joined.length
      return joined + randomString(LOWER + DIGITS, extra)
    }
    return joined
  }

  const generate = () => {
    const next: string[] = []
    if (mode === 'pin') {
      for (let i = 0; i < count; i++) next.push(randomString(DIGITS, length))
    } else if (mode === 'word') {
      for (let i = 0; i < count; i++) next.push(buildPassphrase())
    } else {
      for (let i = 0; i < count; i++) next.push(buildRandomPassword())
    }
    setPasswords(next)
  }

  const reset = () => {
    setMode('random')
    setLength(20)
    setCount(5)
    setWords(4)
    setSeparator('-')
    setUseLower(true)
    setUseUpper(true)
    setUseDigits(true)
    setUseSymbols(true)
    setAvoidAmbiguous(false)
    setRequireEach(true)
    setPasswords([])
  }

  const bitsPerPassword =
    mode === 'pin'
      ? entropyBits(length, 10)
      : mode === 'word'
        ? entropyBits(words, WORDS.length)
        : entropyBits(length, poolSize)

  const output = passwords.join('\n')

  return (
    <ToolShell
      inputTitle="Options"
      outputTitle="Passwords"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Type"
            htmlFor="spg-mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'random', label: 'Random characters' },
              { value: 'word', label: 'Word passphrase' },
              { value: 'pin', label: 'Numeric PIN' },
            ]}
          />

          {mode === 'word' ? (
            <RangeField
              label="Words per passphrase"
              htmlFor="spg-words"
              min={3}
              max={10}
              value={words}
              onChange={setWords}
            />
          ) : (
            <RangeField
              label="Length"
              htmlFor="spg-length"
              min={mode === 'pin' ? 4 : 8}
              max={mode === 'pin' ? 12 : 64}
              value={length}
              onChange={setLength}
            />
          )}

          {mode === 'word' && (
            <div className="flex flex-col gap-1">
              <label className="label" htmlFor="spg-sep">
                Separator
              </label>
              <input
                id="spg-sep"
                className="input font-mono text-[13px]"
                value={separator}
                maxLength={3}
                onChange={(e) => setSeparator(e.target.value)}
              />
            </div>
          )}

          <RangeField
            label="How many"
            htmlFor="spg-count"
            min={1}
            max={25}
            value={count}
            onChange={setCount}
          />

          {mode === 'random' && (
            <div className="flex flex-col gap-2 border-2 border-ink bg-card px-3 py-2">
              <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                Character sets
              </p>
              <CheckRow
                label="Lowercase a–z"
                htmlFor="spg-lower"
                checked={useLower}
                onChange={setUseLower}
              />
              <CheckRow
                label="Uppercase A–Z"
                htmlFor="spg-upper"
                checked={useUpper}
                onChange={setUseUpper}
              />
              <CheckRow
                label="Digits 0–9"
                htmlFor="spg-digits"
                checked={useDigits}
                onChange={setUseDigits}
              />
              <CheckRow
                label="Symbols !@#$"
                htmlFor="spg-symbols"
                checked={useSymbols}
                onChange={setUseSymbols}
              />
            </div>
          )}

          {mode !== 'pin' && (
            <>
              <CheckRow
                label="Avoid look-alike characters"
                htmlFor="spg-ambiguous"
                checked={avoidAmbiguous}
                onChange={setAvoidAmbiguous}
                hint="Drops I l 1 O 0 B 8 S 5 Z 2 so passwords are easy to read aloud."
              />
              <CheckRow
                label="Require every selected character set"
                htmlFor="spg-require"
                checked={requireEach}
                onChange={setRequireEach}
              />
            </>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {mode === 'random' && classCount === 0 && (
            <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-[13px]">
              Select at least one character set.
            </p>
          )}

          <Notice tone="blue">
            Every password is generated in this tab using{' '}
            <code className="font-mono">crypto.getRandomValues</code>, the browser&apos;s
            cryptographically secure random source. The figures below describe the generated
            string&apos;s length, alphabet and entropy — they are not a verification against any
            server or service.
          </Notice>
        </>
      }
      output={
        <>
          {passwords.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create passwords.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {passwords.map((password, index) => (
                  <li
                    key={`${index}-${password}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">
                      {password}
                    </span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Count" value={passwords.length} tone="yellow" />
                <StatBox
                  label="Length"
                  value={passwords[0]?.length ?? 0}
                  hint={mode === 'word' ? `${words} words` : 'characters'}
                  tone="blue"
                />
                <StatBox
                  label="Pool size"
                  value={mode === 'pin' ? 10 : mode === 'word' ? WORDS.length : poolSize}
                  tone="mint"
                />
                <StatBox
                  label="Est. entropy"
                  value={`${bitsPerPassword.toFixed(1)}`}
                  hint="bits per password"
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton
                  value={output}
                  filename="passwords.txt"
                  label="Download .txt"
                  size="sm"
                />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
