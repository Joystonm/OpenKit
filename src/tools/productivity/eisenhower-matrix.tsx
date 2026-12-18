import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { LocalOnlyNote, TextField } from './ui'
import { useStoredState } from './storage'

type Quadrant = 'do' | 'schedule' | 'delegate' | 'eliminate'

interface Task {
  id: string
  text: string
  quadrant: Quadrant
  done: boolean
}

const STORAGE_KEY = 'openkit.eisenhower'

const QUADRANTS: {
  id: Quadrant
  label: string
  action: string
  accent: string
  description: string
}[] = [
  {
    id: 'do',
    label: 'Do first',
    action: 'Urgent + Important',
    accent: 'bg-accent-coral',
    description: 'Handle these today — they are both urgent and important.',
  },
  {
    id: 'schedule',
    label: 'Schedule',
    action: 'Important, not urgent',
    accent: 'bg-accent-blue',
    description: 'Plan a time for these so they do not become urgent later.',
  },
  {
    id: 'delegate',
    label: 'Delegate',
    action: 'Urgent, not important',
    accent: 'bg-accent-yellow',
    description: 'Hand these to someone else — they are urgent but not your priority.',
  },
  {
    id: 'eliminate',
    label: 'Eliminate',
    action: 'Neither urgent nor important',
    accent: 'bg-accent-mint',
    description: 'Drop these. They cost time without moving anything forward.',
  },
]

let idCounter = 0
function makeId(): string {
  idCounter += 1
  return `task-${Date.now()}-${idCounter}`
}

/**
 * Sort tasks into the four Eisenhower quadrants: urgent/important,
 * important/not urgent, urgent/not important and neither.
 */
export default function EisenhowerMatrixTool(_props: ToolComponentProps) {
  const [tasks, setTasks, resetTasks] = useStoredState<Task[]>(STORAGE_KEY, [])
  const [text, setText] = useState('')
  const [quadrant, setQuadrant] = useState<Quadrant>('do')
  const [error, setError] = useState<string | null>(null)

  const byQuadrant = useMemo(() => {
    const map: Record<Quadrant, Task[]> = { do: [], schedule: [], delegate: [], eliminate: [] }
    for (const task of tasks) map[task.quadrant].push(task)
    return map
  }, [tasks])

  const addTask = () => {
    const clean = text.trim()
    if (!clean) {
      setError('Type a task before adding it.')
      return
    }
    setError(null)
    setTasks((prev) => [{ id: makeId(), text: clean, quadrant, done: false }, ...prev])
    setText('')
  }

  const move = (id: string, next: Quadrant) =>
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, quadrant: next } : t)))

  const toggle = (id: string) =>
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))

  const remove = (id: string) => setTasks((prev) => prev.filter((t) => t.id !== id))

  const clearAll = () => {
    resetTasks()
    setText('')
    setError(null)
  }

  const exportText = QUADRANTS.map(
    (q) => `${q.label} (${q.action})\n${byQuadrant[q.id].map((t) => `- ${t.text}`).join('\n') || '- (empty)'}`,
  ).join('\n\n')

  return (
    <ToolShell
      inputTitle="New task"
      outputTitle="Matrix"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Task"
            htmlFor="em-text"
            value={text}
            onChange={setText}
            placeholder="Renew the insurance policy"
            hint="Enter the task, then pick the quadrant it belongs in."
          />

          <div>
            <span className="label" id="em-quadrant-label">
              Quadrant
            </span>
            <div className="flex flex-col gap-2" role="group" aria-labelledby="em-quadrant-label">
              {QUADRANTS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setQuadrant(q.id)}
                  aria-pressed={quadrant === q.id}
                  className={`border-2 border-ink px-2 py-1.5 text-left ${
                    quadrant === q.id ? q.accent : 'bg-card hover:bg-accent-yellow'
                  }`}
                >
                  <span className="block font-display text-xs font-bold uppercase tracking-wide">
                    {q.label}
                  </span>
                  <span className="block text-[11px] text-ink-600">{q.action}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={addTask}>
              Add task
            </Button>
            <Button variant="danger" onClick={clearAll}>
              Clear all
            </Button>
          </div>

          {error && <ErrorState title="Could not add that task" message={error} onRetry={addTask} />}

          <LocalOnlyNote what="Your tasks" />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Tasks" value={tasks.length} tone="yellow" />
            <StatBox label="Do first" value={byQuadrant.do.length} tone="coral" />
            <StatBox label="Schedule" value={byQuadrant.schedule.length} tone="blue" />
            <StatBox label="Delegate / drop" value={byQuadrant.delegate.length + byQuadrant.eliminate.length} tone="mint" />
          </StatRow>

          {tasks.length === 0 ? (
            <EmptyState
              title="Nothing in the matrix yet"
              description="Add a task on the left and it will drop into a quadrant. Use the move buttons to re-sort it."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {QUADRANTS.map((q) => (
                <section key={q.id} className="min-w-0 border-2 border-ink bg-card">
                  <header className={`border-b-2 border-ink px-2 py-1.5 ${q.accent}`}>
                    <h3 className="font-display text-xs font-bold uppercase tracking-wide">
                      {q.label}
                    </h3>
                    <p className="text-[11px] text-ink-600">{q.description}</p>
                  </header>
                  <ul className="flex flex-col gap-2 p-2">
                    {byQuadrant[q.id].length === 0 && (
                      <li className="px-1 py-3 text-center text-xs text-ink-400">Empty</li>
                    )}
                    {byQuadrant[q.id].map((task) => (
                      <li key={task.id} className="border-2 border-ink bg-card px-2 py-1.5">
                        <div className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            checked={task.done}
                            onChange={() => toggle(task.id)}
                            aria-label={`Mark "${task.text}" as done`}
                            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
                          />
                          <span
                            className={`min-w-0 flex-1 break-words text-xs ${
                              task.done ? 'text-ink-400 line-through' : ''
                            }`}
                          >
                            {task.text}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {QUADRANTS.filter((other) => other.id !== task.quadrant).map((other) => (
                            <Button
                              key={other.id}
                              variant="secondary"
                              size="sm"
                              onClick={() => move(task.id, other.id)}
                              aria-label={`Move "${task.text}" to ${other.label}`}
                            >
                              {other.label}
                            </Button>
                          ))}
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => remove(task.id)}
                            aria-label={`Delete task "${task.text}"`}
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

          {tasks.length > 0 && <CopyButton value={exportText} label="Copy matrix" size="sm" />}
        </>
      }
    />
  )
}
