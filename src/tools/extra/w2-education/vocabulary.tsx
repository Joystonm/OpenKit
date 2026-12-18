import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { cardsToCsv, cardsToMarkdown, dedupeCards, parseVocabulary, sortCards } from './lib-cards'
import { DataTable, Note, Tag, TextAreaField } from './ui'

const SAMPLE = `photosynthesis - The process plants use to turn light into chemical energy
chlorophyll - The green pigment that absorbs light
mitochondria - The organelle where most ATP is made
ribosome - The structure where proteins are assembled
osmosis - The movement of water across a semi-permeable membrane
enzyme - A protein that speeds up a chemical reaction
genotype - The genetic makeup of an organism
phenotype - The observable traits of an organism`

type ExportFormat = 'csv' | 'markdown'

/**
 * Vocabulary flashcard sorter.
 *
 * Parses a pasted vocabulary list into term/definition pairs, spots
 * duplicated terms and reversed pairs, and exports the cards as CSV or
 * Markdown.
 */
export default function VocabularyFlashcardSorter({ tool }: ToolComponentProps) {
  const [text, setText] = useState(SAMPLE)
  const [format, setFormat] = useState<ExportFormat>('csv')
  const [alphabetical, setAlphabetical] = useState(true)
  const [removeDuplicates, setRemoveDuplicates] = useState(false)

  const result = useMemo(() => {
    const parsed = parseVocabulary(text)
    if (parsed.cards.length === 0) {
      return {
        ok: false as const,
        error: 'Add at least one term — write it as "term - definition" on each line.',
      }
    }

    const base = removeDuplicates ? dedupeCards(parsed.cards) : parsed.cards
    const cards = alphabetical ? sortCards(base) : base
    const removed = parsed.cards.length - base.length

    const csv = cardsToCsv(cards)
    const markdown = cardsToMarkdown(cards)
    const exportText = format === 'csv' ? csv : markdown

    return {
      ok: true as const,
      error: null,
      parsed,
      cards,
      removed,
      csv,
      markdown,
      exportText,
      filename: format === 'csv' ? 'flashcards.csv' : 'flashcards.md',
    }
  }, [text, format, alphabetical, removeDuplicates])

  const reset = () => {
    setText(SAMPLE)
    setFormat('csv')
    setAlphabetical(true)
    setRemoveDuplicates(false)
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Vocabulary"
        outputTitle={tool.name}
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <p className="hint">Fix the highlighted input and the cards will be rebuilt.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Vocabulary"
      outputTitle={tool.name}
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Vocabulary list"
            value={text}
            onChange={setText}
            rows={12}
            placeholder={'photosynthesis - The process plants use…'}
            hint="One per line. Separators: - , – , — , a colon, a tab, => or =."
          />

          <fieldset className="min-w-0 border-2 border-ink bg-card p-3">
            <legend className="px-2 font-display text-xs font-bold uppercase tracking-wider bg-accent-yellow">
              Options
            </legend>
            <div className="flex flex-col gap-2">
              <div>
                <span className="label" id="vocab-format-label">
                  Export format
                </span>
                <div className="flex flex-wrap gap-2" role="group" aria-labelledby="vocab-format-label">
                  {(['csv', 'markdown'] as ExportFormat[]).map((option) => {
                    const id = `vocab-format-${option}`
                    return (
                      <label
                        key={option}
                        htmlFor={id}
                        className={`cursor-pointer border-2 border-ink px-2 py-1 text-[13px] ${
                          format === option ? 'bg-accent-mint font-bold' : 'bg-paper'
                        }`}
                      >
                        <input
                          id={id}
                          type="radio"
                          name="vocab-format"
                          className="sr-only"
                          checked={format === option}
                          onChange={() => setFormat(option)}
                        />
                        {option === 'csv' ? 'CSV' : 'Markdown'}
                      </label>
                    )
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-[13px]" htmlFor="vocab-alpha">
                <input
                  id="vocab-alpha"
                  type="checkbox"
                  className="h-4 w-4"
                  checked={alphabetical}
                  onChange={(event) => setAlphabetical(event.target.checked)}
                />
                Sort alphabetically by term
              </label>

              <label className="flex items-center gap-2 text-[13px]" htmlFor="vocab-dedupe">
                <input
                  id="vocab-dedupe"
                  type="checkbox"
                  className="h-4 w-4"
                  checked={removeDuplicates}
                  onChange={(event) => setRemoveDuplicates(event.target.checked)}
                />
                Drop repeated terms from the export
              </label>
            </div>
          </fieldset>

          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Cards" value={result.cards.length} tone="yellow" />
            <StatBox
              label="Duplicate terms"
              value={result.parsed.duplicates.length}
              tone="coral"
              hint="appear more than once"
            />
            <StatBox
              label="Reversed pairs"
              value={result.parsed.reversed.length}
              tone="blue"
              hint="same definition, two terms"
            />
            <StatBox label="Unparsed lines" value={result.parsed.skipped.length} tone="mint" />
          </StatRow>

          {result.parsed.duplicates.length > 0 && (
            <Note tone="coral">
              Repeated term{result.parsed.duplicates.length === 1 ? '' : 's'}:{' '}
              {result.parsed.duplicates.map((duplicate) => duplicate.term).join(', ')}.
              {result.removed > 0
                ? ` ${result.removed} duplicate card${result.removed === 1 ? '' : 's'} ${result.removed === 1 ? 'is' : 'are'} hidden from the export.`
                : ' Tick “drop repeated terms” to remove them from the export.'}
            </Note>
          )}

          {result.parsed.reversed.length > 0 && (
            <Note tone="yellow">
              The same definition is attached to more than one term:{' '}
              {result.parsed.reversed
                .map((entry) => `${entry.terms.join(' / ')} (${entry.definition})`)
                .join('; ')}
              . One of them is probably wrong.
            </Note>
          )}

          {result.parsed.skipped.length > 0 && (
            <Note tone="blue">
              {result.parsed.skipped.length} line{result.parsed.skipped.length === 1 ? '' : 's'} could not be split
              into a term and a definition and {result.parsed.skipped.length === 1 ? 'was' : 'were'} skipped:{' '}
              {result.parsed.skipped.slice(0, 4).join(' · ')}
            </Note>
          )}

          <div>
            <h3 className="font-display text-sm font-bold">Cards</h3>
            <div className="mt-1">
              <DataTable
                head={['#', 'Term', 'Definition']}
                align={['right', 'left', 'left']}
                rows={result.cards.map((card, index) => [index + 1, card.term, card.definition])}
              />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold">
                {format === 'csv' ? 'CSV preview' : 'Markdown preview'}
              </h3>
              <Tag tone="yellow">{result.filename}</Tag>
            </div>
            <pre className="output-area mt-1 max-h-[280px] overflow-auto whitespace-pre-wrap break-words">
              {result.exportText}
            </pre>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.exportText} label="Copy cards" size="sm" />
            <DownloadButton
              value={result.exportText}
              filename={result.filename}
              mime={format === 'csv' ? 'text/csv;charset=utf-8' : 'text/markdown;charset=utf-8'}
              label="Download cards"
              size="sm"
            />
          </div>
        </div>
      }
    />
  )
}
