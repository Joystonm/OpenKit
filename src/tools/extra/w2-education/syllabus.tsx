import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { buildSyllabusPlan, parseSyllabus } from './lib-teaching'
import type { SyllabusModule } from './lib-teaching'
import { DataTable, Note, TextAreaField, Tag } from './ui'

const SAMPLE = `Module 1: Foundations (6h)
  - Course overview (1h)
  - Key terminology (2h)
  - How to read a paper (3h)
Module 2: Cell biology (8h)
  - Membranes and transport (4h)
  - Mitochondria (4h)
Module 3: Genetics (10h)
  - Mendelian inheritance (5h)
  - Molecular genetics (5h)`

/** One-line summary of a module for the plan table. */
function moduleSummary(module: SyllabusModule): string {
  const topics = module.topics.map((topic) => topic.name).join('; ')
  return topics.length > 0 ? topics : 'no topics listed'
}

/**
 * Syllabus builder.
 *
 * Turns a plain-text module and topic list into a week-by-week teaching
 * plan with the contact hours for each week.
 */
export default function SyllabusBuilder({ tool }: ToolComponentProps) {
  const [text, setText] = useState(SAMPLE)
  const [weeks, setWeeks] = useState('6')

  const result = useMemo(() => {
    const parsed = parseSyllabus(text)
    if (parsed.modules.length === 0) {
      return { ok: false as const, error: 'Add at least one module to build a syllabus.' }
    }
    const weekCount = Number(weeks)
    if (!Number.isFinite(weekCount) || weekCount < 1 || weekCount > 52) {
      return { ok: false as const, error: 'Choose between 1 and 52 weeks.' }
    }
    const plan = buildSyllabusPlan(parsed.modules, weekCount)
    if (plan.error) {
      return { ok: false as const, error: plan.error }
    }

    const topicCount = parsed.modules.reduce((sum, module) => sum + module.topics.length, 0)
    const moduleHours = parsed.modules.reduce((sum, module) => sum + module.hours, 0)
    const heaviest = [...plan.weeks].sort((a, b) => b.hours - a.hours)[0]
    const lightest = [...plan.weeks].sort((a, b) => a.hours - b.hours)[0]

    const lines: string[] = [
      `SYLLABUS — ${parsed.modules.length} modules, ${topicCount} topics, ${moduleHours} contact hours`,
      '',
    ]
    for (const week of plan.weeks) {
      lines.push(`Week ${week.week} — ${week.hours}h`)
      for (const entry of week.entries) {
        lines.push(`  ${entry.module.title} (${entry.hours}h)`)
        for (const topic of entry.module.topics) {
          lines.push(`    - ${topic.name} (${topic.hours}h)`)
        }
      }
      lines.push('')
    }

    return {
      ok: true as const,
      error: null,
      modules: parsed.modules,
      errors: parsed.errors,
      plan,
      topicCount,
      moduleHours,
      heaviest,
      lightest,
      text: lines.join('\n'),
    }
  }, [text, weeks])

  const reset = () => {
    setText(SAMPLE)
    setWeeks('6')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Syllabus"
        outputTitle={tool.name}
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <p className="hint">Fix the highlighted input and the plan will be recalculated.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const avgWeek = result.moduleHours / result.plan.weeks.length

  return (
    <ToolShell
      inputTitle="Syllabus"
      outputTitle={tool.name}
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Modules and topics"
            value={text}
            onChange={setText}
            rows={12}
            placeholder={'Module 1: Foundations (6h)\n  - Course overview (1h)'}
            hint="One module per line with its hour budget in brackets; indent topics below it."
          />
          <div>
            <label className="label" htmlFor="syllabus-weeks">
              Teaching weeks
            </label>
            <input
              id="syllabus-weeks"
              type="number"
              min={1}
              max={52}
              className="input"
              value={weeks}
              onChange={(event) => setWeeks(event.target.value)}
            />
            <p className="hint mt-1">Modules are spread across this many weeks.</p>
          </div>
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Contact hours" value={result.moduleHours} tone="yellow" />
            <StatBox label="Modules" value={result.modules.length} tone="blue" />
            <StatBox label="Topics" value={result.topicCount} tone="mint" />
            <StatBox label="Hours per week" value={avgWeek.toFixed(1)} tone="coral" hint="average" />
          </StatRow>

          {result.errors.length > 0 && (
            <Note tone="coral">
              {result.errors.join(' ')}
            </Note>
          )}

          <Note tone="blue">
            Each module stays whole, so a module is never split across two weeks. Weeks are balanced by contact
            hours, which is why the plan may use fewer or more weeks than you asked for.
          </Note>

          <div>
            <h3 className="font-display text-sm font-bold">Week-by-week plan</h3>
            <div className="mt-1">
              <DataTable
                head={['Week', 'Modules', 'Hours']}
                align={['left', 'left', 'right']}
                rows={result.plan.weeks.map((week) => [
                  week.week,
                  week.entries.map((entry) => entry.module.title).join(', '),
                  week.hours,
                ])}
              />
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold">Module breakdown</h3>
            <ul className="mt-1 flex flex-col gap-2">
              {result.modules.map((module) => (
                <li key={module.title} className="border-2 border-ink bg-card p-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold">{module.title}</span>
                    <Tag tone="yellow">{module.hours}h</Tag>
                  </div>
                  {module.topics.length > 0 ? (
                    <ul className="mt-1 flex flex-col gap-0.5">
                      {module.topics.map((topic) => (
                        <li key={topic.name} className="font-mono text-[13px]">
                          {topic.name} — {topic.hours}h
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[13px] text-ink-600">{moduleSummary(module)}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {result.heaviest && result.lightest && (
            <Note tone="mint">
              The heaviest week is week {result.heaviest.week} at {result.heaviest.hours}h and the lightest is week{' '}
              {result.lightest.week} at {result.lightest.hours}h — a spread of{' '}
              {Math.round((result.heaviest.hours - result.lightest.hours) * 10) / 10}h.
            </Note>
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.text} label="Copy syllabus" size="sm" />
            <DownloadButton value={result.text} filename="syllabus.txt" label="Download syllabus" size="sm" />
          </div>
        </div>
      }
    />
  )
}
