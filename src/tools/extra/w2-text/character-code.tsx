import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  characterFromCodePoint,
  describeCharacter,
  parseCodePoint,
  type CharacterInfo,
} from './lib'
import { LiveRegion } from './shared'

/** A single row of the character table. */
function CharacterRow({ info }: { info: CharacterInfo }) {
  return (
    <li className="grid grid-cols-1 gap-x-4 gap-y-1 border-b-2 border-ink-200 px-3 py-2 sm:grid-cols-[auto_1fr]">
      <span
        className="flex h-10 w-10 items-center justify-center border-2 border-ink bg-accent-yellow font-mono text-lg"
        aria-hidden
      >
        {info.char === ' ' ? '␣' : info.char}
      </span>
      <div className="min-w-0">
        <p className="font-display text-sm font-bold">{info.name}</p>
        <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono text-xs sm:grid-cols-4">
          <div>
            <dt className="text-ink-400">Unicode</dt>
            <dd>{info.unicode}</dd>
          </div>
          <div>
            <dt className="text-ink-400">Hex</dt>
            <dd>{info.hex}</dd>
          </div>
          <div>
            <dt className="text-ink-400">Decimal</dt>
            <dd>{info.decimal}</dd>
          </div>
          <div>
            <dt className="text-ink-400">Binary</dt>
            <dd className="break-all">{info.binary}</dd>
          </div>
          <div className="col-span-2 sm:col-span-4">
            <dt className="text-ink-400">Category · UTF-8 bytes</dt>
            <dd>
              {info.category} · {info.utf8}
            </dd>
          </div>
        </dl>
      </div>
    </li>
  )
}

/**
 * Looks up the code point of characters and reverse-looks a code point up
 * into the character it represents.
 */
export default function CharacterCodeTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [lookup, setLookup] = useState('')

  const characters = useMemo(() => {
    const unique = new Map<number, CharacterInfo>()
    for (const char of text) {
      const info = describeCharacter(char)
      if (!unique.has(info.codePoint)) unique.set(info.codePoint, info)
    }
    return [...unique.values()]
  }, [text])

  const reverse = useMemo(() => {
    const parsed = parseCodePoint(lookup)
    if (parsed === null) return { info: null, error: null }
    const char = characterFromCodePoint(parsed)
    if (char === null) {
      return {
        info: null,
        error: `${parsed} is not a valid Unicode code point (use 0–10FFFF, and avoid surrogates).`,
      }
    }
    return { info: describeCharacter(char), error: null }
  }, [lookup])

  return (
    <ToolShell
      inputTitle="Characters"
      outputTitle="Code points"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <ToolTextArea
            id="charlist-input"
            label="Text to inspect"
            value={text}
            onChange={setText}
            rows={8}
            placeholder="Type or paste characters, e.g. A€😀"
            hint="Duplicate characters are listed once. Spaces show as ␣."
          />
          <ToolInput
            id="charlist-lookup"
            label="Reverse lookup a code point"
            value={lookup}
            onChange={setLookup}
            placeholder="65, 0x41, U+0041 or U+1F600"
            hint="Decimal, hexadecimal or U+ notation."
          />
          <Button variant="primary" onClick={() => { setText(''); setLookup('') }}>
            Clear
          </Button>
        </>
      }
      output={
        <LiveRegion>
          {reverse.error && <ErrorState message={reverse.error} />}

          {reverse.info && (
            <div className="border-2 border-ink bg-accent-mint/40 p-3">
              <p className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                Reverse lookup
              </p>
              <p className="mt-1 font-mono text-2xl">{reverse.info.char}</p>
              <p className="font-mono text-xs text-ink-700">
                {reverse.info.unicode} · {reverse.info.hex} · {reverse.info.decimal} ·{' '}
                {reverse.info.name}
              </p>
            </div>
          )}

          <StatRow>
            <StatBox label="Characters" value={characters.length} tone="yellow" />
            <StatBox
              label="Highest code point"
              value={
                characters.length > 0
                  ? `U+${Math.max(...characters.map((c) => c.codePoint))
                      .toString(16)
                      .toUpperCase()
                      .padStart(4, '0')}`
                  : '—'
              }
              tone="blue"
            />
            <StatBox
              label="Ranges used"
              value={new Set(characters.map((c) => c.category)).size}
              tone="mint"
            />
          </StatRow>

          {characters.length > 0 ? (
            <ul className="min-w-0 border-2 border-ink bg-card">
              <li className="border-b-2 border-ink bg-accent-blue/30 px-3 py-2 font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                {tool.name} — {characters.length} unique character
                {characters.length === 1 ? '' : 's'}
              </li>
              {characters.map((info) => (
                <CharacterRow key={info.codePoint} info={info} />
              ))}
            </ul>
          ) : (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Character details appear here.
            </div>
          )}
        </LiveRegion>
      }
    />
  )
}
