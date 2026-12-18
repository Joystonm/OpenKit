import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import { Smile } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { EMOJI_GROUPS } from './emoji-data'
import type { EmojiEntry } from './emoji-data'
import { OutputHeading, Tag } from './social-ui'

/** Normalise a query so search is accent- and case-insensitive. */
function normalise(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

export default function EmojiPicker({ tool }: ToolComponentProps) {
  const [query, setQuery] = useState('')
  const [groupId, setGroupId] = useState('all')
  const [copiedChar, setCopiedChar] = useState<string | null>(null)
  const [copiedName, setCopiedName] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])

  const groups = useMemo(() => {
    const needle = normalise(query)
    return EMOJI_GROUPS.map((group) => {
      if (groupId !== 'all' && group.id !== groupId) return { ...group, emoji: [] }
      if (needle === '') return group
      const matches = group.emoji.filter(
        (entry) =>
          normalise(entry.name).includes(needle) ||
          entry.keywords.some((keyword) => normalise(keyword).includes(needle)),
      )
      return { ...group, emoji: matches }
    }).filter((group) => group.emoji.length > 0)
  }, [query, groupId])

  const matchCount = useMemo(
    () => groups.reduce((total, group) => total + group.emoji.length, 0),
    [groups],
  )

  const allMatches = useMemo(
    () => groups.flatMap((group) => group.emoji),
    [groups],
  )

  const copyEmoji = async (entry: EmojiEntry) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(entry.char)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = entry.char
        textarea.setAttribute('readonly', '')
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopiedChar(entry.char)
      setCopiedName(entry.name)
      window.setTimeout(() => {
        setCopiedChar((current) => (current === entry.char ? null : current))
        setCopiedName(null)
      }, 1600)
    } catch {
      setCopiedChar(null)
      setCopiedName(null)
    }
  }

  const toggleSelected = (entry: EmojiEntry) => {
    setSelected((prev) =>
      prev.includes(entry.char) ? prev.filter((c) => c !== entry.char) : [...prev, entry.char],
    )
  }

  const reset = () => {
    setQuery('')
    setGroupId('all')
    setCopiedChar(null)
    setCopiedName(null)
    setSelected([])
  }

  const selectedText = selected.join('')

  return (
    <ToolShell
      inputTitle="Find an emoji"
      outputTitle="Results"
      inputAccent="yellow"
      outputAccent="coral"
      input={
        <>
          <ToolInput
            id="emoji-search"
            label="Search"
            value={query}
            onChange={setQuery}
            placeholder="rocket, cat, heart, party"
            hint="Matches the emoji name and its keywords — try “sparkle” or “fire”."
          />

          <div>
            <label className="label" htmlFor="emoji-group">
              Category
            </label>
            <select
              id="emoji-group"
              className="select"
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
            >
              <option value="all">All categories</option>
              {EMOJI_GROUPS.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.label} ({group.emoji.length})
                </option>
              ))}
            </select>
          </div>

          <div className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
            <p className="font-display text-xs font-bold uppercase tracking-wide">
              {tool.name}
            </p>
            <p className="mt-1 text-ink-600">
              Click an emoji to copy it. Use the ✓ button to build a string you can copy in
              one go.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
            {selected.length > 0 && (
              <Button variant="ghost" onClick={() => setSelected([])}>
                Clear selection
              </Button>
            )}
          </div>

          {selected.length > 0 && (
            <div className="flex flex-col gap-2">
              <OutputHeading>Your string</OutputHeading>
              <pre className="output-area break-words text-lg">{selectedText}</pre>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={selectedText} label="Copy string" size="sm" />
              </div>
            </div>
          )}
        </>
      }
      output={
        <>
          {matchCount === 0 ? (
            <EmptyState
              icon={<Smile className="h-6 w-6" aria-hidden />}
              title="No emoji match that search"
              description="Try a shorter word, or switch back to all categories."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Matches" value={matchCount} tone="yellow" />
                <StatBox label="Categories" value={groups.length} tone="blue" />
                <StatBox label="Total in picker" value={EMOJI_GROUPS.reduce((t, g) => t + g.emoji.length, 0)} tone="mint" />
                <StatBox label="Selected" value={selected.length} tone="coral" />
              </StatRow>

              {copiedChar && (
                <div
                  role="status"
                  className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm font-medium"
                >
                  Copied {copiedChar} {copiedName ? `(${copiedName})` : ''} to your clipboard.
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <CopyButton
                  value={allMatches.map((entry) => entry.char).join(' ')}
                  label={`Copy all ${matchCount} results`}
                  size="sm"
                />
                <CopyButton
                  value={allMatches.map((entry) => `${entry.char} ${entry.name}`).join('\n')}
                  label="Copy results with names"
                  size="sm"
                />
              </div>

              <div className="flex flex-col gap-4">
                {groups.map((group) => (
                  <div key={group.id} className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <OutputHeading>{group.label}</OutputHeading>
                      <Tag>{group.emoji.length}</Tag>
                    </div>
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                      {group.emoji.map((entry) => (
                        <div
                          key={`${group.id}-${entry.char}-${entry.name}`}
                          className="flex flex-col items-center gap-1"
                        >
                          <button
                            type="button"
                            onClick={() => void copyEmoji(entry)}
                            aria-label={`Copy ${entry.name}`}
                            title={entry.name}
                            className="flex h-12 w-full items-center justify-center border-2 border-ink bg-card text-2xl transition-transform hover:-translate-y-0.5 hover:bg-accent-yellow"
                          >
                            <span aria-hidden>{entry.char}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSelected(entry)}
                            aria-label={`Add ${entry.name} to your string`}
                            title={`Add ${entry.name} to your string`}
                            className={`flex h-6 w-full items-center justify-center border-2 border-ink text-[10px] font-bold ${
                              selected.includes(entry.char)
                                ? 'bg-accent-mint'
                                : 'bg-card text-ink-400 hover:bg-accent-blue/40'
                            }`}
                          >
                            <span aria-hidden>{selected.includes(entry.char) ? '✓' : '+'}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      }
    />
  )
}
