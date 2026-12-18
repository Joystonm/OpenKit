import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import { Split } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { splitSentences } from '@/utils/text'
import { LimitMeter, OutputHeading, Tag } from './social-ui'

type Numbering = 'slash' | 'dash' | 'thread'

const NUMBERING_OPTIONS: { id: Numbering; label: string; example: string }[] = [
  { id: 'slash', label: '1/8', example: '1/8 ' },
  { id: 'dash', label: '1-8', example: '1-8 ' },
  { id: 'thread', label: '🧵', example: '🧵 ' },
]

interface ThreadPart {
  index: number
  body: string
  /** The prefix that will be prepended (e.g. "1/8 "). */
  prefix: string
  /** Full text including the prefix. */
  text: string
  /** True when a single sentence could not fit inside the limit. */
  overLimit: boolean
}

export default function ThreadSplitter({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [limit, setLimit] = useState(280)
  const [numbering, setNumbering] = useState<Numbering>('slash')

  const parts = useMemo<ThreadPart[]>(() => {
    const trimmed = text.trim()
    if (trimmed === '' || limit <= 0) return []

    const sentences = splitSentences(trimmed)
    const chunks: { body: string; overLimit: boolean }[] = []

    for (const sentence of sentences) {
      if (sentence.length <= limit) {
        chunks.push({ body: sentence, overLimit: false })
        continue
      }
      // The sentence on its own is too long — break it on word boundaries.
      const words = sentence.split(/\s+/)
      let current = ''
      let over = false
      for (const word of words) {
        const candidate = current === '' ? word : `${current} ${word}`
        if (candidate.length > limit && current !== '') {
          chunks.push({ body: current, overLimit: true })
          current = word
          over = true
        } else {
          current = candidate
        }
      }
      if (current !== '') chunks.push({ body: current, overLimit: over || current.length > limit })
    }

    const total = chunks.length
    return chunks.map((chunk, index) => {
      const number = index + 1
      let prefix = ''
      if (numbering === 'slash') prefix = `${number}/${total} `
      else if (numbering === 'dash') prefix = `${number}-${total} `
      else prefix = '🧵 '

      return {
        index: number,
        body: chunk.body,
        prefix,
        text: `${prefix}${chunk.body}`,
        overLimit: chunk.overLimit || prefix.length + chunk.body.length > limit,
      }
    })
  }, [text, limit, numbering])

  const totalChars = useMemo(() => parts.reduce((sum, p) => sum + p.body.length, 0), [parts])
  const longest = useMemo(
    () => parts.reduce((max, p) => Math.max(max, p.text.length), 0),
    [parts],
  )

  const wholeThread = useMemo(() => parts.map((p) => p.text).join('\n\n'), [parts])

  const reset = () => {
    setText('')
    setLimit(280)
    setNumbering('slash')
  }

  return (
    <ToolShell
      inputTitle="Your long post"
      outputTitle="Thread"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <ToolTextArea
            id="ts-text"
            label="Text to split"
            value={text}
            onChange={setText}
            rows={14}
            placeholder="Paste a long-form post, an essay or a set of notes…"
            hint="Split on sentence boundaries first, then on words if a sentence is too long."
          />

          <div>
            <label className="label" htmlFor="ts-limit">
              Characters per post
            </label>
            <select
              id="ts-limit"
              className="select"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
            >
              {[140, 200, 250, 280, 500, 1000, 2000].map((n) => (
                <option key={n} value={n}>
                  {n} characters
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="label" id="ts-numbering-label">
              Numbering style
            </span>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="ts-numbering-label">
              {NUMBERING_OPTIONS.map((option) => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-center gap-2 border-2 border-ink px-3 py-1.5 text-sm font-medium ${
                    numbering === option.id ? 'bg-accent-yellow' : 'bg-card'
                  }`}
                >
                  <input
                    type="radio"
                    name="ts-numbering"
                    value={option.id}
                    checked={numbering === option.id}
                    onChange={() => setNumbering(option.id)}
                    className="h-4 w-4 accent-[#171717]"
                  />
                  <span className="font-mono">{option.example}</span>
                  <span className="text-xs text-ink-600">{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {parts.length === 0 ? (
            <EmptyState
              icon={<Split className="h-6 w-6" aria-hidden />}
              title="Nothing to split yet"
              description="Paste a long post and it will be cut into numbered parts that fit the limit."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Parts" value={parts.length} tone="yellow" />
                <StatBox label="Limit" value={limit} tone="blue" />
                <StatBox label="Longest" value={longest} tone="coral" />
                <StatBox label="Body characters" value={totalChars} tone="mint" />
              </StatRow>

              <LimitMeter label="Longest part" value={longest} limit={limit} />

              {parts.some((p) => p.overLimit) && (
                <div className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-sm">
                  <p className="font-display text-xs font-bold uppercase tracking-wide">
                    Over-limit warning
                  </p>
                  <p className="mt-1 text-ink-600">
                    Some parts could not be split cleanly — a single sentence was longer than{' '}
                    {limit} characters, or the numbering prefix pushed it over. Those parts were
                    broken on word boundaries and flagged.
                  </p>
                </div>
              )}

              <OutputHeading>Parts</OutputHeading>
              <ol className="flex flex-col gap-3">
                {parts.map((part) => {
                  const over = part.text.length - limit
                  return (
                    <li key={part.index} className="border-2 border-ink bg-card p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-xs font-bold uppercase tracking-widest">
                          Part {part.index}
                        </span>
                        <Tag tone={over > 0 ? 'coral' : 'mint'}>
                          {part.text.length} / {limit}
                        </Tag>
                        {over > 0 && (
                          <span className="text-[11px] font-bold">{over} over the limit</span>
                        )}
                        {part.overLimit && over <= 0 && (
                          <Tag tone="yellow">Split mid-sentence</Tag>
                        )}
                      </div>
                      <pre className="output-area mt-2 whitespace-pre-wrap break-words">
                        {part.text}
                      </pre>
                      <div className="mt-2">
                        <CopyButton value={part.text} label="Copy this part" size="sm" />
                      </div>
                    </li>
                  )
                })}
              </ol>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={wholeThread} label="Copy whole thread" size="sm" />
              </div>
              <p className="hint">
                {tool.name} numbers each part automatically. The prefix counts towards the limit.
              </p>
            </>
          )}
        </>
      }
    />
  )
}
