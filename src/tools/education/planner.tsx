import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button, IconButton } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, SelectField, StepLine, SubHead, TableWrap } from './ui'

const DAY_MS = 24 * 60 * 60 * 1000

function startOfToday(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS)
}

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}

function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS)
}

/* ------------------------------------------------------------------ */
/* Study Session Planner                                               */
/* ------------------------------------------------------------------ */

interface Subject {
  id: number
  name: string
  examDate: string
  difficulty: string
}

interface SubjectPlan {
  subject: Subject
  daysUntilExam: number
  urgency: number
  weight: number
  share: number
  hoursPerWeek: number
  sessionsPerWeek: number
  sessionLengthHours: number
  sessions: { date: Date; hours: number }[]
}

function StudySessionPlanner(_props: ToolComponentProps) {
  const [subjects, setSubjects] = useState<Subject[]>([
    { id: 1, name: 'Mathematics', examDate: '', difficulty: '5' },
    { id: 2, name: 'Biology', examDate: '', difficulty: '3' },
    { id: 3, name: 'History', examDate: '', difficulty: '2' },
  ])
  const [weeklyHours, setWeeklyHours] = useState('10')
  const [sessionLength, setSessionLength] = useState('1')

  const update = (id: number, patch: Partial<Subject>) => {
    setSubjects((previous) =>
      previous.map((subject) => (subject.id === id ? { ...subject, ...patch } : subject)),
    )
  }

  const plan = useMemo(() => {
    const today = startOfToday()
    const errors: string[] = []
    const hours = Number(weeklyHours)
    const length = Number(sessionLength)

    if (!Number.isFinite(hours) || hours <= 0) errors.push('Weekly study hours must be a positive number.')
    if (!Number.isFinite(length) || length <= 0) errors.push('Session length must be a positive number.')

    const parsed = subjects.map((subject) => {
      const exam = subject.examDate ? new Date(`${subject.examDate}T00:00:00`) : null
      const daysUntilExam = exam ? daysBetween(today, exam) : 30
      if (exam && Number.isNaN(exam.getTime())) {
        errors.push(`"${subject.name || 'Untitled'}" has an invalid exam date.`)
      }
      if (exam && daysUntilExam < 0) {
        errors.push(`"${subject.name || 'Untitled'}" has an exam date in the past.`)
      }
      const difficulty = Math.min(5, Math.max(1, Number(subject.difficulty) || 1))
      return { subject, daysUntilExam, difficulty }
    })

    const weights = parsed.map((entry) => {
      // Urgency rises as the exam approaches: 1 / days away, floored at one day.
      const urgency = 1 / Math.max(1, entry.daysUntilExam)
      return { ...entry, urgency, weight: entry.difficulty * urgency }
    })

    const totalWeight = weights.reduce((sum, entry) => sum + entry.weight, 0)

    const ordered = [...weights].sort((a, b) => a.daysUntilExam - b.daysUntilExam)

    const plans: SubjectPlan[] = ordered.map((entry) => {
      const share = totalWeight > 0 ? entry.weight / totalWeight : 0
      const hoursPerWeek = Number.isFinite(hours) ? hours * share : 0
      const sessionsPerWeek = Math.max(1, Math.round(hoursPerWeek / (Number.isFinite(length) ? length : 1)))
      const sessionLengthHours = Number.isFinite(length) ? length : 1
      const sessions: { date: Date; hours: number }[] = []
      for (let index = 0; index < sessionsPerWeek; index += 1) {
        const offset = sessionsPerWeek === 1 ? 0 : Math.round((index * 7) / sessionsPerWeek)
        sessions.push({ date: addDays(today, offset), hours: sessionLengthHours })
      }
      return {
        subject: entry.subject,
        daysUntilExam: entry.daysUntilExam,
        urgency: entry.urgency,
        weight: entry.weight,
        share,
        hoursPerWeek,
        sessionsPerWeek,
        sessionLengthHours,
        sessions,
      }
    })

    return { plans, errors, today }
  }, [subjects, weeklyHours, sessionLength])

  const report = useMemo(() => {
    const lines = ['Study plan', '']
    for (const entry of plan.plans) {
      lines.push(`${entry.subject.name || 'Untitled'} — ${entry.daysUntilExam} days left`)
      lines.push(
        `  ${entry.hoursPerWeek.toFixed(1)} h/week over ${entry.sessionsPerWeek} session${
          entry.sessionsPerWeek === 1 ? '' : 's'
        }`,
      )
      for (const session of entry.sessions) {
        lines.push(`    ${formatDate(session.date)} — ${session.hours} h`)
      }
    }
    lines.push('')
    lines.push('Allocation: hours share = difficulty × urgency ÷ total, urgency = 1 / days until the exam.')
    return lines.join('\n')
  }, [plan])

  const totalHours = plan.plans.reduce((sum, entry) => sum + entry.hoursPerWeek, 0)

  return (
    <ToolShell
      inputTitle="Subjects"
      outputTitle="Study plan"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="flex flex-col gap-2">
            {subjects.map((subject, index) => (
              <div
                key={subject.id}
                className="flex flex-col gap-2 border-2 border-ink bg-card p-3 sm:flex-row sm:items-end"
              >
                <div className="min-w-0 flex-1">
                  <Field
                    label={`Subject ${index + 1}`}
                    value={subject.name}
                    onChange={(value) => update(subject.id, { name: value })}
                    placeholder="Mathematics"
                  />
                </div>
                <div className="w-full sm:w-40">
                  <Field
                    label="Exam date"
                    value={subject.examDate}
                    onChange={(value) => update(subject.id, { examDate: value })}
                    type="date"
                  />
                </div>
                <div className="w-full sm:w-28">
                  <Field
                    label="Difficulty 1-5"
                    value={subject.difficulty}
                    onChange={(value) => update(subject.id, { difficulty: value })}
                    type="number"
                    min={1}
                    max={5}
                  />
                </div>
                <IconButton
                  label={`Remove subject ${index + 1}`}
                  variant="danger"
                  onClick={() =>
                    setSubjects((previous) => previous.filter((item) => item.id !== subject.id))
                  }
                >
                  ×
                </IconButton>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Study hours available per week"
              value={weeklyHours}
              onChange={setWeeklyHours}
              type="number"
              min={1}
              max={80}
            />
            <Field
              label="Length of one session (hours)"
              value={sessionLength}
              onChange={setSessionLength}
              type="number"
              min={0.25}
              max={8}
              step={0.25}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() =>
                setSubjects((previous) => [
                  ...previous,
                  {
                    id: previous.length + 1,
                    name: '',
                    examDate: '',
                    difficulty: '3',
                  },
                ])
              }
            >
              Add subject
            </Button>
            <Button variant="default" onClick={() => setSubjects([])}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {plan.errors.length > 0 && (
            <ErrorState title="Check the plan details" message={plan.errors.join(' ')} />
          )}

          {plan.plans.length === 0 ? (
            <p className="text-sm text-ink-400">Add a subject to build a study plan.</p>
          ) : (
            <>
              <StatRow>
                <StatBox label="Subjects" value={plan.plans.length} tone="yellow" />
                <StatBox label="Hours per week" value={`${totalHours.toFixed(1)} h`} tone="blue" />
                <StatBox
                  label="Sessions per week"
                  value={plan.plans.reduce((sum, entry) => sum + entry.sessionsPerWeek, 0)}
                  tone="coral"
                />
                <StatBox
                  label="Next exam"
                  value={
                    plan.plans.reduce((min, entry) => Math.min(min, entry.daysUntilExam), Infinity) === Infinity
                      ? '—'
                      : `${Math.min(...plan.plans.map((entry) => entry.daysUntilExam))} days`
                  }
                  tone="mint"
                />
              </StatRow>

              <div className="border-2 border-ink bg-card p-4">
                <SubHead>Allocation method</SubHead>
                <div className="mt-2 flex flex-col gap-2 font-mono text-[13px]">
                  <StepLine>
                    urgency = 1 ÷ max(1, days until the exam) — closer exams score higher
                  </StepLine>
                  <StepLine>weight = difficulty × urgency</StepLine>
                  <StepLine>hours per week = total weekly hours × (weight ÷ total weight)</StepLine>
                  <StepLine>
                    sessions per week = max(1, round(hours per week ÷ session length))
                  </StepLine>
                </div>
              </div>

              <div>
                <SubHead>Plan</SubHead>
                <TableWrap className="mt-2">
                  <thead>
                    <tr className="border-b-2 border-ink text-left">
                      <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Subject</th>
                      <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Days left</th>
                      <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Difficulty</th>
                      <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Share</th>
                      <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Hours/wk</th>
                      <th className="py-1.5 font-display text-xs uppercase tracking-wide">Sessions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.plans.map((entry) => (
                      <tr key={entry.subject.id} className="border-b border-ink-200">
                        <td className="py-1 pr-3">{entry.subject.name || 'Untitled'}</td>
                        <td className="py-1 pr-3 font-mono">{entry.daysUntilExam}</td>
                        <td className="py-1 pr-3 font-mono">{entry.subject.difficulty}</td>
                        <td className="py-1 pr-3 font-mono">{(entry.share * 100).toFixed(1)}%</td>
                        <td className="py-1 pr-3 font-mono">{entry.hoursPerWeek.toFixed(1)}</td>
                        <td className="py-1 font-mono">{entry.sessionsPerWeek}</td>
                      </tr>
                    ))}
                  </tbody>
                </TableWrap>
              </div>

              {plan.plans.map((entry) => (
                <div key={entry.subject.id} className="border-2 border-ink bg-card p-3">
                  <SubHead>
                    {entry.subject.name || 'Untitled'} — {entry.sessionsPerWeek} session
                    {entry.sessionsPerWeek === 1 ? '' : 's'} per week
                  </SubHead>
                  <ul className="mt-2 flex flex-col gap-1 text-sm">
                    {entry.sessions.map((session, index) => (
                      <li key={index} className="flex flex-wrap items-center gap-2">
                        <span className="chip">{formatDate(session.date)}</span>
                        <span className="text-ink-600">{session.hours} h session</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <div className="flex flex-wrap gap-2">
                <CopyButton value={report} label="Copy plan" size="sm" />
                <DownloadButton value={report} filename="study-plan.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Spaced Repetition Scheduler                                         */
/* ------------------------------------------------------------------ */

const LEITNER_INTERVALS = [1, 2, 4, 8, 16]

interface Sm2Result {
  error: string | null
  steps: string[]
  newEase: number | null
  newReps: number | null
  newInterval: number | null
  nextReview: Date | null
  qualityLabel: string
}

interface LeitnerResult {
  error: string | null
  currentBox: number | null
  passed: boolean
  newBox: number | null
  days: number | null
  nextReview: Date | null
  steps: string[]
}

function SpacedRepetitionScheduler(_props: ToolComponentProps) {
  const [mode, setMode] = useState<'sm2' | 'leitner'>('sm2')
  const [ease, setEase] = useState('2.5')
  const [repetitions, setRepetitions] = useState('2')
  const [interval, setIntervalValue] = useState('6')
  const [quality, setQuality] = useState('5')
  const [box, setBox] = useState('1')
  const [cardName, setCardName] = useState('Photosynthesis')

  const sm2 = useMemo<Sm2Result>(() => {
    const ef = Number(ease)
    const reps = Number(repetitions)
    const previousInterval = Number(interval)
    const q = Number(quality)
    const problems: string[] = []

    if (!Number.isFinite(ef) || ef < 1.3) problems.push('The ease factor must be 1.3 or more.')
    if (!Number.isFinite(reps) || reps < 0) problems.push('The repetition count cannot be negative.')
    if (!Number.isFinite(previousInterval) || previousInterval < 0) {
      problems.push('The current interval cannot be negative.')
    }
    if (!Number.isFinite(q) || q < 0 || q > 5) problems.push('The quality rating must be between 0 and 5.')
    if (problems.length > 0) {
      return {
        error: problems.join(' '),
        steps: [],
        newEase: null,
        newReps: null,
        newInterval: null,
        nextReview: null,
        qualityLabel: '',
      }
    }

    const newEase = Math.max(
      1.3,
      ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)),
    )
    const steps: string[] = []
    steps.push(`Ease factor: EF' = ${ef} + (0.1 − (5 − ${q})(0.08 + (5 − ${q}) × 0.02))`)
    steps.push(
      `         = ${ef} + (0.1 − ${(5 - q).toFixed(0)}(0.08 + ${(5 - q).toFixed(0)} × 0.02)) = ${newEase.toFixed(2)}`,
    )

    let newReps: number
    let newInterval: number
    if (q < 3) {
      newReps = 0
      newInterval = 1
      steps.push(`Quality ${q} is below 3, so the card restarts: repetitions = 0, interval = 1 day.`)
    } else {
      newReps = reps + 1
      if (newReps === 1) {
        newInterval = 1
        steps.push('First successful repetition → interval = 1 day.')
      } else if (newReps === 2) {
        newInterval = 6
        steps.push('Second successful repetition → interval = 6 days.')
      } else {
        newInterval = Math.round(previousInterval * newEase)
        steps.push(
          `Third or later repetition → interval = round(${previousInterval} × ${newEase.toFixed(2)}) = ${newInterval} days.`,
        )
      }
    }

    const nextReview = addDays(startOfToday(), newInterval)
    steps.push(`Repetitions: ${reps} → ${newReps}`)
    steps.push(`Next review: ${nextReview.toLocaleDateString()}`)

    return {
      error: null,
      steps,
      newEase,
      newReps,
      newInterval,
      nextReview,
      qualityLabel:
        q < 3 ? 'Again' : q === 3 ? 'Hard' : q === 4 ? 'Good' : 'Easy',
    }
  }, [ease, repetitions, interval, quality])

  const leitner = useMemo<LeitnerResult>(() => {
    const currentBox = Math.min(5, Math.max(1, Number(box) || 1))
    const q = Number(quality)
    if (!Number.isFinite(q) || q < 0 || q > 5) {
      return {
        error: 'The quality rating must be between 0 and 5.',
        currentBox: null,
        passed: false,
        newBox: null,
        days: null,
        nextReview: null,
        steps: [],
      }
    }
    const passed = q >= 3
    const newBox = passed ? Math.min(5, currentBox + 1) : 1
    const days = LEITNER_INTERVALS[newBox - 1]
    const nextReview = addDays(startOfToday(), days)
    return {
      error: null,
      currentBox,
      passed,
      newBox,
      days,
      nextReview,
      steps: [
        `Current box: ${currentBox} (interval ${LEITNER_INTERVALS[currentBox - 1]} day${
          LEITNER_INTERVALS[currentBox - 1] === 1 ? '' : 's'
        })`,
        passed
          ? `Answer was correct → move to box ${newBox}`
          : `Answer was wrong → drop back to box 1`,
        `Box ${newBox} interval = ${days} day${days === 1 ? '' : 's'}`,
        `Next review: ${nextReview.toLocaleDateString()}`,
      ],
    }
  }, [box, quality])

  const active = mode === 'sm2' ? sm2 : leitner

  const report = useMemo(() => {
    if (mode === 'sm2') {
      if (sm2.error) return ''
      return [
        `Card: ${cardName || 'Untitled card'}`,
        `Ease factor: ${Number(ease)} → ${sm2.newEase === null ? '—' : sm2.newEase.toFixed(2)}`,
        `Repetitions: ${repetitions} → ${sm2.newReps ?? '—'}`,
        `Interval: ${interval} → ${sm2.newInterval ?? '—'} days`,
        `Next review: ${sm2.nextReview ? sm2.nextReview.toLocaleDateString() : '—'}`,
        '',
        ...sm2.steps,
      ].join('\n')
    }
    if (leitner.error) return ''
    return [
      `Card: ${cardName || 'Untitled card'}`,
      `Box: ${leitner.currentBox ?? '—'} → ${leitner.newBox ?? '—'}`,
      `Interval: ${leitner.days ?? '—'} days`,
      `Next review: ${leitner.nextReview ? leitner.nextReview.toLocaleDateString() : '—'}`,
      '',
      ...leitner.steps,
    ].join('\n')
  }, [mode, sm2, leitner, ease, repetitions, interval, cardName])

  return (
    <ToolShell
      inputTitle="Card"
      outputTitle="Schedule"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Card or deck name"
            value={cardName}
            onChange={setCardName}
            placeholder="Photosynthesis"
          />
          <SelectField
            label="Scheduling method"
            value={mode}
            onChange={(value) => setMode(value as 'sm2' | 'leitner')}
            options={[
              { value: 'sm2', label: 'SM-2 (SuperMemo 2)' },
              { value: 'leitner', label: 'Leitner box system' },
            ]}
            hint="SM-2 adjusts an ease factor; Leitner moves the card between five fixed boxes."
          />

          {mode === 'sm2' ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field
                  label="Current ease factor"
                  value={ease}
                  onChange={setEase}
                  type="number"
                  min={1.3}
                  step={0.1}
                  hint="Starts at 2.5 and never drops below 1.3."
                />
                <Field
                  label="Repetition count"
                  value={repetitions}
                  onChange={setRepetitions}
                  type="number"
                  min={0}
                />
              </div>
              <Field
                label="Current interval (days)"
                value={interval}
                onChange={setIntervalValue}
                type="number"
                min={0}
              />
            </>
          ) : (
            <Field
              label="Current Leitner box (1-5)"
              value={box}
              onChange={setBox}
              type="number"
              min={1}
              max={5}
              hint={`Intervals: ${LEITNER_INTERVALS.map((days, index) => `box ${index + 1} = ${days}d`).join(', ')}.`}
            />
          )}

          <SelectField
            label="Quality of this review (0-5)"
            value={quality}
            onChange={setQuality}
            options={[
              { value: '0', label: '0 — completely wrong' },
              { value: '1', label: '1 — wrong, but remembered a little' },
              { value: '2', label: '2 — wrong, but almost remembered' },
              { value: '3', label: '3 — correct with serious difficulty' },
              { value: '4', label: '4 — correct with some difficulty' },
              { value: '5', label: '5 — perfect, instant recall' },
            ]}
            hint="In SM-2 a score below 3 restarts the card. Leitner treats 3 or more as a pass."
          />

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setMode('sm2')
                setEase('2.5')
                setRepetitions('2')
                setIntervalValue('6')
                setQuality('5')
                setBox('1')
              }}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {active.error && <ErrorState title="Check the values" message={active.error} />}

          {!active.error && mode === 'sm2' && !sm2.error && (
            <>
              <StatRow>
                <StatBox
                  label="New ease factor"
                  value={sm2.newEase === null ? '—' : sm2.newEase.toFixed(2)}
                  tone="yellow"
                />
                <StatBox label="Repetitions" value={sm2.newReps ?? '—'} tone="blue" />
                <StatBox label="Interval" value={`${sm2.newInterval ?? '—'} days`} tone="coral" />
                <StatBox
                  label="Next review"
                  value={sm2.nextReview ? sm2.nextReview.toLocaleDateString() : '—'}
                  tone="mint"
                  hint={sm2.qualityLabel}
                />
              </StatRow>
              <div className="border-2 border-ink bg-card p-4">
                <SubHead>Working</SubHead>
                <div className="mt-2 flex flex-col gap-2 font-mono text-[13px]">
                  {sm2.steps.map((step) => (
                    <StepLine key={step}>{step}</StepLine>
                  ))}
                </div>
              </div>
            </>
          )}

          {!active.error && mode === 'leitner' && !leitner.error && (
            <>
              <StatRow>
                <StatBox
                  label="Box"
                  value={`${leitner.currentBox ?? '—'} → ${leitner.newBox ?? '—'}`}
                  tone="yellow"
                />
                <StatBox label="Interval" value={`${leitner.days ?? '—'} days`} tone="blue" />
                <StatBox label="Result" value={leitner.passed ? 'Passed' : 'Reset'} tone="coral" />
                <StatBox
                  label="Next review"
                  value={leitner.nextReview ? leitner.nextReview.toLocaleDateString() : '—'}
                  tone="mint"
                />
              </StatRow>
              <div className="border-2 border-ink bg-card p-4">
                <SubHead>Working</SubHead>
                <div className="mt-2 flex flex-col gap-2 font-mono text-[13px]">
                  {leitner.steps.map((step) => (
                    <StepLine key={step}>{step}</StepLine>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={report} label="Copy schedule" size="sm" />
            <DownloadButton value={report} filename="review-schedule.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Exam Countdown                                                      */
/* ------------------------------------------------------------------ */

function ExamCountdown(_props: ToolComponentProps) {
  const [examName, setExamName] = useState('Final exam')
  const [when, setWhen] = useState('')
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const target = useMemo(() => (when ? new Date(when) : null), [when])

  const countdown = useMemo(() => {
    if (!target) return null
    if (Number.isNaN(target.getTime())) return { error: 'That date and time could not be read.' }
    const remaining = target.getTime() - now
    if (remaining < 0) {
      return { error: null, past: true, days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 }
    }
    const totalSeconds = Math.floor(remaining / 1000)
    return {
      error: null,
      past: false,
      days: Math.floor(totalSeconds / 86400),
      hours: Math.floor((totalSeconds % 86400) / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: totalSeconds % 60,
      total: totalSeconds,
    }
  }, [target, now])

  const recommendation = useMemo(() => {
    if (!target || Number.isNaN(target.getTime())) return null
    const days = Math.max(0, Math.ceil((target.getTime() - now) / DAY_MS))
    let sessionsPerWeek: number
    if (days >= 28) sessionsPerWeek = 3
    else if (days >= 21) sessionsPerWeek = 4
    else if (days >= 14) sessionsPerWeek = 5
    else if (days >= 7) sessionsPerWeek = 6
    else if (days >= 4) sessionsPerWeek = 8
    else if (days >= 1) sessionsPerWeek = 10
    else sessionsPerWeek = 12
    const weeks = Math.max(1, Math.ceil(days / 7))
    return {
      days,
      weeks,
      sessionsPerWeek,
      totalSessions: sessionsPerWeek * weeks,
      hoursPerWeek: sessionsPerWeek,
    }
  }, [target, now])

  const report = useMemo(() => {
    if (!countdown || countdown.error) return ''
    const lines = [
      `Exam: ${examName || 'Untitled exam'}`,
      `Date: ${target ? target.toLocaleString() : '—'}`,
      countdown.past
        ? 'The exam time has passed.'
        : `Time left: ${countdown.days} days, ${countdown.hours} hours, ${countdown.minutes} minutes, ${countdown.seconds} seconds`,
    ]
    if (recommendation) {
      lines.push('')
      lines.push(`${recommendation.days} days (${recommendation.weeks} weeks) until the exam`)
      lines.push(`Recommended: ${recommendation.sessionsPerWeek} sessions per week, about 1 hour each`)
      lines.push(`That is roughly ${recommendation.totalSessions} sessions in total.`)
    }
    return lines.join('\n')
  }, [countdown, recommendation, examName, target])

  return (
    <ToolShell
      inputTitle="Exam"
      outputTitle="Countdown"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <Field
            label="Exam name"
            value={examName}
            onChange={setExamName}
            placeholder="Final exam"
          />
          <Field
            label="Exam date and time"
            value={when}
            onChange={setWhen}
            type="datetime-local"
            hint="Uses your device's local time zone."
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                const date = new Date(Date.now() + 7 * DAY_MS)
                date.setHours(9, 0, 0, 0)
                const pad = (value: number) => String(value).padStart(2, '0')
                setWhen(
                  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
                    date.getHours(),
                  )}:${pad(date.getMinutes())}`,
                )
              }}
            >
              One week from now
            </Button>
            <Button variant="default" onClick={() => setWhen('')}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {countdown?.error && <ErrorState title="Check the date" message={countdown.error} />}

          {!countdown && (
            <p className="text-sm text-ink-400">
              Pick an exam date and time to start the countdown.
            </p>
          )}

          {countdown && !countdown.error && (
            <>
              {countdown.past ? (
                <div className="border-2 border-ink bg-accent-coral/40 p-4 font-display text-lg font-bold">
                  The exam time has passed.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { label: 'Days', value: countdown.days },
                    { label: 'Hours', value: countdown.hours },
                    { label: 'Minutes', value: countdown.minutes },
                    { label: 'Seconds', value: countdown.seconds },
                  ].map((part) => (
                    <div key={part.label} className="border-2 border-ink bg-accent-yellow px-3 py-2 text-center">
                      <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                        {part.label}
                      </div>
                      <div className="font-display text-2xl font-bold leading-tight">
                        {String(part.value).padStart(2, '0')}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {recommendation && (
                <>
                  <StatRow>
                    <StatBox label="Days left" value={recommendation.days} tone="yellow" />
                    <StatBox label="Weeks left" value={recommendation.weeks} tone="blue" />
                    <StatBox
                      label="Sessions per week"
                      value={recommendation.sessionsPerWeek}
                      tone="coral"
                    />
                    <StatBox
                      label="Total sessions"
                      value={recommendation.totalSessions}
                      tone="mint"
                      hint="Across the whole run-in"
                    />
                  </StatRow>

                  <div className="border-2 border-ink bg-card p-4">
                    <SubHead>Suggested study plan</SubHead>
                    <div className="mt-2 flex flex-col gap-2 font-mono text-[13px]">
                      <StepLine>28+ days left → 3 sessions per week</StepLine>
                      <StepLine>21–27 days → 4 · 14–20 days → 5 · 7–13 days → 6</StepLine>
                      <StepLine>4–6 days → 8 · 1–3 days → 10 · exam day → 12</StepLine>
                      <StepLine>
                        About 1 hour per session, so roughly {recommendation.hoursPerWeek} h of study each week.
                      </StepLine>
                    </div>
                    <p className="mt-2 text-xs text-ink-600">
                      This is a simple reminder, not a tailored course — adjust it to your own pace.
                    </p>
                  </div>
                </>
              )}

              <div className="flex flex-wrap gap-2">
                <CopyButton value={report} label="Copy plan" size="sm" />
                <DownloadButton value={report} filename="exam-countdown.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}

export default function EducationPlannerTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'spaced-repetition-scheduler':
      return <SpacedRepetitionScheduler tool={tool} />
    case 'exam-countdown':
      return <ExamCountdown tool={tool} />
    default:
      return <StudySessionPlanner tool={tool} />
  }
}
