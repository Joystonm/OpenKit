import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { RangeField, SelectField, TextAreaField, TextField } from './ui'
import { buildAgenda, splitList } from './templates'

type MeetingKind = 'decision' | 'review' | 'planning' | 'status'

const KIND_OPTIONS: { value: MeetingKind; label: string }[] = [
  { value: 'decision', label: 'Decision meeting' },
  { value: 'review', label: 'Review / retrospective' },
  { value: 'planning', label: 'Planning meeting' },
  { value: 'status', label: 'Status update' },
]

/**
 * Build a time-boxed meeting agenda from a topic, a duration, the attendees
 * and the objectives. The structure is deterministic — the same inputs always
 * produce the same agenda — and the time blocks always add up to the length.
 */
export default function MeetingAgendaGeneratorTool(_props: ToolComponentProps) {
  const [topic, setTopic] = useState('')
  const [kind, setKind] = useState<MeetingKind>('decision')
  const [minutes, setMinutes] = useState(60)
  const [attendeesText, setAttendeesText] = useState('')
  const [objectivesText, setObjectivesText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const attendees = useMemo(() => splitList(attendeesText), [attendeesText])
  const objectives = useMemo(() => splitList(objectivesText), [objectivesText])

  const agenda = useMemo(
    () => buildAgenda(topic, minutes, attendees, objectives, kind),
    [topic, minutes, attendees, objectives, kind],
  )

  const totalMinutes = useMemo(
    () => agenda.reduce((sum, item) => sum + item.minutes, 0),
    [agenda],
  )

  const exportText = useMemo(() => {
    const head = [
      `Agenda: ${topic.trim() || 'Untitled meeting'}`,
      `Length: ${totalMinutes} minutes`,
      attendees.length ? `Attendees: ${attendees.join(', ')}` : '',
      '',
    ]
      .filter(Boolean)
      .join('\n')

    const body = agenda
      .map(
        (item, index) =>
          `${index + 1}. ${item.title} (${item.minutes} min)\n   ${item.detail}\n   Lead: ${item.lead}`,
      )
      .join('\n\n')

    return `${head}\n${body}`
  }, [topic, totalMinutes, attendees, agenda])

  const reset = () => {
    setTopic('')
    setKind('decision')
    setMinutes(60)
    setAttendeesText('')
    setObjectivesText('')
    setError(null)
  }

  const validate = (): boolean => {
    if (!topic.trim()) {
      setError('Give the meeting a topic so the agenda has a heading.')
      return false
    }
    if (minutes < 5 || minutes > 480) {
      setError('Set the length between 5 and 480 minutes.')
      return false
    }
    setError(null)
    return true
  }

  return (
    <ToolShell
      inputTitle="Meeting details"
      outputTitle="Agenda"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Topic"
            htmlFor="ma-topic"
            value={topic}
            onChange={setTopic}
            placeholder="Q4 pricing review"
            hint="Used as the agenda heading and woven into the first item."
          />

          <SelectField
            label="Meeting type"
            htmlFor="ma-kind"
            value={kind}
            onChange={setKind}
            options={KIND_OPTIONS}
            hint="Sets the default middle section when you do not list objectives."
          />

          <RangeField
            label="Length"
            htmlFor="ma-minutes"
            value={minutes}
            onChange={setMinutes}
            min={15}
            max={180}
            step={5}
            suffix=" min"
            hint="The blocks are scaled to fit this exactly."
          />

          <TextAreaField
            label="Attendees"
            htmlFor="ma-attendees"
            value={attendeesText}
            onChange={setAttendeesText}
            rows={3}
            placeholder="Priya, Sam, Jordan"
            hint="Separate names with commas or new lines. The first one chairs."
          />

          <TextAreaField
            label="Objectives (optional)"
            htmlFor="ma-objectives"
            value={objectivesText}
            onChange={setObjectivesText}
            rows={4}
            placeholder="Agree the new pricing tiers
Decide which features ship first"
            hint="One per line. Each objective becomes its own time box."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={validate}>
              Validate agenda
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && (
            <ErrorState
              title="Check the meeting details"
              message={error}
              onRetry={validate}
            />
          )}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Items" value={agenda.length} tone="yellow" />
            <StatBox label="Total" value={`${totalMinutes} min`} tone="blue" />
            <StatBox label="Objectives" value={objectives.length} tone="coral" />
            <StatBox label="Attendees" value={attendees.length} tone="mint" />
          </StatRow>

          {!topic.trim() ? (
            <EmptyState
              title="No agenda yet"
              description="Fill in the topic on the left and the agenda will build itself."
            />
          ) : (
            <ol className="flex flex-col gap-2">
              {agenda.map((item, index) => (
                <li key={`${item.title}-${index}`} className="border-2 border-ink bg-card">
                  <div className="flex items-start gap-2 border-b-2 border-ink-200 px-3 py-2">
                    <span className="border-2 border-ink bg-accent-yellow px-1.5 py-0.5 font-mono text-[11px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-words font-display text-sm font-bold">
                      {item.title}
                    </span>
                    <span className="shrink-0 border-2 border-ink bg-card px-1.5 py-0.5 font-mono text-[11px] font-bold">
                      {item.minutes}m
                    </span>
                  </div>
                  <div className="px-3 py-2">
                    <p className="text-[13px] text-ink-700">{item.detail}</p>
                    <p className="mt-1 font-mono text-[11px] text-ink-600">Lead: {item.lead}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={exportText} label="Copy agenda" size="sm" />
            <DownloadButton value={exportText} filename="meeting-agenda.txt" label="Download" size="sm" />
          </div>
        </>
      }
    />
  )
}
