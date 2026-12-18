import { useMemo, useRef, useState } from 'react'
import { Download, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadText, safeFilename } from '@/utils/download'

interface ActionItem {
  id: string
  description: string
  owner: string
  due: string
}

interface MeetingState {
  title: string
  date: string
  attendees: string
  agenda: string[]
  decisions: string[]
  actions: ActionItem[]
  nextSteps: string
}

function emptyState(): MeetingState {
  return {
    title: '',
    date: '',
    attendees: '',
    agenda: [''],
    decisions: [''],
    actions: [{ id: 'action-1', description: '', owner: '', due: '' }],
    nextSteps: '',
  }
}

export default function MeetingNotesTool({ tool }: ToolComponentProps) {
  void tool

  const counter = useRef(1)
  const nextId = () => {
    counter.current += 1
    return `action-${counter.current}`
  }

  const [meeting, setMeeting] = useState<MeetingState>(emptyState)

  const markdown = useMemo(() => {
    const lines: string[] = []
    const title = meeting.title.trim() || 'Meeting Notes'
    lines.push(`# ${title}`)
    lines.push('')
    lines.push(`**Date:** ${meeting.date.trim() || 'Not set'}`)
    lines.push(`**Attendees:** ${meeting.attendees.trim() || 'Not recorded'}`)
    lines.push('')

    lines.push('## Agenda')
    const agenda = meeting.agenda.filter((entry) => entry.trim())
    if (agenda.length === 0) {
      lines.push('- _No agenda items recorded._')
    } else {
      agenda.forEach((entry, index) => lines.push(`${index + 1}. ${entry.trim()}`))
    }
    lines.push('')

    lines.push('## Decisions')
    const decisions = meeting.decisions.filter((entry) => entry.trim())
    if (decisions.length === 0) {
      lines.push('- _No decisions recorded._')
    } else {
      decisions.forEach((entry) => lines.push(`- ${entry.trim()}`))
    }
    lines.push('')

    lines.push('## Action items')
    const actions = meeting.actions.filter((entry) => entry.description.trim())
    if (actions.length === 0) {
      lines.push('- _No action items._')
    } else {
      lines.push('| # | Action | Owner | Due |')
      lines.push('| --- | --- | --- | --- |')
      actions.forEach((entry, index) => {
        const owner = entry.owner.trim() || 'Unassigned'
        const due = entry.due.trim() || 'No date'
        lines.push(`| ${index + 1} | ${entry.description.trim()} | ${owner} | ${due} |`)
      })
    }
    lines.push('')

    lines.push('## Next steps')
    const steps = meeting.nextSteps
      .split('\n')
      .map((entry) => entry.trim())
      .filter(Boolean)
    if (steps.length === 0) {
      lines.push('_No next steps recorded._')
    } else {
      steps.forEach((entry) => lines.push(`- ${entry}`))
    }
    lines.push('')

    return lines.join('\n')
  }, [meeting])

  const [error, setError] = useState<string | null>(null)

  const updateList = (key: 'agenda' | 'decisions', index: number, value: string) => {
    setMeeting((current) => {
      const next = [...current[key]]
      next[index] = value
      return { ...current, [key]: next }
    })
  }

  const removeListRow = (key: 'agenda' | 'decisions', index: number) => {
    setMeeting((current) => {
      const next = current[key].filter((_, position) => position !== index)
      return { ...current, [key]: next.length === 0 ? [''] : next }
    })
  }

  const updateAction = (id: string, field: keyof Omit<ActionItem, 'id'>, value: string) => {
    setMeeting((current) => ({
      ...current,
      actions: current.actions.map((entry) =>
        entry.id === id ? { ...entry, [field]: value } : entry,
      ),
    }))
  }

  const reset = () => {
    counter.current = 1
    setMeeting(emptyState())
    setError(null)
  }

  const filename = `${safeFilename(meeting.title.trim() || 'meeting-notes')}.md`

  return (
    <ToolShell
      inputTitle="Meeting details"
      outputTitle="Notes"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="mn-title">
                Meeting title
              </label>
              <input
                id="mn-title"
                className="input"
                value={meeting.title}
                onChange={(e) =>
                  setMeeting((current) => ({ ...current, title: e.target.value }))
                }
                placeholder="Q3 product review"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="mn-date">
                Date
              </label>
              <input
                id="mn-date"
                className="input"
                type="date"
                value={meeting.date}
                onChange={(e) =>
                  setMeeting((current) => ({ ...current, date: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="mn-attendees">
              Attendees
            </label>
            <input
              id="mn-attendees"
              className="input"
              value={meeting.attendees}
              onChange={(e) =>
                setMeeting((current) => ({ ...current, attendees: e.target.value }))
              }
              placeholder="Ada, Grace, Alan, Ken"
            />
            <p className="hint mt-1">Separate names with commas.</p>
          </div>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Agenda
            </legend>
            <div className="flex flex-col gap-2">
              {meeting.agenda.map((entry, index) => (
                <div key={`agenda-${index}`} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[160px] flex-1">
                    <label className="label" htmlFor={`mn-agenda-${index}`}>
                      Agenda item {index + 1}
                    </label>
                    <input
                      id={`mn-agenda-${index}`}
                      className="input"
                      value={entry}
                      onChange={(e) => updateList('agenda', index, e.target.value)}
                      placeholder="Budget review"
                    />
                  </div>
                  <IconButton
                    label={`Remove agenda item ${index + 1}`}
                    variant="danger"
                    onClick={() => removeListRow('agenda', index)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-4 w-4" aria-hidden />}
                onClick={() =>
                  setMeeting((current) => ({
                    ...current,
                    agenda: [...current.agenda, ''],
                  }))
                }
              >
                Add agenda item
              </Button>
            </div>
          </fieldset>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Decisions
            </legend>
            <div className="flex flex-col gap-2">
              {meeting.decisions.map((entry, index) => (
                <div key={`decision-${index}`} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[160px] flex-1">
                    <label className="label" htmlFor={`mn-decision-${index}`}>
                      Decision {index + 1}
                    </label>
                    <input
                      id={`mn-decision-${index}`}
                      className="input"
                      value={entry}
                      onChange={(e) => updateList('decisions', index, e.target.value)}
                      placeholder="Move launch to 12 May"
                    />
                  </div>
                  <IconButton
                    label={`Remove decision ${index + 1}`}
                    variant="danger"
                    onClick={() => removeListRow('decisions', index)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-4 w-4" aria-hidden />}
                onClick={() =>
                  setMeeting((current) => ({
                    ...current,
                    decisions: [...current.decisions, ''],
                  }))
                }
              >
                Add decision
              </Button>
            </div>
          </fieldset>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Action items
            </legend>
            <div className="flex flex-col gap-3">
              {meeting.actions.map((entry, index) => (
                <div key={entry.id} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[160px] flex-1">
                    <label className="label" htmlFor={`${entry.id}-desc`}>
                      Action {index + 1}
                    </label>
                    <input
                      id={`${entry.id}-desc`}
                      className="input"
                      value={entry.description}
                      onChange={(e) =>
                        updateAction(entry.id, 'description', e.target.value)
                      }
                      placeholder="Send revised quote"
                    />
                  </div>
                  <div className="w-[150px]">
                    <label className="label" htmlFor={`${entry.id}-owner`}>
                      Owner
                    </label>
                    <input
                      id={`${entry.id}-owner`}
                      className="input"
                      value={entry.owner}
                      onChange={(e) => updateAction(entry.id, 'owner', e.target.value)}
                      placeholder="Ada"
                    />
                  </div>
                  <div className="w-[160px]">
                    <label className="label" htmlFor={`${entry.id}-due`}>
                      Due date
                    </label>
                    <input
                      id={`${entry.id}-due`}
                      className="input"
                      type="date"
                      value={entry.due}
                      onChange={(e) => updateAction(entry.id, 'due', e.target.value)}
                    />
                  </div>
                  <IconButton
                    label={`Remove action item ${index + 1}`}
                    variant="danger"
                    onClick={() =>
                      setMeeting((current) => {
                        const actions = current.actions.filter(
                          (item) => item.id !== entry.id,
                        )
                        return {
                          ...current,
                          actions:
                            actions.length === 0
                              ? [{ id: nextId(), description: '', owner: '', due: '' }]
                              : actions,
                        }
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-4 w-4" aria-hidden />}
                onClick={() =>
                  setMeeting((current) => ({
                    ...current,
                    actions: [
                      ...current.actions,
                      { id: nextId(), description: '', owner: '', due: '' },
                    ],
                  }))
                }
              >
                Add action item
              </Button>
            </div>
          </fieldset>

          <div className="min-w-0">
            <label className="label" htmlFor="mn-next">
              Next steps (one per line)
            </label>
            <textarea
              id="mn-next"
              className="textarea"
              rows={3}
              value={meeting.nextSteps}
              onChange={(e) =>
                setMeeting((current) => ({ ...current, nextSteps: e.target.value }))
              }
              placeholder={'Circulate the notes\nSchedule the follow-up'}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {error && (
            <ErrorState
              title="Notes could not be generated"
              message={error}
              onRetry={reset}
            />
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={markdown} label="Copy Markdown" size="sm" />
            <Button
              size="sm"
              variant="secondary"
              icon={<Download className="h-4 w-4" aria-hidden />}
              onClick={() => {
                try {
                  setError(null)
                  downloadText(markdown, filename, 'text/markdown;charset=utf-8')
                } catch (caught) {
                  setError(
                    caught instanceof Error
                      ? caught.message
                      : 'The notes could not be downloaded.',
                  )
                }
              }}
            >
              Download .md
            </Button>
          </div>

          {markdown ? (
            <pre className="output-area max-h-[560px] overflow-auto whitespace-pre-wrap break-words">
              {markdown}
            </pre>
          ) : (
            <p className="text-sm text-ink-400">
              Fill in the meeting details to generate structured notes.
            </p>
          )}
        </>
      }
    />
  )
}
