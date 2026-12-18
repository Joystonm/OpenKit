import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, TextField } from './ui'
import { randomInt } from './random-lib'

const FIRST_NAMES = [
  'Ada', 'Alan', 'Amara', 'Bruno', 'Cleo', 'Dara', 'Eli', 'Esme', 'Faye', 'Finn',
  'Greta', 'Hugo', 'Iris', 'Jonas', 'Kira', 'Lars', 'Maja', 'Nils', 'Orla', 'Pia',
  'Quinn', 'Rosa', 'Sven', 'Tilda', 'Uma', 'Vera', 'Wren', 'Xan', 'Yara', 'Zoltan',
]

const LAST_NAMES = [
  'Adler', 'Brandt', 'Cruz', 'Dalton', 'Engel', 'Falk', 'Grimm', 'Holt', 'Iversen',
  'Jansen', 'Keller', 'Lindqvist', 'Marlow', 'Novak', 'Ortiz', 'Petrov', 'Quill',
  'Rask', 'Sander', 'Thorne', 'Ulrich', 'Varga', 'Wilde', 'Xander', 'Yoder', 'Zimmer',
]

/** A palette of backgrounds that keeps white text readable. */
const BACKGROUNDS = [
  '#171717', '#2F5D50', '#7A2E2E', '#28407A', '#5B3A73', '#8A5A16',
  '#1F5A63', '#6B2D5C', '#3F6212', '#7A3C1F',
]

/** Derive initials from a name: the first letter of the first and last words. */
export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase()
}

/**
 * Generate avatar initials — the two-letter monogram used for profile
 * placeholders.
 */
export default function AvatarInitialsGeneratorTool(_props: ToolComponentProps) {
  const [name, setName] = useState('')
  const [count, setCount] = useState(6)
  const [useRandomNames, setUseRandomNames] = useState(true)
  const [avatars, setAvatars] = useState<{ name: string; initials: string; background: string }[]>([])

  const generate = () => {
    const next: { name: string; initials: string; background: string }[] = []
    for (let i = 0; i < count; i++) {
      let fullName = name.trim()
      if (useRandomNames || !fullName) {
        fullName = `${FIRST_NAMES[randomInt(FIRST_NAMES.length)]} ${LAST_NAMES[randomInt(LAST_NAMES.length)]}`
      }
      next.push({
        name: fullName,
        initials: initialsFromName(fullName),
        background: BACKGROUNDS[randomInt(BACKGROUNDS.length)],
      })
    }
    setAvatars(next)
  }

  const reset = () => {
    setName('')
    setCount(6)
    setUseRandomNames(true)
    setAvatars([])
  }

  const output = avatars.map((avatar) => avatar.name).join('\n')

  return (
    <ToolShell
      inputTitle="Details"
      outputTitle="Avatars"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Name (optional)"
            htmlFor="aig-name"
            value={name}
            onChange={setName}
            placeholder="Ada Lovelace"
            mono={false}
            hint="With a name set, the initials come from it. Otherwise random names are used."
          />

          <RangeField
            label="How many"
            htmlFor="aig-count"
            min={1}
            max={24}
            value={count}
            onChange={setCount}
          />

          <div className="flex items-center gap-2">
            <input
              id="aig-random"
              type="checkbox"
              checked={useRandomNames}
              onChange={(e) => setUseRandomNames(e.target.checked)}
              className="h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
            />
            <label
              className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
              htmlFor="aig-random"
            >
              Use random names
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <Notice tone="blue">
            Initials come from the first and last words of the name, upper-cased. The background
            colours are picked at random from a fixed palette that keeps the white text readable.
          </Notice>
        </>
      }
      output={
        <>
          {avatars.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create avatars.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-3">
                {avatars.map((avatar, index) => (
                  <div
                    key={`${avatar.name}-${index}`}
                    className="flex flex-col items-center gap-1"
                    style={{ width: '88px' }}
                  >
                    <div
                      className="flex h-16 w-16 items-center justify-center border-2 border-ink font-display text-xl font-bold text-white"
                      style={{ backgroundColor: avatar.background }}
                      role="img"
                      aria-label={`Avatar for ${avatar.name}`}
                    >
                      {avatar.initials}
                    </div>
                    <span className="w-full break-words text-center font-mono text-[10px] text-ink-600">
                      {avatar.name}
                    </span>
                  </div>
                ))}
              </div>

              <StatRow>
                <StatBox label="Avatars" value={avatars.length} tone="yellow" />
                <StatBox
                  label="Initials"
                  value={avatars[0]?.initials.length ?? 0}
                  hint="characters"
                  tone="blue"
                />
                <StatBox label="Palette" value={BACKGROUNDS.length} tone="mint" />
                <StatBox
                  label="Contrast"
                  value="AA"
                  hint="white on dark"
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy names" size="sm" />
                <DownloadButton value={output} filename="avatar-names.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
