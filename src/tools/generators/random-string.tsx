import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { CheckRow, Notice, RangeField } from './ui'
import { createSeededRandom, randomString } from './random-lib'

/**
 * Generate random strings of any length and character set.
 *
 * A seed can be supplied to make the output reproducible.
 */
export default function RandomStringGeneratorTool(_props: ToolComponentProps) {
  const [length, setLength] = useState(16)
  const [count, setCount] = useState(5)
  const [useLower, setUseLower] = useState(true)
  const [useUpper, setUseUpper] = useState(true)
  const [useDigits, setUseDigits] = useState(true)
  const [useSymbols, setUseSymbols] = useState(false)
  const [noLookalikes, setNoLookalikes] = useState(false)
  const [seed, setSeed] = useState('')
  const [strings, setStrings] = useState<string[]>([])

  const alphabet = useMemo(() => {
    let chars = ''
    if (useLower) chars += 'abcdefghijklmnopqrstuvwxyz'
    if (useUpper) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    if (useDigits) chars += '0123456789'
    if (useSymbols) chars += '!@#$%^&*()-_=+[]{};:,.<>?/'
    if (noLookalikes) {
      chars = [...chars].filter((c) => !'Il1O0oB8S5Z2'.includes(c)).join('')
    }
    return chars
  }, [useLower, useUpper, useDigits, useSymbols, noLookalikes])

  const classCount =
    (useLower ? 1 : 0) + (useUpper ? 1 : 0) + (useDigits ? 1 : 0) + (useSymbols ? 1 : 0)

  const generate = () => {
    if (alphabet.length === 0) {
      setStrings([])
      return
    }
    const next: string[] = []
    if (seed.trim()) {
      const rng = createSeededRandom(seed)
      for (let i = 0; i < count; i++) next.push(rng.string(alphabet, length))
    } else {
      for (let i = 0; i < count; i++) next.push(randomString(alphabet, length))
    }
    setStrings(next)
  }

  const reset = () => {
    setLength(16)
    setCount(5)
    setUseLower(true)
    setUseUpper(true)
    setUseDigits(true)
    setUseSymbols(false)
    setNoLookalikes(false)
    setSeed('')
    setStrings([])
  }

  const output = strings.join('\n')
  const bits = length * Math.log2(alphabet.length || 1)

  return (
    <ToolShell
      inputTitle="Settings"
      outputTitle="Strings"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="Length"
            htmlFor="rst-length"
            min={1}
            max={256}
            value={length}
            onChange={setLength}
            suffix=" chars"
          />

          <RangeField
            label="How many"
            htmlFor="rst-count"
            min={1}
            max={50}
            value={count}
            onChange={setCount}
          />

          <div className="flex flex-col gap-2 border-2 border-ink bg-card px-3 py-2">
            <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
              Character sets
            </p>
            <CheckRow
              label="Lowercase a–z"
              htmlFor="rst-lower"
              checked={useLower}
              onChange={setUseLower}
            />
            <CheckRow
              label="Uppercase A–Z"
              htmlFor="rst-upper"
              checked={useUpper}
              onChange={setUseUpper}
            />
            <CheckRow
              label="Digits 0–9"
              htmlFor="rst-digits"
              checked={useDigits}
              onChange={setUseDigits}
            />
            <CheckRow
              label="Symbols !@#$"
              htmlFor="rst-symbols"
              checked={useSymbols}
              onChange={setUseSymbols}
            />
            <CheckRow
              label="Avoid look-alike characters"
              htmlFor="rst-lookalike"
              checked={noLookalikes}
              onChange={setNoLookalikes}
              hint="Drops I l 1 O 0 B 8 S 5 Z 2."
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="rst-seed">
              Seed (optional)
            </label>
            <input
              id="rst-seed"
              className="input font-mono text-[13px]"
              value={seed}
              placeholder="leave blank for random output"
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => setSeed(e.target.value)}
            />
            <p className="hint mt-1">
              With a seed the same string always comes back. Without one,{' '}
              <code className="font-mono">crypto.getRandomValues</code> is used.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {classCount === 0 && (
            <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-[13px]">
              Select at least one character set.
            </p>
          )}

          <Notice tone="blue">
            Without a seed the strings come from{' '}
            <code className="font-mono">crypto.getRandomValues</code>. With a seed they come from a
            reproducible pseudo-random generator, so the same seed always gives the same list.
          </Notice>
        </>
      }
      output={
        <>
          {strings.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create strings.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {strings.map((value, index) => (
                  <li
                    key={`${index}-${value}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{value}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Strings" value={strings.length} tone="yellow" />
                <StatBox label="Length" value={length} hint="characters" tone="blue" />
                <StatBox label="Pool size" value={alphabet.length} tone="mint" />
                <StatBox label="Est. entropy" value={`${bits.toFixed(1)}`} hint="bits each" />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="strings.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
