import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField, TextField } from './ui'
import { createSeededRandom, cryptoRandom } from './random-lib'

const ROOTS = [
  'amber', 'anchor', 'apex', 'atlas', 'aurora', 'basalt', 'beacon', 'birch',
  'blaze', 'boulder', 'breeze', 'canyon', 'cedar', 'cipher', 'cobalt', 'compass',
  'coral', 'crater', 'delta', 'drift', 'ember', 'falcon', 'fjord', 'forge',
  'fossil', 'garnet', 'glacier', 'granite', 'harbor', 'helix', 'horizon', 'island',
  'jasper', 'kelp', 'lagoon', 'lantern', 'larch', 'lumen', 'maple', 'marble',
  'meadow', 'mesa', 'meteor', 'mosaic', 'nimbus', 'oasis', 'onyx', 'orbit',
  'pebble', 'peony', 'pillar', 'prism', 'quarry', 'quartz', 'raven', 'reef',
  'ridge', 'ripple', 'sable', 'sequoia', 'summit', 'talon', 'thicket', 'tide',
  'timber', 'topaz', 'vector', 'vertex', 'willow', 'zephyr',
]

const PREFIXES = [
  'get', 'go', 'try', 'use', 'my', 'the', 'join', 'meet', 'hello', 'hey',
  'with', 'up', 'on', 'open', 'start', 'run', 'make', 'build',
]

const TLDS = [
  'com', 'co', 'io', 'dev', 'app', 'net', 'org', 'xyz', 'studio', 'tools',
  'cloud', 'sh', 'ai', 'tech', 'space',
]

/**
 * Generate domain names.
 *
 * The names are assembled from plausible word parts, so they read like real
 * products rather than random characters — but none of them is registered, and
 * the tool does not check availability.
 */
export default function DomainNameGeneratorTool(_props: ToolComponentProps) {
  const [tld, setTld] = useState('com')
  const [usePrefix, setUsePrefix] = useState(false)
  const [useHyphen, setUseHyphen] = useState(true)
  const [useNumber, setUseNumber] = useState(false)
  const [count, setCount] = useState(10)
  const [seed, setSeed] = useState('')
  const [domains, setDomains] = useState<string[]>([])

  const generate = () => {
    const rng = seed.trim() ? createSeededRandom(seed) : cryptoRandom()
    const next: string[] = []
    const seen = new Set<string>()

    let guard = 0
    while (next.length < count && guard < count * 40) {
      guard++
      let name = rng.pick(ROOTS)
      if (usePrefix) name = `${rng.pick(PREFIXES)}${name}`
      if (useHyphen) name = `${name}-${rng.pick(ROOTS)}`
      if (useNumber) name = `${name}${rng.int(90) + 10}`

      const domain = `${name}.${tld}`
      if (seen.has(domain)) continue
      seen.add(domain)
      next.push(domain)
    }

    setDomains(next)
  }

  const reset = () => {
    setTld('com')
    setUsePrefix(false)
    setUseHyphen(true)
    setUseNumber(false)
    setCount(10)
    setSeed('')
    setDomains([])
  }

  const output = domains.join('\n')

  return (
    <ToolShell
      inputTitle="Naming style"
      outputTitle="Domain names"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Top-level domain"
            htmlFor="dm-tld"
            value={tld}
            onChange={setTld}
            options={TLDS.map((item) => ({ value: item, label: `.${item}` }))}
          />

          <div className="flex flex-col gap-2 border-2 border-ink bg-card px-3 py-2">
            <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
              Structure
            </p>
            <div className="flex items-center gap-2">
              <input
                id="dm-prefix"
                type="checkbox"
                checked={usePrefix}
                onChange={(e) => setUsePrefix(e.target.checked)}
                className="h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
              />
              <label
                className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
                htmlFor="dm-prefix"
              >
                Add a prefix (get, try, my…)
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="dm-hyphen"
                type="checkbox"
                checked={useHyphen}
                onChange={(e) => setUseHyphen(e.target.checked)}
                className="h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
              />
              <label
                className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
                htmlFor="dm-hyphen"
              >
                Two words joined by a hyphen
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="dm-number"
                type="checkbox"
                checked={useNumber}
                onChange={(e) => setUseNumber(e.target.checked)}
                className="h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
              />
              <label
                className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
                htmlFor="dm-number"
              >
                Append two digits
              </label>
            </div>
          </div>

          <RangeField
            label="How many"
            htmlFor="dm-count"
            min={1}
            max={50}
            value={count}
            onChange={setCount}
          />

          <TextField
            label="Seed (optional)"
            htmlFor="dm-seed"
            value={seed}
            onChange={setSeed}
            placeholder="leave blank for random output"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <Notice tone="yellow">
            These names are assembled from word lists. OpenKit does not look up WHOIS records or
            check whether a domain is available, and no domain is reserved by generating it here.
          </Notice>
        </>
      }
      output={
        <>
          {domains.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create domain names.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {domains.map((domain, index) => (
                  <li
                    key={`${index}-${domain}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{domain}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Domains" value={domains.length} tone="yellow" />
                <StatBox label="TLD" value={`.${tld}`} tone="blue" />
                <StatBox
                  label="Avg. length"
                  value={Math.round(domains.reduce((sum, d) => sum + d.length, 0) / domains.length)}
                  tone="mint"
                />
                <StatBox label="Words" value={ROOTS.length} hint="in the pool" />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="domains.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
