import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { TrendingUp, Users } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import {
  buildCommunityNames,
  daysBetween,
  projectFollowerGrowth,
  weeksToReachTarget,
} from './lib'
import {
  DetailRow,
  Field,
  NumberField,
  SubHead,
  Tag,
  TemplateNotice,
  TextAreaField,
  TextField,
} from './ui'

/**
 * The community naming and follower growth tools.
 *
 * One file serves two catalogue entries; each one branches on `tool.id`.
 */
export default function SocialCommunityTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'soc-community-name-generator':
      return <CommunityNameTool />
    case 'soc-follower-growth-calculator':
      return <FollowerGrowthTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No social community tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  Community names                                                              */
/* -------------------------------------------------------------------------- */

function CommunityNameTool() {
  const [wordsText, setWordsText] = useState('espresso, roast, morning, bean')
  const [topic, setTopic] = useState('home espresso')
  const [count, setCount] = useState('10')
  const [maxLength, setMaxLength] = useState('24')

  const words = useMemo(
    () => wordsText.split(/[\n,]/).map((word) => word.trim()).filter((word) => word !== ''),
    [wordsText],
  )

  const names = useMemo(
    () =>
      buildCommunityNames({
        words,
        count: Number(count) || 10,
        maxLength: Number(maxLength) || 24,
        topic,
      }),
    [words, count, maxLength, topic],
  )

  const usable = useMemo(() => names.filter((name) => name.withinLimit && !name.reserved), [names])

  const reset = () => {
    setWordsText('espresso, roast, morning, bean')
    setTopic('home espresso')
    setCount('10')
    setMaxLength('24')
  }

  return (
    <ToolShell
      inputTitle="Your words"
      outputTitle="Name ideas"
      inputAccent="mint"
      outputAccent="yellow"
      input={
        <div className="flex flex-col gap-3">
          <TextAreaField
            id="soc-name-words"
            label="Words to combine (comma separated)"
            value={wordsText}
            onChange={setWordsText}
            rows={3}
            placeholder="espresso, roast, morning, bean"
            hint="Two or more words gives the most combinations."
          />

          <TextField
            id="soc-name-topic"
            label="What the community is about"
            value={topic}
            onChange={setTopic}
            placeholder="home espresso"
            hint="Used in the one-line description under each name."
          />

          <NumberField
            id="soc-name-count"
            label="How many names"
            value={count}
            onChange={setCount}
            min={1}
            max={40}
          />

          <NumberField
            id="soc-name-max"
            label="Maximum length"
            value={maxLength}
            onChange={setMaxLength}
            min={8}
            max={60}
            hint="Most platforms cap group names around 30 characters."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <TemplateNotice>
            Names are combined from your words using set patterns. Availability cannot be checked
            offline — the checks below are length and reserved words only, so verify on the platform
            before you commit.
          </TemplateNotice>

          {names.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" aria-hidden />}
              title="No names yet"
              description="Add two or more words to combine."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Names" value={names.length} tone="yellow" />
                <StatBox label="Usable" value={usable.length} tone="mint" hint="within limit" />
                <StatBox
                  label="Reserved word"
                  value={names.filter((name) => name.reserved).length}
                  tone="coral"
                />
                <StatBox
                  label="Too long"
                  value={names.filter((name) => !name.withinLimit).length}
                  tone="blue"
                />
              </StatRow>

              <ol className="flex flex-col gap-2">
                {names.map((name) => (
                  <li key={name.name} className="border-2 border-ink bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-bold">{name.name}</span>
                      <Tag tone="neutral">{name.length} chars</Tag>
                      {!name.withinLimit && <Tag tone="blue">over {maxLength}</Tag>}
                      {name.reserved && (
                        <Tag tone="coral">reserved: {name.reservedWord}</Tag>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-ink-600">{name.description}</p>
                    <div className="mt-2">
                      <CopyButton value={name.name} label="Copy name" size="sm" />
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  Follower growth                                                              */
/* -------------------------------------------------------------------------- */

function FollowerGrowthTool() {
  const [start, setStart] = useState('1000')
  const [rate, setRate] = useState('4')
  const [startDate, setStartDate] = useState('2026-01-05')
  const [targetDate, setTargetDate] = useState('2026-04-06')
  const [goal, setGoal] = useState('2500')

  const days = useMemo(
    () => daysBetween(startDate, targetDate),
    [startDate, targetDate],
  )

  const weeks = useMemo(() => {
    if (days === null || days <= 0) return 0
    return Math.ceil(days / 7)
  }, [days])

  const projection = useMemo(
    () =>
      projectFollowerGrowth({
        start: Number(start) || 0,
        weeklyRatePercent: Number(rate) || 0,
        weeks,
      }),
    [start, rate, weeks],
  )

  const weeksToGoal = useMemo(
    () => weeksToReachTarget(Number(start) || 0, Number(rate) || 0, Number(goal) || 0),
    [start, rate, goal],
  )

  const finalFollowers = projection.length > 0 ? projection[projection.length - 1].followers : 0
  const firstGain = projection.length > 0 ? projection[0].weeklyGain : 0
  const lastGain = projection.length > 0 ? projection[projection.length - 1].weeklyGain : 0

  const tableRows = useMemo(
    () =>
      projection
        .map(
          (row) =>
            `Week ${row.week} | ${row.followers} followers | +${row.weeklyGain} this week | +${row.cumulativeGain} total`,
        )
        .join('\n'),
    [projection],
  )

  const reset = () => {
    setStart('1000')
    setRate('4')
    setStartDate('2026-01-05')
    setTargetDate('2026-04-06')
    setGoal('2500')
  }

  return (
    <ToolShell
      inputTitle="Your numbers"
      outputTitle="Projection"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <NumberField
            id="soc-growth-start"
            label="Starting followers"
            value={start}
            onChange={setStart}
            min={0}
          />

          <Field label="Weekly growth rate (%)" htmlFor="soc-growth-rate">
            <input
              id="soc-growth-rate"
              type="number"
              step="0.5"
              min={0}
              max={100}
              className="input"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
            />
            <p className="hint mt-1">Compound growth: each week is calculated on the new total.</p>
          </Field>

          <Field label="Start date" htmlFor="soc-growth-start-date">
            <input
              id="soc-growth-start-date"
              type="date"
              className="input"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </Field>

          <Field label="Target date" htmlFor="soc-growth-target-date">
            <input
              id="soc-growth-target-date"
              type="date"
              className="input"
              value={targetDate}
              onChange={(event) => setTargetDate(event.target.value)}
            />
          </Field>

          <NumberField
            id="soc-growth-goal"
            label="Follower goal (optional)"
            value={goal}
            onChange={setGoal}
            min={0}
            hint="Used to work out how many weeks the goal takes at this rate."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {weeks === 0 ? (
            <EmptyState
              icon={<TrendingUp className="h-6 w-6" aria-hidden />}
              title="No projection yet"
              description="Set a start date and a target date after it."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Weeks" value={weeks} tone="yellow" />
                <StatBox label="Start" value={Number(start) || 0} tone="blue" hint="followers" />
                <StatBox label="End" value={finalFollowers} tone="mint" hint="followers" />
                <StatBox
                  label="Gain"
                  value={finalFollowers - (Number(start) || 0)}
                  tone="coral"
                  hint="total"
                />
              </StatRow>

              <div>
                <SubHead>How the compounding works</SubHead>
                <div className="mt-1">
                  <DetailRow
                    label="Week 1 gain"
                    value={<span className="font-mono text-[13px]">+{firstGain}</span>}
                  />
                  <DetailRow
                    label={`Week ${weeks} gain`}
                    value={<span className="font-mono text-[13px]">+{lastGain}</span>}
                  />
                  <DetailRow
                    label="Difference"
                    value={
                      <span className="font-mono text-[13px]">
                        +{lastGain - firstGain} more per week than week 1
                      </span>
                    }
                  />
                </div>
                <p className="hint mt-1">
                  The same {rate}% applies to a bigger number every week, so the weekly gain grows
                  instead of staying flat.
                </p>
              </div>

              <div>
                <SubHead>Weekly table</SubHead>
                <div className="mt-1 overflow-x-auto">
                  <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b-2 border-ink">
                        <th scope="col" className="py-1 pr-3 font-display text-[10px] uppercase tracking-widest text-ink-600">
                          Week
                        </th>
                        <th scope="col" className="py-1 pr-3 font-display text-[10px] uppercase tracking-widest text-ink-600">
                          Followers
                        </th>
                        <th scope="col" className="py-1 pr-3 font-display text-[10px] uppercase tracking-widest text-ink-600">
                          Weekly gain
                        </th>
                        <th scope="col" className="py-1 font-display text-[10px] uppercase tracking-widest text-ink-600">
                          Total gain
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {projection.map((row) => (
                        <tr key={row.week} className="border-b border-ink-100 last:border-b-0">
                          <td className="py-1 pr-3 font-mono text-[13px]">{row.week}</td>
                          <td className="py-1 pr-3 font-mono text-[13px]">{row.followers}</td>
                          <td className="py-1 pr-3 font-mono text-[13px]">+{row.weeklyGain}</td>
                          <td className="py-1 font-mono text-[13px]">+{row.cumulativeGain}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {weeksToGoal !== null && (
                <div className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
                  <p className="font-display text-xs font-bold uppercase tracking-wide">
                    Time to the goal
                  </p>
                  <p className="mt-1 text-ink-700">
                    At {rate}% a week you reach {goal} followers in {weeksToGoal} weeks —{' '}
                    {weeksToGoal <= weeks ? 'inside your target window.' : 'after your target date.'}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <CopyButton value={tableRows} label="Copy table" size="sm" />
              </div>
            </>
          )}
        </div>
      }
    />
  )
}
