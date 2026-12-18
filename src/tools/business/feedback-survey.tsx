import { useMemo, useRef, useState } from 'react'
import { Download, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadText } from '@/utils/download'

type QuestionType = 'rating' | 'nps' | 'multiple-choice' | 'free-text' | 'yes-no'

const QUESTION_TYPES: Array<{ id: QuestionType; label: string; hint: string }> = [
  { id: 'rating', label: 'Rating (1–5)', hint: 'A five point scale.' },
  { id: 'nps', label: 'NPS (0–10)', hint: '“How likely are you to recommend us?”' },
  {
    id: 'multiple-choice',
    label: 'Multiple choice',
    hint: 'One option from a list — edit the options below.',
  },
  { id: 'free-text', label: 'Free text', hint: 'An open-ended answer.' },
  { id: 'yes-no', label: 'Yes / No', hint: 'A binary answer.' },
]

interface Question {
  id: string
  text: string
  type: QuestionType
  required: boolean
  options: string[]
}

function suggestedQuestions(): Question[] {
  return [
    {
      id: 'suggested-1',
      text: 'How satisfied are you with our product overall?',
      type: 'rating',
      required: true,
      options: [],
    },
    {
      id: 'suggested-2',
      text: 'How likely are you to recommend us to a friend or colleague?',
      type: 'nps',
      required: true,
      options: [],
    },
    {
      id: 'suggested-3',
      text: 'Which feature do you use most often?',
      type: 'multiple-choice',
      required: false,
      options: ['Reporting', 'Automation', 'Collaboration', 'Integrations', 'Something else'],
    },
    {
      id: 'suggested-4',
      text: 'How did you first hear about us?',
      type: 'multiple-choice',
      required: false,
      options: ['A colleague', 'Search', 'Social media', 'An event', 'An advertisement'],
    },
    {
      id: 'suggested-5',
      text: 'What is the one thing we could do better?',
      type: 'free-text',
      required: false,
      options: [],
    },
    {
      id: 'suggested-6',
      text: 'Have you had any support issues in the last 30 days?',
      type: 'yes-no',
      required: false,
      options: [],
    },
  ]
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

function typeLabel(type: QuestionType): string {
  return QUESTION_TYPES.find((entry) => entry.id === type)?.label ?? type
}

export default function CustomerFeedbackSurveyTool({ tool }: ToolComponentProps) {
  void tool

  const counter = useRef(100)
  const nextId = () => {
    counter.current += 1
    return `question-${counter.current}`
  }

  const [questions, setQuestions] = useState<Question[]>(suggestedQuestions)
  const [error, setError] = useState<string | null>(null)

  const textVersion = useMemo(() => {
    try {
      const lines: string[] = ['Customer feedback survey', '']
      questions.forEach((question, index) => {
        const marker = question.required ? ' *required' : ''
        lines.push(`${index + 1}. ${question.text || '(untitled question)'}${marker}`)
        lines.push(`   Type: ${typeLabel(question.type)}`)
        if (question.type === 'rating') {
          lines.push('   1  2  3  4  5')
        } else if (question.type === 'nps') {
          lines.push('   0  1  2  3  4  5  6  7  8  9  10')
        } else if (question.type === 'yes-no') {
          lines.push('   Yes  /  No')
        } else if (question.type === 'multiple-choice') {
          const options = question.options.filter((option) => option.trim())
          if (options.length === 0) {
            lines.push('   (no options set)')
          } else {
            options.forEach((option) => lines.push(`   - ${option.trim()}`))
          }
        } else {
          lines.push('   [free text answer]')
        }
        lines.push('')
      })
      lines.push('* required')
      return lines.join('\n')
    } catch (caught) {
      return ''
    }
  }, [questions])

  const csvVersion = useMemo(() => {
    try {
      const rows: string[][] = [
        ['order', 'question', 'type', 'required', 'options'],
        ...questions.map((question, index) => [
          String(index + 1),
          question.text,
          question.type,
          question.required ? 'yes' : 'no',
          question.options
            .map((option) => option.trim())
            .filter(Boolean)
            .join(' | '),
        ]),
      ]
      return rows.map((row) => row.map(csvEscape).join(',')).join('\r\n')
    } catch (caught) {
      return ''
    }
  }, [questions])

  const updateQuestion = (id: string, patch: Partial<Omit<Question, 'id'>>) => {
    setQuestions((current) =>
      current.map((question) =>
        question.id === id ? { ...question, ...patch } : question,
      ),
    )
  }

  const updateOption = (id: string, index: number, value: string) => {
    setQuestions((current) =>
      current.map((question) => {
        if (question.id !== id) return question
        const options = [...question.options]
        options[index] = value
        return { ...question, options }
      }),
    )
  }

  const removeOption = (id: string, index: number) => {
    setQuestions((current) =>
      current.map((question) => {
        if (question.id !== id) return question
        return {
          ...question,
          options: question.options.filter((_, position) => position !== index),
        }
      }),
    )
  }

  const removeQuestion = (id: string) => {
    setQuestions((current) => current.filter((question) => question.id !== id))
  }

  const addQuestion = () => {
    setQuestions((current) => [
      ...current,
      { id: nextId(), text: '', type: 'free-text', required: false, options: [] },
    ])
  }

  const reset = () => {
    counter.current = 100
    setQuestions(suggestedQuestions())
    setError(null)
  }

  const download = (content: string, filename: string, mime: string) => {
    try {
      setError(null)
      downloadText(content, filename, mime)
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'The survey could not be downloaded.',
      )
    }
  }

  return (
    <ToolShell
      inputTitle="Questions"
      outputTitle="Shareable survey"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          {error && (
            <ErrorState title="Export failed" message={error} onRetry={reset} />
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-4 w-4" aria-hidden />}
              onClick={addQuestion}
            >
              Add question
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setQuestions(suggestedQuestions())}>
              Load suggested set
            </Button>
            <Button variant="ghost" size="sm" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              Reset
            </Button>
          </div>

          {questions.length === 0 ? (
            <p className="text-sm text-ink-400">
              No questions yet. Add one, or load the suggested set.
            </p>
          ) : (
            questions.map((question, index) => (
              <fieldset key={question.id} className="min-w-0 border-2 border-ink-200 p-3">
                <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
                  Question {index + 1}
                </legend>

                <div className="min-w-0">
                  <label className="label" htmlFor={`${question.id}-text`}>
                    Question text
                  </label>
                  <input
                    id={`${question.id}-text`}
                    className="input"
                    value={question.text}
                    onChange={(e) => updateQuestion(question.id, { text: e.target.value })}
                    placeholder="What would you like to ask?"
                  />
                </div>

                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="min-w-0">
                    <label className="label" htmlFor={`${question.id}-type`}>
                      Answer type
                    </label>
                    <select
                      id={`${question.id}-type`}
                      className="select"
                      value={question.type}
                      onChange={(e) =>
                        updateQuestion(question.id, { type: e.target.value as QuestionType })
                      }
                    >
                      {QUESTION_TYPES.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end gap-2">
                    <label className="flex items-center gap-2 pb-2 text-sm">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-black"
                        checked={question.required}
                        onChange={(e) =>
                          updateQuestion(question.id, { required: e.target.checked })
                        }
                      />
                      Required
                    </label>
                    <IconButton
                      label={`Remove question ${index + 1}`}
                      variant="danger"
                      onClick={() => removeQuestion(question.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </IconButton>
                  </div>
                </div>

                <p className="hint mt-1">
                  {QUESTION_TYPES.find((entry) => entry.id === question.type)?.hint}
                </p>

                {question.type === 'multiple-choice' && (
                  <div className="mt-2 flex flex-col gap-2">
                    <div className="label">Options</div>
                    {question.options.length === 0 && (
                      <p className="hint">No options yet — add the first one below.</p>
                    )}
                    {question.options.map((option, optionIndex) => (
                      <div
                        key={`${question.id}-option-${optionIndex}`}
                        className="flex flex-wrap items-end gap-2"
                      >
                        <div className="min-w-[140px] flex-1">
                          <label
                            className="label"
                            htmlFor={`${question.id}-option-${optionIndex}`}
                          >
                            Option {optionIndex + 1}
                          </label>
                          <input
                            id={`${question.id}-option-${optionIndex}`}
                            className="input"
                            value={option}
                            onChange={(e) =>
                              updateOption(question.id, optionIndex, e.target.value)
                            }
                            placeholder="An answer option"
                          />
                        </div>
                        <IconButton
                          label={`Remove option ${optionIndex + 1}`}
                          variant="danger"
                          onClick={() => removeOption(question.id, optionIndex)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </IconButton>
                      </div>
                    ))}
                    <div>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Plus className="h-4 w-4" aria-hidden />}
                        onClick={() =>
                          updateQuestion(question.id, {
                            options: [...question.options, ''],
                          })
                        }
                      >
                        Add option
                      </Button>
                    </div>
                  </div>
                )}
              </fieldset>
            ))
          )}
        </>
      }
      output={
        <>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={textVersion} label="Copy survey text" size="sm" />
            <CopyButton value={csvVersion} label="Copy CSV" size="sm" />
            <Button
              size="sm"
              variant="secondary"
              icon={<Download className="h-4 w-4" aria-hidden />}
              onClick={() =>
                download(textVersion, 'feedback-survey.txt', 'text/plain;charset=utf-8')
              }
            >
              Download .txt
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Download className="h-4 w-4" aria-hidden />}
              onClick={() =>
                download(csvVersion, 'feedback-survey.csv', 'text/csv;charset=utf-8')
              }
            >
              Download .csv
            </Button>
          </div>

          <div className="min-w-0">
            <div className="label">Shareable text version</div>
            <pre className="output-area max-h-[420px] overflow-auto whitespace-pre-wrap break-words">
              {textVersion || 'Add a question to build your survey.'}
            </pre>
          </div>

          <div className="min-w-0">
            <div className="label">CSV version</div>
            <pre className="code-area max-h-[260px] overflow-auto whitespace-pre-wrap break-words">
              {csvVersion || 'Add a question to build your CSV.'}
            </pre>
            <p className="hint mt-1">
              RFC 4180 quoting: fields containing a comma, a quote or a newline are wrapped in
              double quotes and inner quotes are doubled.
            </p>
          </div>
        </>
      }
    />
  )
}
