import { useMemo, useState } from 'react'
import { unparse } from 'papaparse'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Field, SelectField, SubHead, TextAreaField } from './ui'
import {
  buildFlashcards,
  buildPrintableHtml,
  buildQuiz,
  type Flashcard,
  type QuizQuestion,
} from './cards-utils'

const SAMPLE_NOTES = `Cell Biology

• The cell membrane controls what enters and leaves the cell
• Mitochondria produce ATP through cellular respiration
• The nucleus stores the cell's genetic material as DNA

Photosynthesis
Photosynthesis converts light energy into chemical energy stored in glucose
Chlorophyll absorbs light mainly in the blue and red parts of the spectrum`

function CardList({ cards, showAnswers }: { cards: Flashcard[]; showAnswers: boolean }) {
  if (cards.length === 0) {
    return (
      <p className="text-sm text-ink-400">
        No cards yet. Paste some notes on the left — one card is made per useful statement.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {cards.map((card) => (
        <div key={card.id} className="border-2 border-ink bg-card p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`chip ${card.kind === 'cloze' ? 'chip-blue' : 'chip-mint'}`}>
              {card.kind === 'cloze' ? 'Cloze' : 'Q&A'}
            </span>
            <span className="font-mono text-[11px] text-ink-400">#{card.id}</span>
            {card.section && <span className="chip">{card.section}</span>}
          </div>
          <p className="mt-2 text-sm font-medium">{card.question}</p>
          {showAnswers && (
            <p className="mt-1 text-sm">
              <span className="font-display text-xs font-bold uppercase tracking-wide text-ink-600">
                Answer:{' '}
              </span>
              {card.answer}
            </p>
          )}
        </div>
      ))}
    </div>
  )
}

function FlashcardGenerator(_props: ToolComponentProps) {
  const [notes, setNotes] = useState(SAMPLE_NOTES)
  const [includeCloze, setIncludeCloze] = useState(true)
  const [includeQa, setIncludeQa] = useState(true)
  const [limit, setLimit] = useState('20')
  const [showAnswers, setShowAnswers] = useState(true)

  const cards = useMemo(() => {
    if (notes.trim() === '') return []
    const max = Number(limit)
    return buildFlashcards(notes, {
      includeCloze,
      includeQa,
      limit: Number.isFinite(max) && max > 0 ? max : 50,
    })
  }, [notes, includeCloze, includeQa, limit])

  const clozeCount = cards.filter((card) => card.kind === 'cloze').length
  const qaCount = cards.length - clozeCount

  const csv = useMemo(
    () =>
      unparse(
        {
          fields: ['id', 'type', 'section', 'question', 'answer', 'source'],
          data: cards.map((card) => [
            card.id,
            card.kind,
            card.section,
            card.question,
            card.answer,
            card.source,
          ]),
        },
        { quotes: true },
      ),
    [cards],
  )

  const json = useMemo(
    () =>
      JSON.stringify(
        cards.map((card) => ({
          id: card.id,
          type: card.kind,
          section: card.section,
          question: card.question,
          answer: card.answer,
          source: card.source,
        })),
        null,
        2,
      ),
    [cards],
  )

  const printable = useMemo(() => buildPrintableHtml('Flashcards', cards), [cards])

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .edu-print-area, .edu-print-area * { visibility: visible !important; }
          .edu-print-area { position: absolute; left: 0; top: 0; width: 100%; }
        }
      `}</style>
      <ToolShell
        inputTitle="Your notes"
        outputTitle="Flashcards"
        inputAccent="yellow"
        outputAccent="blue"
        input={
          <>
            <TextAreaField
              label="Notes or topic list"
              value={notes}
              onChange={setNotes}
              rows={14}
              placeholder="Paste notes. Use headings and bullet points for the best results."
              hint="Headings start a section, bullets become individual cards."
            />
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={includeCloze}
                  onChange={(event) => setIncludeCloze(event.target.checked)}
                />
                Cloze cards (blank out a key term)
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={includeQa}
                  onChange={(event) => setIncludeQa(event.target.checked)}
                />
                Q&amp;A cards (definition sentences)
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field
                label="Maximum cards"
                value={limit}
                onChange={setLimit}
                type="number"
                min={1}
                max={200}
              />
              <label className="mt-6 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={showAnswers}
                  onChange={(event) => setShowAnswers(event.target.checked)}
                />
                Show answers on screen
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setNotes(SAMPLE_NOTES)}>
                Load example
              </Button>
              <Button variant="default" onClick={() => setNotes('')}>
                Clear notes
              </Button>
            </div>
          </>
        }
        output={
          <>
            <StatRow>
              <StatBox label="Cards" value={cards.length} tone="yellow" />
              <StatBox label="Cloze cards" value={clozeCount} tone="blue" />
              <StatBox label="Q&A cards" value={qaCount} tone="mint" />
              <StatBox label="Sections" value={new Set(cards.map((card) => card.section)).size} />
            </StatRow>

            <CardList cards={cards} showAnswers={showAnswers} />

            <div className="flex flex-wrap gap-2">
              <CopyButton value={json} label="Copy JSON" size="sm" />
              <DownloadButton value={csv} filename="flashcards.csv" mime="text/csv;charset=utf-8" label="CSV" size="sm" />
              <DownloadButton value={json} filename="flashcards.json" mime="application/json;charset=utf-8" label="JSON" size="sm" />
              <DownloadButton
                value={printable}
                filename="flashcards.html"
                mime="text/html;charset=utf-8"
                label="Printable HTML"
                size="sm"
              />
              <Button variant="primary" size="sm" onClick={() => window.print()}>
                Print
              </Button>
            </div>

            <div className="edu-print-area">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {cards.map((card, index) => (
                  <div key={card.id} className="border-2 border-ink bg-card p-3">
                    <div className="font-mono text-[11px] text-ink-400">#{index + 1}</div>
                    <p className="mt-1 text-sm">{card.question}</p>
                    {showAnswers && <p className="mt-1 text-sm">Answer: {card.answer}</p>}
                  </div>
                ))}
              </div>
            </div>
          </>
        }
      />
    </>
  )
}

function QuizGenerator(_props: ToolComponentProps) {
  const [notes, setNotes] = useState(SAMPLE_NOTES)
  const [count, setCount] = useState('6')
  const [optionCount, setOptionCount] = useState('4')
  const [seed, setSeed] = useState('12345')
  const [selected, setSelected] = useState<Record<number, number>>({})
  const [checked, setChecked] = useState(false)

  const questions: QuizQuestion[] = useMemo(() => {
    if (notes.trim() === '') return []
    const howMany = Number(count)
    const options = Number(optionCount)
    const shuffleSeed = Number(seed)
    return buildQuiz(notes, {
      count: Number.isFinite(howMany) && howMany > 0 ? howMany : 10,
      options: Number.isFinite(options) && options > 1 ? options : 4,
      seed: Number.isFinite(shuffleSeed) ? shuffleSeed : 1,
    })
  }, [notes, count, optionCount, seed])

  const score = useMemo(
    () => questions.filter((question) => selected[question.id] === question.correctIndex).length,
    [questions, selected],
  )

  const answerKey = useMemo(
    () =>
      questions
        .map((question) => `${question.id}. ${question.options[question.correctIndex]}`)
        .join('\n'),
    [questions],
  )

  const csv = useMemo(
    () =>
      unparse(
        {
          fields: ['id', 'question', 'correct_answer', 'options'],
          data: questions.map((question) => [
            question.id,
            question.question,
            question.options[question.correctIndex],
            question.options.join(' | '),
          ]),
        },
        { quotes: true },
      ),
    [questions],
  )

  return (
    <ToolShell
      inputTitle="Source text"
      outputTitle="Quiz"
      inputAccent="yellow"
      outputAccent="coral"
      input={
        <>
          <TextAreaField
            label="Text to build questions from"
            value={notes}
            onChange={(value) => {
              setNotes(value)
              setSelected({})
              setChecked(false)
            }}
            rows={14}
            placeholder="Paste lecture notes, a reading or a chapter summary."
            hint="Each statement becomes one question with a blanked key term."
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field
              label="Number of questions"
              value={count}
              onChange={(value) => {
                setCount(value)
                setChecked(false)
              }}
              type="number"
              min={1}
              max={50}
            />
            <SelectField
              label="Options per question"
              value={optionCount}
              onChange={(value) => {
                setOptionCount(value)
                setChecked(false)
              }}
              options={[
                { value: '2', label: '2 options' },
                { value: '3', label: '3 options' },
                { value: '4', label: '4 options' },
                { value: '5', label: '5 options' },
              ]}
            />
            <Field
              label="Shuffle seed"
              value={seed}
              onChange={(value) => {
                setSeed(value)
                setChecked(false)
              }}
              type="number"
              hint="Change it to reshuffle the options."
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setSeed(String(Math.floor(Math.random() * 100000)))
                setSelected({})
                setChecked(false)
              }}
            >
              Shuffle questions
            </Button>
            <Button
              variant="default"
              onClick={() => {
                setNotes('')
                setSelected({})
                setChecked(false)
              }}
            >
              Clear text
            </Button>
          </div>
        </>
      }
      output={
        <>
          {questions.length === 0 ? (
            <p className="text-sm text-ink-400">
              No questions yet. Paste some text with at least a few clear statements.
            </p>
          ) : (
            <>
              <StatRow>
                <StatBox label="Questions" value={questions.length} tone="yellow" />
                <StatBox label="Options each" value={questions[0]?.options.length ?? 0} tone="blue" />
                <StatBox
                  label="Answered"
                  value={Object.keys(selected).filter((key) => selected[Number(key)] !== undefined).length}
                  tone="coral"
                />
                <StatBox
                  label="Score"
                  value={checked ? `${score}/${questions.length}` : '—'}
                  tone="mint"
                  hint={checked ? `${Math.round((score / questions.length) * 100)}%` : 'Check your answers'}
                />
              </StatRow>

              <div className="flex flex-col gap-3">
                {questions.map((question) => (
                  <fieldset key={question.id} className="border-2 border-ink bg-card p-3">
                    <legend className="px-1 font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                      Question {question.id}
                    </legend>
                    <p className="mb-2 text-sm font-medium">{question.question}</p>
                    <div className="flex flex-col gap-1">
                      {question.options.map((option, index) => {
                        const chosen = selected[question.id] === index
                        const correct = index === question.correctIndex
                        const stateClass = checked
                          ? correct
                            ? 'border-accent-mint bg-accent-mint/30'
                            : chosen
                              ? 'border-accent-coral bg-accent-coral/20'
                              : ''
                          : chosen
                            ? 'border-accent-blue bg-accent-blue/20'
                            : ''
                        return (
                          <label
                            key={`${question.id}-${index}`}
                            className={`flex cursor-pointer items-center gap-2 border-2 border-ink-200 px-2 py-1.5 text-sm ${stateClass}`}
                          >
                            <input
                              type="radio"
                              name={`question-${question.id}`}
                              checked={chosen}
                              onChange={() => {
                                setSelected((previous) => ({ ...previous, [question.id]: index }))
                                setChecked(false)
                              }}
                            />
                            <span>{option}</span>
                            {checked && correct && (
                              <span className="ml-auto font-display text-[11px] font-bold uppercase tracking-wide">
                                Correct
                              </span>
                            )}
                            {checked && chosen && !correct && (
                              <span className="ml-auto font-display text-[11px] font-bold uppercase tracking-wide">
                                Your pick
                              </span>
                            )}
                          </label>
                        )
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => setChecked(true)} disabled={questions.length === 0}>
                  Check answers
                </Button>
                <Button variant="default" onClick={() => setSelected({})}>
                  Clear answers
                </Button>
                <CopyButton value={answerKey} label="Copy answer key" size="sm" />
                <DownloadButton value={csv} filename="quiz.csv" mime="text/csv;charset=utf-8" label="CSV" size="sm" />
              </div>

              <div className="border-2 border-ink bg-card p-4">
                <SubHead>Answer key</SubHead>
                <pre className="mt-2 whitespace-pre-wrap font-mono text-[13px]">{answerKey}</pre>
              </div>
            </>
          )}
        </>
      }
    />
  )
}

export default function EducationCardsTool({ tool }: ToolComponentProps) {
  if (tool.id === 'quiz-generator') {
    return <QuizGenerator tool={tool} />
  }
  return <FlashcardGenerator tool={tool} />
}
