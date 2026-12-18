import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { splitWords } from '@/utils/text'
import { Field, SubHead } from './shared'

/**
 * Keyword density checker.
 *
 * Counts 1-, 2- and 3-gram phrases and reports their share of the text.
 * Density is NOT a ranking factor — this is a writing aid for spotting
 * repetitive phrasing, which the tool says plainly in the output panel.
 */

interface Phrase {
  phrase: string
  count: number
  density: number
}

type Gram = 1 | 2 | 3

const WORD_LIMIT = 4.0
const PHRASE_LIMITS: Record<Gram, number> = { 1: 4.0, 2: 3.0, 3: 2.0 }

function normalise(word: string): string {
  return word.toLowerCase()
}

function buildPhrases(words: string[], gram: Gram): Phrase[] {
  const counts = new Map<string, number>()
  const total = Math.max(0, words.length - gram + 1)
  if (total === 0) return []

  for (let i = 0; i + gram <= words.length; i += 1) {
    const key = words.slice(i, i + gram).map(normalise).join(' ')
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  return [...counts.entries()]
    .map(([phrase, count]) => ({
      phrase,
      count,
      density: (count / total) * 100,
    }))
    .sort((a, b) => b.count - a.count || a.phrase.localeCompare(b.phrase))
}

export default function KeywordDensityTool(_props: ToolComponentProps) {
  const id = useId()
  const [text, setText] = useState('')
  const [gram, setGram] = useState<Gram>(1)

  const words = useMemo(() => splitWords(text), [text])
  const lowerWords = useMemo(() => words.map(normalise), [words])

  const unigrams = useMemo(() => buildPhrases(lowerWords, 1), [lowerWords])
  const bigrams = useMemo(() => buildPhrases(lowerWords, 2), [lowerWords])
  const trigrams = useMemo(() => buildPhrases(lowerWords, 3), [lowerWords])

  const phrases = gram === 1 ? unigrams : gram === 2 ? bigrams : trigrams
  const limit = gram === 1 ? WORD_LIMIT : PHRASE_LIMITS[gram]

  const uniqueWords = useMemo(() => new Set(lowerWords).size, [lowerWords])
  const uniquePhrases = useMemo(
    () => new Set(bigrams.map((p) => p.phrase)).size,
    [bigrams],
  )

  const overOptimised = useMemo(
    () => phrases.filter((p) => p.density > limit),
    [phrases, limit],
  )

  const report = useMemo(() => {
    const lines: string[] = []
    lines.push('KEYWORD DENSITY REPORT')
    lines.push('')
    lines.push(`Total words: ${words.length}`)
    lines.push(`Unique words: ${uniqueWords}`)
    lines.push(`Unique 2-word phrases: ${uniquePhrases}`)
    lines.push('')
    lines.push('NOTE: keyword density is NOT a ranking factor.')
    lines.push('This report is a writing aid for spotting repetitive phrasing.')
    lines.push('')
    lines.push(`1-WORD PHRASES (limit ${WORD_LIMIT}%)`)
    for (const p of unigrams.slice(0, 40)) {
      lines.push(`${p.phrase}\t${p.count}\t${p.density.toFixed(2)}%`)
    }
    lines.push('')
    lines.push(`2-WORD PHRASES (limit ${PHRASE_LIMITS[2]}%)`)
    for (const p of bigrams.slice(0, 40)) {
      lines.push(`${p.phrase}\t${p.count}\t${p.density.toFixed(2)}%`)
    }
    lines.push('')
    lines.push(`3-WORD PHRASES (limit ${PHRASE_LIMITS[3]}%)`)
    for (const p of trigrams.slice(0, 40)) {
      lines.push(`${p.phrase}\t${p.count}\t${p.density.toFixed(2)}%`)
    }
    return lines.join('\n')
  }, [words.length, uniqueWords, uniquePhrases, unigrams, bigrams, trigrams])

  const maxCount = phrases[0]?.count ?? 0

  return (
    <ToolShell
      inputTitle="Your content"
      outputTitle="Density report"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Content to analyse"
            htmlFor={`${id}-content`}
            hint="Paste an article, a landing page, or any block of copy."
          >
            <ToolTextArea
              id={`${id}-content`}
              value={text}
              onChange={setText}
              placeholder="Paste an article or a landing page…"
              rows={14}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setText('')}>
              Clear
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Total words" value={words.length} tone="yellow" />
            <StatBox label="Unique words" value={uniqueWords} tone="blue" />
            <StatBox label="Unique 2-word phrases" value={uniquePhrases} tone="coral" />
            <StatBox label="Over-repeated" value={overOptimised.length} tone="mint" hint={`above ${limit}%`} />
          </StatRow>

          <div className="border-2 border-ink bg-accent-blue/20 px-3 py-2 text-sm">
            <strong>Keyword density is not a ranking factor.</strong> Search engines do not use it.
            Use this report as a writing aid to spot repetitive phrasing, then vary your wording.
          </div>

          <div className="flex flex-wrap gap-2">
            {([1, 2, 3] as Gram[]).map((g) => (
              <Button
                key={g}
                variant={gram === g ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setGram(g)}
              >
                {g}-word phrases
              </Button>
            ))}
          </div>

          {phrases.length === 0 ? (
            <p className="text-sm text-ink-400">
              {words.length === 0
                ? 'Paste some content to see phrase frequencies.'
                : `Not enough words for ${gram}-word phrases — paste a longer piece of text.`}
            </p>
          ) : (
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-ink text-left">
                    <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Phrase</th>
                    <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Count</th>
                    <th className="py-1.5 font-display text-xs uppercase tracking-wide">Density</th>
                  </tr>
                </thead>
                <tbody>
                  {phrases.slice(0, 200).map((p) => {
                    const over = p.density > limit
                    return (
                      <tr
                        key={p.phrase}
                        className={`border-b border-ink-200 ${over ? 'bg-accent-yellow/40' : ''}`}
                      >
                        <td className="py-1 pr-3 font-mono break-all">{p.phrase}</td>
                        <td className="py-1 pr-3 font-display font-bold">{p.count}</td>
                        <td className="py-1">
                          <div className="flex items-center gap-2">
                            <div
                              className="h-2 min-w-[2px] bg-accent-blue"
                              style={{ width: `${Math.max(2, (p.count / maxCount) * 100)}%` }}
                            />
                            <span className="whitespace-nowrap text-xs text-ink-600">
                              {p.density.toFixed(2)}%
                              {over && <strong> · high</strong>}
                            </span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {overOptimised.length > 0 && (
            <div className="border-2 border-ink bg-paper p-3">
              <SubHead className="mb-2">Possibly over-repeated</SubHead>
              <ul className="flex flex-col gap-1 text-sm">
                {overOptimised.slice(0, 12).map((p) => (
                  <li key={p.phrase}>
                    <span className="font-mono">{p.phrase}</span> — {p.density.toFixed(2)}% (limit{' '}
                    {limit}%)
                  </li>
                ))}
              </ul>
            </div>
          )}

          <CopyButton value={report} label="Copy report" size="sm" disabled={words.length === 0} />
        </>
      }
    />
  )
}
