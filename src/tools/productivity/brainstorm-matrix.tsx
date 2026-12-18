import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { TextField } from './ui'
import { buildBrainstormMatrix, extractKeywords } from './templates'

interface Note {
  id: string
  text: string
}

const STORAGE_KEY = 'openkit.brainstorm-matrix'

/** Quadrant order: top-left, top-right, bottom-left, bottom-right. */
const CELL_KEYS = ['known-low', 'known-high', 'ideas-low', 'ideas-high'] as const
type CellKey = (typeof CELL_KEYS)[number]

let idCounter = 0
function makeId(): string {
  idCounter += 1
  return `note-${Date.now()}-${idCounter}`
}

function readNotes(): Record<CellKey, Note[]> {
  const empty: Record<CellKey, Note[]> = {
    'known-low': [],
    'known-high': [],
    'ideas-low': [],
    'ideas-high': [],
  }
  if (typeof window === 'undefined') return empty
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty
    const parsed = JSON.parse(raw) as Partial<Record<CellKey, Note[]>>
    for (const key of CELL_KEYS) {
      if (!Array.isArray(parsed[key])) parsed[key] = []
    }
    return parsed as Record<CellKey, Note[]>
  } catch {
    return empty
  }
}

function writeNotes(notes: Record<CellKey, Note[]>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes))
  } catch {
    // Ignore — the tool still works in memory.
  }
}

/**
 * A 2×2 brainstorming grid: known facts versus new ideas, low versus high
 * impact. The prompts are derived from the topic's keywords, and the user can
 * add their own notes to any quadrant.
 */
export default function BrainstormMatrixTool(_props: ToolComponentProps) {
  const [topic, setTopic] = useState('')
  const [notes, setNotes] = useState<Record<CellKey, Note[]>>(readNotes)
  const [drafts, setDrafts] = useState<Record<CellKey, string>>({
    'known-low': '',
    'known-high': '',
    'ideas-low': '',
    'ideas-high': '',
  })
  const [error, setError] = useState<string | null>(null)

  const keywords = useMemo(() => extractKeywords(topic, 6), [topic])
  const matrix = useMemo(() => buildBrainstormMatrix(topic, keywords), [topic, keywords])

  const update = (next: Record<CellKey, Note[]>) => {
    setNotes(next)
    writeNotes(next)
  }

  const addNote = (key: CellKey) => {
    const text = drafts[key].trim()
    if (!text) {
      setError('Type a note before adding it.')
      return
    }
    setError(null)
    update({ ...notes, [key]: [...notes[key], { id: makeId(), text }] })
    setDrafts((prev) => ({ ...prev, [key]: '' }))
  }

  const removeNote = (key: CellKey, id: string) =>
    update({ ...notes, [key]: notes[key].filter((n) => n.id !== id) })

  const clearCell = (key: CellKey) => update({ ...notes, [key]: [] })

  const clearAll = () => {
    const empty: Record<CellKey, Note[]> = {
      'known-low': [],
      'known-high': [],
      'ideas-low': [],
      'ideas-high': [],
    }
    update(empty)
    setDrafts({ 'known-low': '', 'known-high': '', 'ideas-low': '', 'ideas-high': '' })
    setTopic('')
    setError(null)
  }

  const noteCount = CELL_KEYS.reduce((sum, key) => sum + notes[key].length, 0)

  const exportText = useMemo(() => {
    const head = `Brainstorm matrix: ${topic.trim() || 'Untitled topic'}`
    const rows: string[] = []
    matrix.forEach((row, rowIndex) => {
      row.forEach((cell, colIndex) => {
        const key = CELL_KEYS[rowIndex * 2 + colIndex]
        rows.push(`## ${cell.title}`)
        cell.items.forEach((item) => rows.push(`- ${item}`))
        notes[key].forEach((note) => rows.push(`- ${note.text}  (my note)`))
        rows.push('')
      })
    })
    return `${head}\n\n${rows.join('\n')}`
  }, [topic, matrix, notes])

  return (
    <ToolShell
      inputTitle="Topic"
      outputTitle="Matrix"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Topic"
            htmlFor="bm-topic"
            value={topic}
            onChange={setTopic}
            placeholder="Improving our onboarding flow"
            hint="Keywords from the topic drive the prompts in each quadrant."
          />

          {keywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {keywords.map((word) => (
                <span
                  key={word}
                  className="border-2 border-ink bg-accent-blue px-2 py-0.5 font-mono text-[11px] font-bold"
                >
                  {word}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={clearAll}>
              Clear all
            </Button>
          </div>

          {error && (
            <ErrorState
              title="Could not add that note"
              message={error}
              onRetry={() => addNote('known-low')}
            />
          )}

          <p className="hint border-2 border-ink-200 bg-paper px-3 py-2">
            The prompts regenerate as you type. Add your own notes to any quadrant — they are
            saved in this browser only (localStorage).
          </p>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Quads" value={4} tone="yellow" />
            <StatBox label="Prompts" value={matrix.reduce((s, r) => s + r.length * 5, 0)} tone="blue" />
            <StatBox label="Your notes" value={noteCount} tone="coral" />
            <StatBox label="Keywords" value={keywords.length} tone="mint" />
          </StatRow>

          {matrix.length === 0 ? (
            <EmptyState
              title="The matrix is ready"
              description="Type a topic on the left to sharpen the prompts."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {matrix.map((row, rowIndex) =>
                row.map((cell, colIndex) => {
                  const key = CELL_KEYS[rowIndex * 2 + colIndex]
                  const cellNotes = notes[key]
                  return (
                    <section key={key} className="min-w-0 border-2 border-ink bg-card">
                      <header className="border-b-2 border-ink bg-accent-mint px-2 py-1.5">
                        <h3 className="font-display text-xs font-bold uppercase tracking-wide">
                          {cell.title}
                        </h3>
                      </header>

                      <ul className="flex flex-col gap-1 px-2 py-2">
                        {cell.items.map((item) => (
                          <li key={item} className="text-[12px] text-ink-700">
                            • {item}
                          </li>
                        ))}
                      </ul>

                      {cellNotes.length > 0 && (
                        <ul className="flex flex-col gap-1 border-t-2 border-ink-200 px-2 py-2">
                          {cellNotes.map((note) => (
                            <li
                              key={note.id}
                              className="flex items-start gap-2 border-2 border-ink bg-accent-yellow px-2 py-1"
                            >
                              <span className="min-w-0 flex-1 break-words text-[12px] font-bold">
                                {note.text}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeNote(key, note.id)}
                                aria-label={`Delete note "${note.text}"`}
                                className="shrink-0 border-2 border-ink bg-card px-1 font-mono text-[11px] font-bold hover:bg-accent-coral"
                              >
                                ✕
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="flex items-end gap-2 border-t-2 border-ink-200 px-2 py-2">
                        <div className="min-w-0 flex-1">
                          <label className="label" htmlFor={`bm-${key}`}>
                            Add a note
                          </label>
                          <input
                            id={`bm-${key}`}
                            className="input"
                            value={drafts[key]}
                            placeholder="Your thought"
                            onChange={(e) =>
                              setDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                addNote(key)
                              }
                            }}
                          />
                        </div>
                        <Button variant="primary" size="sm" onClick={() => addNote(key)}>
                          Add
                        </Button>
                        {cellNotes.length > 0 && (
                          <Button variant="danger" size="sm" onClick={() => clearCell(key)}>
                            Clear
                          </Button>
                        )}
                      </div>
                    </section>
                  )
                }),
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={exportText} label="Copy matrix" size="sm" />
            <DownloadButton value={exportText} filename="brainstorm-matrix.md" label="Download" size="sm" />
          </div>
        </>
      }
    />
  )
}
