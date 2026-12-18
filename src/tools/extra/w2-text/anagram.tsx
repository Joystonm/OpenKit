import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import {
  anagramSignature,
  comparePhrases,
  findAnagramGroups,
  splitTextIntoWords,
} from './lib'
import { LiveRegion, NumberField } from './shared'

/**
 * Finds anagram groups inside a text, and compares two phrases letter by
 * letter to see whether they are anagrams of each other.
 */
export default function AnagramTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [minLength, setMinLength] = useState(3)
  const [first, setFirst] = useState('')
  const [second, setSecond] = useState('')

  const words = useMemo(() => splitTextIntoWords(text), [text])

  const groups = useMemo(
    () => findAnagramGroups(words, minLength),
    [words, minLength],
  )

  const comparison = useMemo(() => comparePhrases(first, second), [first, second])

  const groupCount = groups.length
  const wordCount = words.length

  return (
    <ToolShell
      inputTitle="Text and phrases"
      outputTitle="Anagrams"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <NumberField
            id="anagram-min-length"
            label="Minimum word length"
            value={minLength}
            onChange={setMinLength}
            min={1}
            max={30}
            widthClass="w-32"
            hint="Shorter words are ignored"
          />
        </div>
      }
      input={
        <>
          <ToolTextArea
            id="anagram-text"
            label="Text to search for anagrams"
            value={text}
            onChange={setText}
            rows={8}
            placeholder="listen silent enlist google fiddle"
            hint="Words are separated by whitespace. Punctuation and case are ignored when matching."
          />

          <div className="rule my-1" />

          <ToolInput
            id="anagram-first"
            label="First phrase"
            value={first}
            onChange={setFirst}
            placeholder="Listen"
          />
          <ToolInput
            id="anagram-second"
            label="Second phrase"
            value={second}
            onChange={setSecond}
            placeholder="Silent"
          />

          <Button
            variant="primary"
            onClick={() => {
              setText('')
              setFirst('')
              setSecond('')
            }}
          >
            Clear
          </Button>
        </>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Words in text" value={wordCount} tone="yellow" />
            <StatBox label="Anagram groups" value={groupCount} tone="mint" />
            <StatBox
              label="Comparison"
              value={
                first.trim() === '' || second.trim() === ''
                  ? '—'
                  : comparison.areAnagrams
                    ? 'Anagrams'
                    : 'Not anagrams'
              }
              tone={
                first.trim() === '' || second.trim() === ''
                  ? 'blue'
                  : comparison.areAnagrams
                    ? 'mint'
                    : 'coral'
              }
            />
          </StatRow>

          {first.trim() !== '' && second.trim() !== '' && (
            <div
              className={
                comparison.areAnagrams
                  ? 'border-2 border-ink bg-accent-mint/40 p-3'
                  : 'border-2 border-ink bg-accent-coral/30 p-3'
              }
            >
              <p className="font-display text-sm font-bold">
                {comparison.areAnagrams
                  ? `“${first.trim()}” and “${second.trim()}” are anagrams.`
                  : `“${first.trim()}” and “${second.trim()}” are not anagrams.`}
              </p>
              {comparison.areAnagrams ? (
                <p className="mt-1 font-mono text-xs text-ink-700">
                  Shared signature: {comparison.signature}
                </p>
              ) : (
                <ul className="mt-2 space-y-1 font-mono text-xs text-ink-700">
                  {comparison.onlyInFirst.length > 0 && (
                    <li>
                      Only in the first phrase: {comparison.onlyInFirst.join(' ')}
                    </li>
                  )}
                  {comparison.onlyInSecond.length > 0 && (
                    <li>
                      Only in the second phrase: {comparison.onlyInSecond.join(' ')}
                    </li>
                  )}
                  {comparison.onlyInFirst.length === 0 && comparison.onlyInSecond.length === 0 && (
                    <li>Same letters, but a different number of each.</li>
                  )}
                </ul>
              )}
            </div>
          )}

          {groups.length > 0 ? (
            <ul className="flex min-w-0 flex-col gap-2">
              {groups.map((group) => (
                <li key={anagramSignature(group[0])} className="border-2 border-ink bg-card p-3">
                  <p className="font-mono text-xs text-ink-400">
                    {anagramSignature(group[0])}
                  </p>
                  <p className="mt-1 font-display text-sm font-bold">
                    {group.join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Anagram groups appear here.
            </div>
          )}

          <p className="hint">
            {tool.name} ignores case, spaces and punctuation when comparing letters. Two phrases
            are anagrams when they use exactly the same letters the same number of times — for
            example “listen” and “silent”.
          </p>
        </LiveRegion>
      }
    />
  )
}
