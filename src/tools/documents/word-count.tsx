import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  countCharsNoSpaces,
  countCharsNoSpacesOrNewlines,
  readingTime,
  splitParagraphs,
  splitSentences,
  splitWords,
} from '@/utils/text'
import { OptionSelect, ResetButton, TextFileDrop, useTextFile } from './shared'

/**
 * Document Word Count — counts words, characters, sentences and paragraphs in
 * an uploaded file or pasted text.
 */
export default function DocumentWordCountTool(_props: ToolComponentProps) {
  const { fileName, fileSize, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [wpm, setWpm] = useState('225')

  const stats = useMemo(() => {
    const words = splitWords(text)
    const sentences = splitSentences(text)
    const paragraphs = splitParagraphs(text)
    const lines = text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length

    const frequencies = new Map<string, number>()
    for (const word of words) {
      const key = word.toLowerCase()
      frequencies.set(key, (frequencies.get(key) ?? 0) + 1)
    }
    const common = [...frequencies.entries()]
      .filter(([word]) => word.length > 3)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)

    const longest = [...words].sort((a, b) => b.length - a.length).slice(0, 5)

    return {
      words: words.length,
      characters: text.length,
      charactersNoSpaces: countCharsNoSpaces(text),
      charactersNoSpacesOrNewlines: countCharsNoSpacesOrNewlines(text),
      sentences: sentences.length,
      paragraphs: paragraphs.length,
      lines,
      averageWordLength:
        words.length === 0
          ? 0
          : Math.round((words.reduce((total, word) => total + word.length, 0) / words.length) * 10) / 10,
      common,
      longest,
      readTime: readingTime(words.length, Math.max(50, Number(wpm) || 225)),
    }
  }, [text, wpm])

  const hasText = text.length > 0

  return (
    <ToolShell
      inputTitle="Document"
      outputTitle="Counts"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".txt,.md,.markdown,.csv,.json,text/plain"
            label="Drop a text or Markdown file here"
            hint="or click to browse — .txt, .md"
          />
          <ToolTextArea
            id="word-count-input"
            label="…or paste text"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Paste or type text to count…"
            hint="The counts update as you type."
          />
          <div className="flex flex-wrap items-end gap-3">
            <OptionSelect
              id="word-count-speed"
              label="Reading speed"
              value={wpm}
              onChange={setWpm}
              options={[
                { value: '150', label: 'Slow — 150 wpm' },
                { value: '225', label: 'Average — 225 wpm' },
                { value: '300', label: 'Fast — 300 wpm' },
              ]}
            />
            <ResetButton onClick={reset} />
          </div>
          {fileName && (
            <p className="hint">
              {fileName} · {(fileSize / 1024).toFixed(1)} KB
            </p>
          )}
          {error && <p className="hint text-coral">{error}</p>}
        </>
      }
      output={
        hasText ? (
          <>
            <StatRow>
              <StatBox label="Words" value={stats.words.toLocaleString()} tone="yellow" />
              <StatBox
                label="Characters"
                value={stats.characters.toLocaleString()}
                tone="blue"
                hint={`${stats.charactersNoSpaces.toLocaleString()} without spaces`}
              />
              <StatBox
                label="Sentences"
                value={stats.sentences.toLocaleString()}
                tone="coral"
                hint={`${stats.paragraphs.toLocaleString()} paragraphs`}
              />
              <StatBox
                label="Reading time"
                value={stats.readTime}
                tone="mint"
                hint={`${stats.lines.toLocaleString()} lines`}
              />
            </StatRow>

            <StatRow>
              <StatBox
                label="Words without spaces"
                value={stats.charactersNoSpacesOrNewlines.toLocaleString()}
                tone="neutral"
              />
              <StatBox
                label="Average word length"
                value={`${stats.averageWordLength} chars`}
                tone="neutral"
              />
              <StatBox
                label="Characters per sentence"
                value={
                  stats.sentences === 0
                    ? '—'
                    : Math.round((stats.characters / stats.sentences) * 10) / 10
                }
                tone="neutral"
              />
              <StatBox
                label="Characters per word"
                value={
                  stats.words === 0 ? '—' : Math.round((stats.characters / stats.words) * 10) / 10
                }
                tone="neutral"
              />
            </StatRow>

            {stats.common.length > 0 && (
              <section className="min-w-0">
                <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Most common words
                </h3>
                <div className="flex flex-wrap gap-2">
                  {stats.common.map(([word, count]) => (
                    <span key={word} className="chip chip-blue">
                      {word} · {count}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {stats.longest.length > 0 && (
              <section className="min-w-0">
                <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Longest words
                </h3>
                <div className="flex flex-wrap gap-2">
                  {stats.longest.map((word, index) => (
                    <span key={`${word}-${index}`} className="chip chip-coral">
                      {word} · {word.length}
                    </span>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <EmptyState
            title="Nothing to count"
            description="Drop a document on the left or paste some text to see the counts."
          />
        )
      }
    />
  )
}
