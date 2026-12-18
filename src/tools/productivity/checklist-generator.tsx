import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { SelectField, TextAreaField, TextField } from './ui'
import { TASK_TYPES, buildChecklist, splitList, type TaskType } from './templates'

const STORAGE_KEY = 'openkit.checklist-generator'

interface ExtraItem {
  id: string
  text: string
  section: number
}

interface Stored {
  checked: Record<string, boolean>
  extras: ExtraItem[]
}

let idCounter = 0
function makeId(): string {
  idCounter += 1
  return `item-${Date.now()}-${idCounter}`
}

function readStored(): Stored {
  const fallback: Stored = { checked: {}, extras: [] }
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<Stored>
    return {
      checked: parsed.checked ?? {},
      extras: Array.isArray(parsed.extras) ? parsed.extras : [],
    }
  } catch {
    return fallback
  }
}

function writeStored(value: Stored): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // Ignore — the tool still works in memory.
  }
}

/**
 * Generate a real, itemised checklist for a given kind of task. Items can be
 * ticked off, extra items added, and the whole thing copied or downloaded.
 */
export default function ChecklistGeneratorTool(_props: ToolComponentProps) {
  const [description, setDescription] = useState('')
  const [type, setType] = useState<TaskType>('general')
  const [requirementsText, setRequirementsText] = useState('')
  const [stored, setStored] = useState<Stored>(readStored)
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [error, setError] = useState<string | null>(null)

  const requirements = useMemo(() => splitList(requirementsText), [requirementsText])

  const sections = useMemo(
    () => buildChecklist(type, description, requirements),
    [type, description, requirements],
  )

  // Save whenever the ticked items or the extra items change.
  useEffect(() => {
    writeStored(stored)
  }, [stored])

  const keyFor = (sectionIndex: number, itemIndex: number) =>
    `${type}:${sectionIndex}:${itemIndex}`

  const totalItems = useMemo(
    () => sections.reduce((sum, s) => sum + s.items.length, 0) + stored.extras.length,
    [sections, stored.extras],
  )

  const doneCount = useMemo(() => {
    let done = 0
    sections.forEach((section, sectionIndex) => {
      section.items.forEach((_, itemIndex) => {
        if (stored.checked[keyFor(sectionIndex, itemIndex)]) done += 1
      })
    })
    done += stored.extras.filter((extra) => extra.id.startsWith('done:')).length
    return done
  }, [sections, stored, type])

  const toggle = (key: string) =>
    setStored((prev) => ({
      ...prev,
      checked: { ...prev.checked, [key]: !prev.checked[key] },
    }))

  const addExtra = (sectionIndex: number) => {
    const text = (drafts[sectionIndex] ?? '').trim()
    if (!text) {
      setError('Type an item before adding it.')
      return
    }
    setError(null)
    setStored((prev) => ({
      ...prev,
      extras: [...prev.extras, { id: makeId(), text, section: sectionIndex }],
    }))
    setDrafts((prev) => ({ ...prev, [sectionIndex]: '' }))
  }

  const removeExtra = (id: string) =>
    setStored((prev) => ({
      ...prev,
      extras: prev.extras.filter((extra) => extra.id !== id),
    }))

  const reset = () => {
    setDescription('')
    setType('general')
    setRequirementsText('')
    setStored({ checked: {}, extras: [] })
    setDrafts({})
    setError(null)
  }

  const exportText = useMemo(() => {
    const head = `Checklist: ${description.trim() || 'Untitled task'}`
    const body = sections
      .map((section, sectionIndex) => {
        const extras = stored.extras.filter((extra) => extra.section === sectionIndex)
        const lines = section.items.map(
          (item, itemIndex) =>
            `- [${stored.checked[keyFor(sectionIndex, itemIndex)] ? 'x' : ' '}] ${item}`,
        )
        extras.forEach((extra) => {
          const done = extra.id.startsWith('done:')
          lines.push(`- [${done ? 'x' : ' '}] ${extra.text}`)
        })
        return `## ${section.name}\n${lines.join('\n')}`
      })
      .join('\n\n')
    return `${head}\n\n${body}`
  }, [description, sections, stored, type])

  return (
    <ToolShell
      inputTitle="The task"
      outputTitle="Checklist"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Task"
            htmlFor="cg-description"
            value={description}
            onChange={setDescription}
            placeholder="Launch the new pricing page"
            hint="The task type decides which sections and items are produced."
          />

          <SelectField
            label="Task type"
            htmlFor="cg-type"
            value={type}
            onChange={setType}
            options={TASK_TYPES}
          />

          <TextAreaField
            label="Extra requirements (optional)"
            htmlFor="cg-requirements"
            value={requirementsText}
            onChange={setRequirementsText}
            rows={4}
            placeholder="Legal must sign off
Must work offline"
            hint="One per line. These are added to the first section."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && (
            <ErrorState
              title="Could not add that item"
              message={error}
              onRetry={() => addExtra(0)}
            />
          )}

          <p className="hint border-2 border-ink-200 bg-paper px-3 py-2">
            Ticks and extra items are saved in this browser only (localStorage).
          </p>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Sections" value={sections.length} tone="yellow" />
            <StatBox label="Items" value={totalItems} tone="blue" />
            <StatBox label="Ticked" value={doneCount} tone="coral" />
            <StatBox
              label="Progress"
              value={`${totalItems ? Math.round((doneCount / totalItems) * 100) : 0}%`}
              tone="mint"
            />
          </StatRow>

          {sections.length === 0 ? (
            <EmptyState
              title="No checklist yet"
              description="Pick a task type on the left to generate one."
            />
          ) : (
            <div className="flex flex-col gap-3">
              {sections.map((section, sectionIndex) => {
                const extras = stored.extras.filter((extra) => extra.section === sectionIndex)
                return (
                  <section key={section.name} className="border-2 border-ink bg-card">
                    <header className="border-b-2 border-ink bg-accent-blue px-3 py-1.5">
                      <h3 className="font-display text-xs font-bold uppercase tracking-wide">
                        {section.name}
                      </h3>
                    </header>

                    <ul className="flex flex-col gap-1.5 px-3 py-2">
                      {section.items.map((item, itemIndex) => {
                        const key = keyFor(sectionIndex, itemIndex)
                        const done = Boolean(stored.checked[key])
                        return (
                          <li key={key} className="flex items-start gap-2">
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() => toggle(key)}
                              aria-label={item}
                              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
                            />
                            <span
                              className={`text-[13px] ${done ? 'text-ink-400 line-through' : ''}`}
                            >
                              {item}
                            </span>
                          </li>
                        )
                      })}

                      {extras.map((extra) => {
                        const done = extra.id.startsWith('done:')
                        return (
                          <li key={extra.id} className="flex items-start gap-2">
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() =>
                                setStored((prev) => ({
                                  ...prev,
                                  extras: prev.extras.map((e) =>
                                    e.id === extra.id
                                      ? { ...e, id: done ? e.id.slice(5) : `done:${e.id}` }
                                      : e,
                                  ),
                                }))
                              }
                              aria-label={extra.text}
                              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
                            />
                            <span
                              className={`min-w-0 flex-1 text-[13px] ${
                                done ? 'text-ink-400 line-through' : ''
                              }`}
                            >
                              {extra.text}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeExtra(extra.id)}
                              aria-label={`Delete item "${extra.text}"`}
                              className="shrink-0 border-2 border-ink bg-card px-1 font-mono text-[11px] font-bold hover:bg-accent-coral"
                            >
                              ✕
                            </button>
                          </li>
                        )
                      })}
                    </ul>

                    <div className="flex items-end gap-2 border-t-2 border-ink-200 px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <label className="label" htmlFor={`cg-extra-${sectionIndex}`}>
                          Add an item
                        </label>
                        <input
                          id={`cg-extra-${sectionIndex}`}
                          className="input"
                          value={drafts[sectionIndex] ?? ''}
                          placeholder="Your extra step"
                          onChange={(e) =>
                            setDrafts((prev) => ({ ...prev, [sectionIndex]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              addExtra(sectionIndex)
                            }
                          }}
                        />
                      </div>
                      <Button variant="primary" size="sm" onClick={() => addExtra(sectionIndex)}>
                        Add
                      </Button>
                    </div>
                  </section>
                )
              })}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={exportText} label="Copy checklist" size="sm" />
            <DownloadButton value={exportText} filename="checklist.md" label="Download" size="sm" />
          </div>
        </>
      }
    />
  )
}
