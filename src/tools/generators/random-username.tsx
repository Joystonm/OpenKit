import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField, TextField } from './ui'
import { createSeededRandom, cryptoRandom } from './random-lib'

const ADJECTIVES = [
  'amber', 'ancient', 'bold', 'brave', 'bright', 'calm', 'clever', 'cosmic',
  'crisp', 'curious', 'daring', 'eager', 'electric', 'fearless', 'gentle',
  'gilded', 'golden', 'happy', 'hidden', 'jolly', 'keen', 'lively', 'lucky',
  'mellow', 'merry', 'mighty', 'noble', 'nimble', 'polished', 'quiet',
  'rapid', 'royal', 'rustic', 'shiny', 'silent', 'solar', 'spry', 'steady',
  'stellar', 'sunny', 'swift', 'tidy', 'vivid', 'wandering', 'wise', 'zesty',
]

const NOUNS = [
  'acorn', 'arrow', 'badger', 'beacon', 'bishop', 'canyon', 'cedar', 'comet',
  'coral', 'dove', 'ember', 'falcon', 'fern', 'fox', 'harbor', 'hawk', 'heron',
  'kite', 'lantern', 'lynx', 'maple', 'marlin', 'meadow', 'moth', 'otter',
  'owl', 'panda', 'panther', 'peacock', 'pine', 'quartz', 'raven', 'salmon',
  'shark', 'sparrow', 'stag', 'summit', 'thistle', 'tiger', 'vulture', 'walrus',
  'willow', 'wolf', 'wren', 'yak', 'zebra',
]

const SUFFIXES = [
  'xo', 'zz', 'jr', 'the', '99', '42', '007', '_official', 'real', 'dev',
]

type Style = 'lower' | 'dot' | 'underscore' | 'hyphen' | 'camel'

const STYLE_OPTIONS: { value: Style; label: string }[] = [
  { value: 'lower', label: 'No separator (brightfalcon)' },
  { value: 'dot', label: 'Dots (bright.falcon)' },
  { value: 'underscore', label: 'Underscores (bright_falcon)' },
  { value: 'hyphen', label: 'Hyphens (bright-falcon)' },
  { value: 'camel', label: 'Camel case (BrightFalcon)' },
]

/**
 * Generate usernames.
 *
 * The names combine an adjective and a noun, so they read like handles rather
 * than keyboard mashing.
 */
export default function RandomUsernameGeneratorTool(_props: ToolComponentProps) {
  const [count, setCount] = useState(10)
  const [style, setStyle] = useState<Style>('lower')
  const [addNumber, setAddNumber] = useState(false)
  const [addSuffix, setAddSuffix] = useState(false)
  const [seed, setSeed] = useState('')
  const [usernames, setUsernames] = useState<string[]>([])

  const generate = () => {
    const rng = seed.trim() ? createSeededRandom(seed) : cryptoRandom()
    const next: string[] = []
    const seen = new Set<string>()

    let guard = 0
    while (next.length < count && guard < count * 40) {
      guard++
      const adjective = rng.pick(ADJECTIVES)
      const noun = rng.pick(NOUNS)
      const parts = [adjective, noun]

      let name: string
      switch (style) {
        case 'dot':
          name = parts.join('.')
          break
        case 'underscore':
          name = parts.join('_')
          break
        case 'hyphen':
          name = parts.join('-')
          break
        case 'camel':
          name = parts[0] + parts[1].charAt(0).toUpperCase() + parts[1].slice(1)
          break
        default:
          name = parts.join('')
          break
      }

      if (addSuffix) name += rng.pick(SUFFIXES)
      if (addNumber) name += String(rng.int(1000))

      if (seen.has(name)) continue
      seen.add(name)
      next.push(name)
    }

    setUsernames(next)
  }

  const reset = () => {
    setCount(10)
    setStyle('lower')
    setAddNumber(false)
    setAddSuffix(false)
    setSeed('')
    setUsernames([])
  }

  const output = usernames.join('\n')

  return (
    <ToolShell
      inputTitle="Style"
      outputTitle="Usernames"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="How many"
            htmlFor="usg-count"
            min={1}
            max={100}
            value={count}
            onChange={setCount}
          />

          <SelectField
            label="Separator style"
            htmlFor="usg-style"
            value={style}
            onChange={setStyle}
            options={STYLE_OPTIONS}
          />

          <div className="flex items-center gap-2">
            <input
              id="usg-number"
              type="checkbox"
              checked={addNumber}
              onChange={(e) => setAddNumber(e.target.checked)}
              className="h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
            />
            <label
              className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
              htmlFor="usg-number"
            >
              Append a number
            </label>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="usg-suffix"
              type="checkbox"
              checked={addSuffix}
              onChange={(e) => setAddSuffix(e.target.checked)}
              className="h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
            />
            <label
              className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
              htmlFor="usg-suffix"
            >
              Append a suffix
            </label>
          </div>

          <TextField
            label="Seed (optional)"
            htmlFor="usg-seed"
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

          <Notice tone="blue">
            Handles are built from an adjective and a noun. With a seed the same list comes back
            every time; without one they are drawn at random. No service is contacted to check
            whether a handle is taken.
          </Notice>
        </>
      }
      output={
        <>
          {usernames.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create usernames.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {usernames.map((username, index) => (
                  <li
                    key={`${index}-${username}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{username}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Usernames" value={usernames.length} tone="yellow" />
                <StatBox label="Adjectives" value={ADJECTIVES.length} tone="blue" />
                <StatBox label="Nouns" value={NOUNS.length} tone="mint" />
                <StatBox
                  label="Avg. length"
                  value={Math.round(usernames.reduce((sum, u) => sum + u.length, 0) / usernames.length)}
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="usernames.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
