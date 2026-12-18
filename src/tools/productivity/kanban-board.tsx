import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { LocalOnlyNote, TextField } from './ui'
import { useStoredState } from './storage'

type ColumnId = 'todo' | 'doing' | 'done'

interface Card {
  id: string
  title: string
  detail: string
  column: ColumnId
  createdAt: number
}

const STORAGE_KEY = 'openkit.kanban'

const COLUMNS: { id: ColumnId; label: string; accent: string }[] = [
  { id: 'todo', label: 'To do', accent: 'bg-accent-yellow' },
  { id: 'doing', label: 'Doing', accent: 'bg-accent-blue' },
  { id: 'done', label: 'Done', accent: 'bg-accent-mint' },
]

let idCounter = 0
function makeId(): string {
  idCounter += 1
  return `card-${Date.now()}-${idCounter}`
}

/**
 * A three-column Kanban board. Cards move between columns with the arrow
 * buttons, and the board is saved in the browser.
 */
export default function KanbanBoardTool(_props: ToolComponentProps) {
  const [cards, setCards, resetCards] = useStoredState<Card[]>(STORAGE_KEY, [])
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [column, setColumn] = useState<ColumnId>('todo')
  const [error, setError] = useState<string | null>(null)

  const byColumn = useMemo(() => {
    const map: Record<ColumnId, Card[]> = { todo: [], doing: [], done: [] }
    for (const card of cards) map[card.column].push(card)
    return map
  }, [cards])

  const addCard = () => {
    const clean = title.trim()
    if (!clean) {
      setError('Give the card a title first.')
      return
    }
    setError(null)
    setCards((prev) => [
      { id: makeId(), title: clean, detail: detail.trim(), column, createdAt: Date.now() },
      ...prev,
    ])
    setTitle('')
    setDetail('')
  }

  const move = (id: string, direction: -1 | 1) => {
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== id) return card
        const index = COLUMNS.findIndex((c) => c.id === card.column)
        const next = COLUMNS[Math.min(COLUMNS.length - 1, Math.max(0, index + direction))]
        return { ...card, column: next.id }
      }),
    )
  }

  const remove = (id: string) => setCards((prev) => prev.filter((c) => c.id !== id))

  const clearAll = () => {
    resetCards()
    setTitle('')
    setDetail('')
    setError(null)
  }

  const exportText = COLUMNS.map(
    (c) => `## ${c.label}\n${byColumn[c.id].map((card) => `- ${card.title}`).join('\n') || '- (empty)'}`,
  ).join('\n\n')

  return (
    <ToolShell
      inputTitle="New card"
      outputTitle="Board"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Card title"
            htmlFor="kb-title"
            value={title}
            onChange={setTitle}
            placeholder="Draft the launch email"
          />

          <div>
            <label className="label" htmlFor="kb-detail">
              Detail (optional)
            </label>
            <textarea
              id="kb-detail"
              className="textarea text-[14px]"
              rows={4}
              value={detail}
              placeholder="Anything worth remembering about this card"
              onChange={(e) => setDetail(e.target.value)}
            />
          </div>

          <div>
            <span className="label" id="kb-column-label">
              Start in column
            </span>
            <div className="flex gap-2" role="group" aria-labelledby="kb-column-label">
              {COLUMNS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColumn(c.id)}
                  aria-pressed={column === c.id}
                  className={`border-2 border-ink px-3 py-1 font-display text-xs font-bold uppercase tracking-wide ${
                    column === c.id ? c.accent : 'bg-card hover:bg-accent-yellow'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={addCard}>
              Add card
            </Button>
            <Button variant="danger" onClick={clearAll}>
              Clear board
            </Button>
          </div>

          {error && <ErrorState title="Could not add that card" message={error} onRetry={addCard} />}

          <LocalOnlyNote what="Your board" />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Cards" value={cards.length} tone="yellow" />
            <StatBox label="To do" value={byColumn.todo.length} tone="blue" />
            <StatBox label="Doing" value={byColumn.doing.length} tone="coral" />
            <StatBox label="Done" value={byColumn.done.length} tone="mint" />
          </StatRow>

          {cards.length === 0 ? (
            <EmptyState
              title="Empty board"
              description="Add a card on the left, then move it between columns as the work progresses."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {COLUMNS.map((col) => (
                <section key={col.id} className="min-w-0 border-2 border-ink bg-card">
                  <header
                    className={`flex items-center justify-between border-b-2 border-ink px-2 py-1.5 ${col.accent}`}
                  >
                    <h3 className="font-display text-xs font-bold uppercase tracking-wide">
                      {col.label}
                    </h3>
                    <span className="font-mono text-xs font-bold">{byColumn[col.id].length}</span>
                  </header>
                  <ul className="flex flex-col gap-2 p-2">
                    {byColumn[col.id].length === 0 && (
                      <li className="px-1 py-3 text-center text-xs text-ink-400">No cards</li>
                    )}
                    {byColumn[col.id].map((card) => (
                      <li key={card.id} className="border-2 border-ink bg-card px-2 py-1.5">
                        <span className="block break-words font-display text-xs font-bold">
                          {card.title}
                        </span>
                        {card.detail && (
                          <span className="mt-1 block break-words text-[11px] text-ink-600">
                            {card.detail}
                          </span>
                        )}
                        <div className="mt-1.5 flex gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => move(card.id, -1)}
                            disabled={card.column === 'todo'}
                            aria-label={`Move "${card.title}" to the previous column`}
                          >
                            ←
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => move(card.id, 1)}
                            disabled={card.column === 'done'}
                            aria-label={`Move "${card.title}" to the next column`}
                          >
                            →
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => remove(card.id)}
                            aria-label={`Delete card "${card.title}"`}
                          >
                            ✕
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}

          {cards.length > 0 && <CopyButton value={exportText} label="Copy board" size="sm" />}
        </>
      }
    />
  )
}
