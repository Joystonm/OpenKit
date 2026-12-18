import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { LocalOnlyNote } from './ui'
import { useStoredState } from './storage'

interface Todo {
  id: string
  text: string
  done: boolean
  priority: 'low' | 'normal' | 'high'
  createdAt: number
}

type Filter = 'all' | 'active' | 'done'

const STORAGE_KEY = 'openkit.todos'

const PRIORITY_TONE: Record<Todo['priority'], string> = {
  low: 'bg-accent-mint',
  normal: 'bg-accent-blue',
  high: 'bg-accent-coral',
}

let idCounter = 0
function makeId(): string {
  idCounter += 1
  return `todo-${Date.now()}-${idCounter}`
}

/**
 * A to-do list with priorities, filtering and inline editing. The list is
 * stored in the browser's localStorage.
 */
export default function TodoListTool(_props: ToolComponentProps) {
  const [todos, setTodos, resetTodos] = useStoredState<Todo[]>(STORAGE_KEY, [])
  const [text, setText] = useState('')
  const [priority, setPriority] = useState<Todo['priority']>('normal')
  const [filter, setFilter] = useState<Filter>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const visible = useMemo(() => {
    if (filter === 'active') return todos.filter((t) => !t.done)
    if (filter === 'done') return todos.filter((t) => t.done)
    return todos
  }, [todos, filter])

  const counts = useMemo(
    () => ({
      total: todos.length,
      active: todos.filter((t) => !t.done).length,
      done: todos.filter((t) => t.done).length,
    }),
    [todos],
  )

  const addTodo = () => {
    const clean = text.trim()
    if (!clean) {
      setError('Type something before adding a task.')
      return
    }
    setError(null)
    setTodos((prev) => [
      { id: makeId(), text: clean, done: false, priority, createdAt: Date.now() },
      ...prev,
    ])
    setText('')
  }

  const toggle = (id: string) =>
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))

  const remove = (id: string) => setTodos((prev) => prev.filter((t) => t.id !== id))

  const startEdit = (todo: Todo) => {
    setEditingId(todo.id)
    setEditText(todo.text)
  }

  const saveEdit = () => {
    if (!editingId) return
    const clean = editText.trim()
    if (!clean) {
      setError('A task cannot be empty.')
      return
    }
    setError(null)
    setTodos((prev) => prev.map((t) => (t.id === editingId ? { ...t, text: clean } : t)))
    setEditingId(null)
  }

  const clearCompleted = () => setTodos((prev) => prev.filter((t) => !t.done))

  const clearAll = () => {
    resetTodos()
    setText('')
    setFilter('all')
    setError(null)
  }

  const exportText = todos
    .map((t) => `${t.done ? '[x]' : '[ ]'} ${t.text} (${t.priority})`)
    .join('\n')

  return (
    <ToolShell
      inputTitle="New task"
      outputTitle="Your list"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div>
            <label className="label" htmlFor="td-text">
              Task
            </label>
            <textarea
              id="td-text"
              className="textarea text-[15px]"
              rows={3}
              value={text}
              placeholder="What needs doing?"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  addTodo()
                }
              }}
            />
            <p className="hint mt-1">Press Enter to add the task.</p>
          </div>

          <div>
            <span className="label" id="td-priority-label">
              Priority
            </span>
            <div className="flex gap-2" role="group" aria-labelledby="td-priority-label">
              {(['low', 'normal', 'high'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  aria-pressed={priority === p}
                  className={`border-2 border-ink px-3 py-1 font-display text-xs font-bold uppercase tracking-wide ${
                    priority === p ? PRIORITY_TONE[p] : 'bg-card hover:bg-accent-yellow'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={addTodo}>
              Add task
            </Button>
            <Button variant="danger" onClick={clearAll}>
              Clear all
            </Button>
          </div>

          {error && <ErrorState title="Could not add that" message={error} />}

          <LocalOnlyNote what="Your list" />
        </>
      }
      output={
        <>
          <div className="flex flex-wrap gap-2">
            {(['all', 'active', 'done'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`border-2 border-ink px-3 py-1 font-display text-xs font-bold uppercase tracking-wide ${
                  filter === f ? 'bg-accent-mint' : 'bg-card hover:bg-accent-yellow'
                }`}
              >
                {f}
              </button>
            ))}
            {counts.done > 0 && (
              <Button variant="secondary" size="sm" onClick={clearCompleted}>
                Clear completed
              </Button>
            )}
          </div>

          <StatRow>
            <StatBox label="Total" value={counts.total} tone="yellow" />
            <StatBox label="Active" value={counts.active} tone="blue" />
            <StatBox label="Done" value={counts.done} tone="mint" />
            <StatBox
              label="Progress"
              value={counts.total ? `${Math.round((counts.done / counts.total) * 100)}%` : '0%'}
              tone="coral"
            />
          </StatRow>

          {visible.length === 0 ? (
            <EmptyState
              title={todos.length === 0 ? 'Nothing on your list yet' : 'Nothing matches this filter'}
              description={
                todos.length === 0
                  ? 'Add a task on the left and it will appear here.'
                  : 'Try a different filter to see your tasks.'
              }
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {visible.map((todo) => (
                <li
                  key={todo.id}
                  className="flex items-start gap-2 border-2 border-ink bg-card px-3 py-2"
                >
                  <input
                    type="checkbox"
                    checked={todo.done}
                    onChange={() => toggle(todo.id)}
                    aria-label={`Mark "${todo.text}" as ${todo.done ? 'not done' : 'done'}`}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
                  />
                  <div className="min-w-0 flex-1">
                    {editingId === todo.id ? (
                      <input
                        aria-label="Edit task"
                        className="input font-sans text-[14px]"
                        value={editText}
                        autoFocus
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit()
                          if (e.key === 'Escape') setEditingId(null)
                        }}
                      />
                    ) : (
                      <span
                        className={`block break-words text-sm ${
                          todo.done ? 'text-ink-400 line-through' : ''
                        }`}
                      >
                        {todo.text}
                      </span>
                    )}
                    <span
                      className={`chip mt-1 ${PRIORITY_TONE[todo.priority]} font-mono text-[10px]`}
                    >
                      {todo.priority}
                    </span>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {editingId === todo.id ? (
                      <Button variant="primary" size="sm" onClick={saveEdit}>
                        Save
                      </Button>
                    ) : (
                      <Button variant="secondary" size="sm" onClick={() => startEdit(todo)}>
                        Edit
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => remove(todo.id)}
                      aria-label={`Delete task "${todo.text}"`}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {todos.length > 0 && <CopyButton value={exportText} label="Copy as checklist" size="sm" />}
        </>
      }
    />
  )
}
