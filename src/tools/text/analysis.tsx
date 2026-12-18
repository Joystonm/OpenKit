import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  analyseReadability,
  countCharsNoSpaces,
  countCharsNoSpacesOrNewlines,
  readingTime,
  splitParagraphs,
  splitSentences,
  splitWords,
} from '@/utils/text'

/**
 * Analysis tools that share the same input surface: paste text, get numbers.
 * The component branches on `tool.id` so a single lazy chunk can serve
 * several catalogue entries.
 */
export default function TextAnalysisTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')

  const stats = useMemo(() => {
    const words = splitWords(text)
    const sentences = splitSentences(text)
    const paragraphs = splitParagraphs(text)
    return {
      words,
      sentences,
      paragraphs,
      characters: text.length,
      charactersNoSpaces: countCharsNoSpaces(text),
      charactersNoSpacesOrNewlines: countCharsNoSpacesOrNewlines(text),
      lines: text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length,
      readingTime: readingTime(words.length),
      whitespace: (text.match(/\s/g) ?? []).length,
    }
  }, [text])

  const readability = useMemo(() => analyseReadability(text), [text])

  const frequency = useMemo(() => {
    const counts = new Map<string, number>()
    for (const raw of stats.words) {
      const word = raw.toLowerCase()
      counts.set(word, (counts.get(word) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [stats.words])

  const duplicateWords = useMemo(() => {
    const seen = new Map<string, number>()
    for (const raw of stats.words) {
      const word = raw.toLowerCase()
      seen.set(word, (seen.get(word) ?? 0) + 1)
    }
    return [...seen.entries()].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1])
  }, [stats.words])

  const isPalindrome = useMemo(() => {
    const cleaned = text.toLowerCase().replace(/[^a-z0-9]/g, '')
    return cleaned.length > 0 && cleaned === [...cleaned].reverse().join('')
  }, [text])

  const commonLength = useMemo(() => {
    if (stats.words.length === 0) return 0
    return Math.round(
      (stats.words.reduce((total, w) => total + w.length, 0) / stats.words.length) * 100,
    ) / 100
  }, [stats.words])

  switch (tool.id) {
    case 'word-counter':
      return (
        <ToolShell
          inputTitle="Your text"
          outputTitle="Counts"
          input={
            <>
              <ToolTextArea
                value={text}
                onChange={setText}
                placeholder="Paste or type your text here…"
                rows={12}
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => setText('')}>
                  Clear
                </Button>
              </div>
            </>
          }
          output={
            <>
              <StatRow>
                <StatBox label="Words" value={stats.words.length} tone="yellow" />
                <StatBox label="Characters" value={stats.characters} tone="blue" />
                <StatBox label="No spaces" value={stats.charactersNoSpaces} tone="coral" />
                <StatBox label="Sentences" value={stats.sentences.length} tone="mint" />
                <StatBox label="Paragraphs" value={stats.paragraphs.length} />
                <StatBox label="Lines" value={stats.lines} />
                <StatBox label="Reading time" value={stats.readingTime} hint="at 225 wpm" />
                <StatBox label="Avg word length" value={`${commonLength} chars`} />
              </StatRow>
              <CopyButton
                value={[
                  `Words: ${stats.words.length}`,
                  `Characters: ${stats.characters}`,
                  `Characters (no spaces): ${stats.charactersNoSpaces}`,
                  `Sentences: ${stats.sentences.length}`,
                  `Paragraphs: ${stats.paragraphs.length}`,
                  `Lines: ${stats.lines}`,
                  `Reading time: ${stats.readingTime}`,
                ].join('\n')}
                label="Copy counts"
              />
            </>
          }
        />
      )

    case 'character-counter':
      return (
        <ToolShell
          inputTitle="Your text"
          outputTitle="Counts"
          input={
            <ToolTextArea
              value={text}
              onChange={setText}
              placeholder="Paste or type your text here…"
              rows={12}
            />
          }
          output={
            <>
              <StatRow>
                <StatBox label="Characters" value={stats.characters} tone="yellow" />
                <StatBox label="No spaces" value={stats.charactersNoSpaces} tone="blue" />
                <StatBox label="No spaces/newlines" value={stats.charactersNoSpacesOrNewlines} tone="coral" />
                <StatBox label="Whitespace" value={stats.whitespace} tone="mint" />
                <StatBox label="UTF-16 units" value={text.length} hint="JS string length" />
                <StatBox label="Code points" value={[...text].length} hint="Unicode aware" />
                <StatBox label="Bytes (UTF-8)" value={new TextEncoder().encode(text).length} />
                <StatBox label="Words" value={stats.words.length} />
              </StatRow>
            </>
          }
        />
      )

    case 'word-frequency-counter':
      return (
        <ToolShell
          inputTitle="Your text"
          outputTitle="Word frequency"
          input={
            <>
              <ToolTextArea
                value={text}
                onChange={setText}
                placeholder="Paste or type your text here…"
                rows={10}
              />
              <p className="hint">
                Words are lower-cased before counting. {frequency.length} unique word
                {frequency.length === 1 ? '' : 's'} found.
              </p>
            </>
          }
          output={
            <>
              <div className="max-h-[420px] overflow-auto">
                {frequency.length === 0 ? (
                  <p className="text-sm text-ink-400">No words yet.</p>
                ) : (
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b-2 border-ink text-left">
                        <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Word</th>
                        <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Count</th>
                        <th className="py-1.5 font-display text-xs uppercase tracking-wide">Share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {frequency.slice(0, 300).map(([word, count]) => (
                        <tr key={word} className="border-b border-ink-200">
                          <td className="py-1 pr-3 font-mono break-all">{word}</td>
                          <td className="py-1 pr-3 font-display font-bold">{count}</td>
                          <td className="py-1">
                            <div className="flex items-center gap-2">
                              <div className="h-2 min-w-[2px] bg-accent-blue" style={{ width: `${Math.max(2, (count / (frequency[0]?.[1] ?? 1)) * 100)}%` }} />
                              <span className="text-xs text-ink-400">
                                {((count / stats.words.length) * 100).toFixed(1)}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {frequency.length > 0 && (
                <CopyButton
                  value={frequency.map(([w, c]) => `${w}\t${c}`).join('\n')}
                  label="Copy as TSV"
                  size="sm"
                />
              )}
            </>
          }
        />
      )

    case 'readability-checker': {
      const report = [
        `Flesch Reading Ease: ${readability.fleschReadingEase} / 100`,
        `Flesch-Kincaid Grade: ${readability.fleschKincaidGrade}`,
        `Words: ${readability.words}`,
        `Sentences: ${readability.sentences}`,
        `Syllables: ${readability.syllables}`,
        `Average words per sentence: ${readability.averageWordsPerSentence}`,
        `Average syllables per word: ${readability.averageSyllablesPerWord}`,
        `Interpretation: ${readability.interpretation}`,
      ].join('\n')

      return (
        <ToolShell
          inputTitle="Your text"
          outputTitle="Readability"
          input={
            <ToolTextArea
              value={text}
              onChange={setText}
              placeholder="Paste an article or paragraph…"
              rows={12}
            />
          }
          output={
            <>
              <StatRow>
                <StatBox
                  label="Reading ease"
                  value={readability.fleschReadingEase}
                  tone="yellow"
                  hint="higher is easier"
                />
                <StatBox
                  label="Grade level"
                  value={readability.fleschKincaidGrade}
                  tone="blue"
                  hint="US school grade"
                />
                <StatBox label="Words" value={readability.words} tone="coral" />
                <StatBox label="Sentences" value={readability.sentences} tone="mint" />
              </StatRow>
              <p className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm font-medium">
                {readability.interpretation}
              </p>
              <CopyButton value={report} label="Copy report" size="sm" />
            </>
          }
        />
      )
    }

    case 'duplicate-word-finder':
      return (
        <ToolShell
          inputTitle="Your text"
          outputTitle="Repeated words"
          input={
            <>
              <ToolTextArea
                value={text}
                onChange={setText}
                placeholder="Paste or type your text here…"
                rows={12}
              />
              <p className="hint">
                {duplicateWords.length === 0
                  ? 'No repeated words detected yet.'
                  : `${duplicateWords.length} word${duplicateWords.length === 1 ? '' : 's'} appear more than once.`}
              </p>
            </>
          }
          output={
            <>
              {duplicateWords.length === 0 ? (
                <p className="text-sm text-ink-400">Nothing repeated yet.</p>
              ) : (
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-ink text-left">
                      <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Word</th>
                      <th className="py-1.5 font-display text-xs uppercase tracking-wide">Times</th>
                    </tr>
                  </thead>
                  <tbody>
                    {duplicateWords.map(([word, count]) => (
                      <tr key={word} className="border-b border-ink-200">
                        <td className="py-1 pr-3 font-mono break-all">{word}</td>
                        <td className="py-1 font-display font-bold">{count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {duplicateWords.length > 0 && (
                <CopyButton
                  value={duplicateWords.map(([w, c]) => `${w}\t${c}`).join('\n')}
                  label="Copy list"
                  size="sm"
                />
              )}
            </>
          }
        />
      )

    case 'palindrome-checker':
      return (
        <ToolShell
          inputTitle="Your text"
          outputTitle="Result"
          input={
            <ToolTextArea
              value={text}
              onChange={setText}
              placeholder="Type a word or phrase…"
              rows={6}
            />
          }
          output={
            <>
              <div
                className={`border-2 border-ink px-4 py-3 font-display text-lg font-bold ${
                  isPalindrome ? 'bg-accent-mint' : 'bg-accent-coral/40'
                }`}
              >
                {text.trim() === ''
                  ? 'Enter some text to check.'
                  : isPalindrome
                    ? 'Yes — this is a palindrome.'
                    : 'No — this is not a palindrome.'}
              </div>
              <p className="text-sm text-ink-600">
                Punctuation, spaces and letter case are ignored. Reversed:{' '}
                <span className="font-mono break-all">
                  {[...text.replace(/[^a-z0-9]/gi, '').toLowerCase()].reverse().join('')}
                </span>
              </p>
            </>
          }
        />
      )

    case 'text-statistics':
      return (
        <ToolShell
          inputTitle="Your text"
          outputTitle="Statistics"
          input={
            <ToolTextArea
              value={text}
              onChange={setText}
              placeholder="Paste or type your text here…"
              rows={12}
            />
          }
          output={
            <>
              <StatRow>
                <StatBox label="Characters" value={stats.characters} tone="yellow" />
                <StatBox label="Words" value={stats.words.length} tone="blue" />
                <StatBox label="Unique words" value={frequency.length} tone="coral" />
                <StatBox label="Sentences" value={stats.sentences.length} tone="mint" />
                <StatBox label="Paragraphs" value={stats.paragraphs.length} />
                <StatBox label="Lines" value={stats.lines} />
                <StatBox label="Reading time" value={stats.readingTime} />
                <StatBox label="UTF-8 bytes" value={new TextEncoder().encode(text).length} />
              </StatRow>
              <CopyButton
                value={[
                  `Characters: ${stats.characters}`,
                  `Words: ${stats.words.length}`,
                  `Unique words: ${frequency.length}`,
                  `Sentences: ${stats.sentences.length}`,
                  `Paragraphs: ${stats.paragraphs.length}`,
                  `Lines: ${stats.lines}`,
                  `Reading time: ${stats.readingTime}`,
                ].join('\n')}
                label="Copy statistics"
              />
            </>
          }
        />
      )

    default:
      return null
  }
}
