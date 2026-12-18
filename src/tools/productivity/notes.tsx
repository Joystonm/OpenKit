import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { LocalOnlyNote, TextField } from './ui'
import { useStoredState } from './storage'

interface Note {
  id: string
  title: string
  body: string
  updatedAt: number
}

const STORAGE_KEY = 'openkit.notes'

let idCounter = 0
function makeId(): string {
  idCounter += 1
  return `note-${Date.now()}-${idCounter}`
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString()
}

/**
 * A simple note pad with multiple notes. Everything is kept in the browser's
 * localStorage.
 */
export default function NotesTool(_props: ToolComponentProps) {
  const [notes, setNotes, resetNotes] = useStoredState<Note[]>(STORAGE_KEY, [])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)

  const selected = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId],
  )

  const createNote = () => {
    const cleanTitle = title.trim()
    if (!cleanTitle && !body.trim()) {
      setError('Give the note a title or some text first.')
      return
    }
    setError(null)
    const note: Note = {
      id: makeId(),
      title: cleanTitle || 'Untitled note',
      body,
      updatedAt: Date.now(),
    }
    setNotes((prev) => [note, ...prev])
    setSelectedId(note.id)
    setTitle('')
    setBody('')
  }

  const updateSelected = (patch: Partial<Note>) => {
    if (!selectedId) return
    setNotes((prev) =>
      prev.map((n) => (n.id === selectedId ? { ...n, ...patch, updatedAt: Date.now() } : n)),
    )
  }

  const removeSelected = () => {
    if (!selectedId) return
    setNotes((prev) => prev.filter((n) => n.id !== selectedId))
    setSelectedId(null)
  }

  const clearAll = () => {
    resetNotes()
    setSelectedId(null)
    setTitle('')
    setBody('')
    setError(null)
  }

  const downloadAll = () => {
    const text = notes
      .map((n) => `# ${n.title}\n\n${n.body}\n\n---\n`)
      .join('\n')
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'openkit-notes.md'
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const totalWords = useMemo(
    () => notes.reduce((sum, n) => sum + (n.body.trim() ? n.body.trim().split(/\s+/).length : 0), 0),
    [notes],
  )

  return (
    <ToolShell
      inputTitle="Notes"
      outputTitle="Saved notes"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Note title"
            htmlFor="nt-title"
            value={title}
            onChange={setTitle}
            placeholder="Meeting notes"
          />

          <div>
            <label className="label" htmlFor="nt-body">
              Note body
            </label>
            <textarea
              id="nt-body"
              className="textarea text-[14px]"
              rows={12}
              value={body}
              placeholder="Write your note here…"
              onChange={(e) => setBody(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={createNote}>
              Save note
            </Button>
            {selected && (
              <Button variant="secondary" onClick={() => updateSelected({ title, body })}>
                Update selected
              </Button>
            )}
            <Button variant="danger" onClick={clearAll}>
              Clear all
            </Button>
          </div>

          {error && <ErrorState title="Nothing to save" message={error} onRetry={createNote} />}

          <LocalOnlyNote what="Your notes" />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Notes" value={notes.length} tone="yellow" />
            <StatBox label="Words" value={totalWords} tone="blue" />
            <StatBox
              label="Newest"
              value={notes[0] ? formatDate(notes[0].updatedAt) : '—'}
              tone="coral"
              hint={notes[0]?.title}
            />
            <StatBox
              label="Selected"
              value={selected ? selected.title : 'none'}
              tone="mint"
            />
          </StatRow>

          {selected && (
            <div className="border-2 border-ink bg-accent-yellow p-3">
              <span className="label">Editing note</span>
              <TextField
                label="Title"
                htmlFor="nt-edit-title"
                value={selected.title}
                onChange={(v) => updateSelected({ title: v })}
              />
              <div className="mt-2">
                <label className="label" htmlFor="nt-edit-body">
                  Body
                </label>
                <textarea
                  id="nt-edit-body"
                  className="textarea text-[14px]"
                  rows={8}
                  value={selected.body}
                  onChange={(e) => updateSelected({ body: e.target.value })}
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="danger" size="sm" onClick={removeSelected}>
                  Delete this note
                </Button>
              </div>
            </div>
          )}

          {notes.length === 0 ? (
            <EmptyState
              title="No notes yet"
              description="Write a note on the left and press “Save note” — it will appear here."
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {notes.map((note) => (
                <li
                  key={note.id}
                  className={`border-2 bg-card px-3 py-2 ${
                    selectedId === note.id ? 'border-ink bg-accent-mint' : 'border-ink'
                  }`}
                >
                  <div className="flex flex-wrap items-start gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedId(note.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block truncate font-display text-sm font-bold">
                        {note.title}
                      </span>
                      <span className="block truncate text-xs text-ink-600">
                        {note.body || '(empty)'}
                      </span>
                      <span className="mt-1 block font-mono text-[10px] text-ink-400">
                        {formatDate(note.updatedAt)}
                      </span>
                    </button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setNotes((prev) => prev.filter((n) => n.id !== note.id))
                        if (selectedId === note.id) setSelectedId(null)
                      }}
                      aria-label={`Delete note "${note.title}"`}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {notes.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <CopyButton
                value={notes.map((n) => `# ${n.title}\n\n${n.body}`).join('\n\n---\n\n')}
                label="Copy all notes"
                size="sm"
              />
              <Button variant="secondary" size="sm" onClick={downloadAll}>
                Download Markdown
              </Button>
              <DownloadButton
                value={notes.map((n) => `# ${n.title}\n\n${n.body}`).join('\n\n---\n\n')}
                filename="openkit-notes.md"
                mime="text/markdown;charset=utf-8"
                label="Download .md"
                size="sm"
              />
            </div>
          )}
        </>
      }
    />
  )
}
