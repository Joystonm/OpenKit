import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { parseMembers, planStudyGroup, splitLines } from './lib-teaching'
import { DataTable, Note, Tag, TextAreaField } from './ui'

const MEMBERS_SAMPLE = `Alex | Mon Wed | 17:00-19:00
Priya | Mon Thu | 18:00-20:00
Sam | Wed Fri | 17:30-19:30
Robin | Tue Thu | 18:00-20:00`

const TOPICS_SAMPLE = `Cell division
Photosynthesis
Genetics terminology
Enzymes and energy
Krebs cycle`

/**
 * Study group planner.
 *
 * Reads each member's weekly availability, works out the slots where two or
 * more of them are free, and hands out topics so the workload stays even.
 */
export default function StudyGroupPlanner({ tool }: ToolComponentProps) {
  const [membersText, setMembersText] = useState(MEMBERS_SAMPLE)
  const [topicsText, setTopicsText] = useState(TOPICS_SAMPLE)

  const result = useMemo(() => {
    const parsed = parseMembers(membersText)
    if (parsed.members.length < 2) {
      return { ok: false as const, error: 'Add at least two members, each as "Name | days | time".' }
    }
    const topics = splitLines(topicsText)
    if (topics.length === 0) {
      return { ok: false as const, error: 'Add at least one topic to cover.' }
    }

    const plan = planStudyGroup(parsed.members, topics)
    if (plan.error) {
      return { ok: false as const, error: plan.error }
    }

    const lines: string[] = [`STUDY GROUP PLAN — ${parsed.members.length} members`, '']
    lines.push('Shared slots:')
    for (const slot of plan.slots) {
      lines.push(`  ${slot.day} ${String(Math.floor(slot.start / 60)).padStart(2, '0')}:${String(slot.start % 60).padStart(2, '0')}–${String(Math.floor(slot.end / 60)).padStart(2, '0')}:${String(slot.end % 60).padStart(2, '0')}  ${slot.members.join(', ')}`)
    }
    lines.push('')
    lines.push('Assignments:')
    for (const assignment of plan.assignments) {
      lines.push(
        `  ${assignment.topic} — ${assignment.owner} (day ${assignment.day}, ${String(Math.floor(assignment.start / 60)).padStart(2, '0')}:${String(assignment.start % 60).padStart(2, '0')})` +
          (assignment.others.length > 0 ? ` with ${assignment.others.join(', ')}` : ' — alone'),
      )
    }
    if (plan.gaps.length > 0) {
      lines.push('')
      lines.push('Gaps:')
      for (const gap of plan.gaps) lines.push(`  ${gap}`)
    }

    return {
      ok: true as const,
      error: null,
      members: parsed.members,
      errors: parsed.errors,
      plan,
      text: lines.join('\n'),
    }
  }, [membersText, topicsText])

  const reset = () => {
    setMembersText(MEMBERS_SAMPLE)
    setTopicsText(TOPICS_SAMPLE)
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Group"
        outputTitle={tool.name}
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <p className="hint">Fix the highlighted input and the plan will be rebuilt.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const plan = result.plan
  const busiest = [...plan.workload].sort((a, b) => b.topics - a.topics)[0]

  return (
    <ToolShell
      inputTitle="Group"
      outputTitle={tool.name}
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Members and availability"
            value={membersText}
            onChange={setMembersText}
            rows={8}
            placeholder={'Alex | Mon Wed | 17:00-19:00'}
            hint="One per line: name | days | time window. Add a second line for a member to give them more availability."
          />
          <TextAreaField
            label="Topics to cover"
            value={topicsText}
            onChange={setTopicsText}
            rows={6}
            placeholder={'Cell division\nPhotosynthesis'}
            hint="One topic per line. Each one is assigned to the member with the lightest load."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Members" value={result.members.length} tone="yellow" />
            <StatBox label="Shared slots" value={plan.slots.length} tone="blue" hint="two or more free" />
            <StatBox label="Topics assigned" value={plan.assignments.length} tone="mint" />
            <StatBox
              label="Gaps"
              value={plan.gaps.length + plan.uncovered.length}
              tone="coral"
              hint="nothing to cover"
            />
          </StatRow>

          {result.errors.length > 0 && <Note tone="coral">{result.errors.join(' ')}</Note>}

          {plan.uncovered.length > 0 && (
            <Note tone="coral">
              No shared slot was found for: {plan.uncovered.join(', ')}. Add more availability so two members overlap.
            </Note>
          )}

          {plan.gaps.length > 0 && (
            <Note tone="yellow">
              {plan.gaps.join(' ')}
            </Note>
          )}

          <div>
            <h3 className="font-display text-sm font-bold">Who covers what</h3>
            <div className="mt-1">
              <DataTable
                head={['Topic', 'Leads', 'Day', 'Time', 'Also there']}
                rows={plan.assignments.map((assignment) => [
                  assignment.topic,
                  assignment.owner,
                  ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][assignment.day],
                  `${String(Math.floor(assignment.start / 60)).padStart(2, '0')}:${String(
                    assignment.start % 60,
                  ).padStart(2, '0')}–${String(Math.floor(assignment.end / 60)).padStart(2, '0')}:${String(
                    assignment.end % 60,
                  ).padStart(2, '0')}`,
                  assignment.others.length > 0 ? assignment.others.join(', ') : '—',
                ])}
              />
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold">Shared slots</h3>
            {plan.slots.length === 0 ? (
              <p className="mt-1 text-sm text-ink-600">
                No two members overlap at the same time — widen the availability windows.
              </p>
            ) : (
              <ul className="mt-1 flex flex-wrap gap-2">
                {plan.slots.map((slot) => (
                  <li key={`${slot.day}-${slot.start}-${slot.end}`} className="border-2 border-ink bg-card px-2 py-1">
                    <div className="font-mono text-[13px] font-bold">
                      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][slot.day]}{' '}
                      {String(Math.floor(slot.start / 60)).padStart(2, '0')}:
                      {String(slot.start % 60).padStart(2, '0')}–{String(Math.floor(slot.end / 60)).padStart(2, '0')}:
                      {String(slot.end % 60).padStart(2, '0')}
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {slot.members.map((member) => (
                        <Tag key={member} tone="mint">
                          {member}
                        </Tag>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="font-display text-sm font-bold">Workload</h3>
            <div className="mt-1 flex flex-wrap gap-2">
              {plan.workload.map((entry) => (
                <Tag key={entry.name} tone={entry.topics === 0 ? 'coral' : 'neutral'}>
                  {entry.name}: {entry.topics} topic{entry.topics === 1 ? '' : 's'}
                </Tag>
              ))}
            </div>
            {busiest && (
              <p className="hint mt-1">
                {busiest.name} leads the most with {busiest.topics} topic{busiest.topics === 1 ? '' : 's'}.
              </p>
            )}
          </div>

          <Note tone="blue">
            Slots come from the times at least two members are free together. Each topic goes to the least-loaded
            member who is free in that slot, so the work spreads evenly.
          </Note>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.text} label="Copy plan" size="sm" />
            <DownloadButton value={result.text} filename="study-group-plan.txt" label="Download plan" size="sm" />
          </div>
        </div>
      }
    />
  )
}
