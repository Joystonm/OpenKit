import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { addMonths, savingsGoal, toNumber } from './calc-core'
import { Field, Note, Select, Steps, fmt, monthsToText, pct } from './ui'

const DEFAULTS = {
  goal: '20000',
  start: '1500',
  contribution: '250',
  rate: '4.5',
  frequency: '12',
  date: '2026-01-01',
}

const FREQUENCY_OPTIONS = [
  { value: '12', label: 'Monthly' },
  { value: '4', label: 'Quarterly' },
  { value: '1', label: 'Annually' },
]

/**
 * Savings goal calculator.
 *
 * Shows how long a target takes to reach from a starting balance and a
 * monthly contribution, and how much of the total comes from interest.
 */
export default function SavingsGoalCalculator({ tool }: ToolComponentProps) {
  const [goal, setGoal] = useState(DEFAULTS.goal)
  const [start, setStart] = useState(DEFAULTS.start)
  const [contribution, setContribution] = useState(DEFAULTS.contribution)
  const [rate, setRate] = useState(DEFAULTS.rate)
  const [frequency, setFrequency] = useState(DEFAULTS.frequency)
  const [startDate, setStartDate] = useState(DEFAULTS.date)

  const result = useMemo(() => {
    const goalValue = toNumber(goal)
    const startValue = start.trim() === '' ? 0 : toNumber(start)
    const contributionValue = contribution.trim() === '' ? 0 : toNumber(contribution)
    const rateValue = toNumber(rate)
    const compounds = Number(frequency)

    if (!Number.isFinite(goalValue) || goalValue <= 0) {
      return { ok: false as const, error: 'Enter a savings goal greater than zero.' }
    }
    if (!Number.isFinite(startValue) || startValue < 0) {
      return { ok: false as const, error: 'Enter a starting balance of zero or more.' }
    }
    if (!Number.isFinite(contributionValue) || contributionValue < 0) {
      return { ok: false as const, error: 'The monthly contribution cannot be negative.' }
    }
    if (!Number.isFinite(rateValue) || rateValue < 0 || rateValue > 100) {
      return { ok: false as const, error: 'Enter an annual interest rate between 0% and 100%.' }
    }
    if (!Number.isFinite(compounds) || compounds <= 0) {
      return { ok: false as const, error: 'Choose a compounding frequency.' }
    }
    if (startValue + contributionValue <= 0) {
      return {
        ok: false as const,
        error: 'With no starting balance and no monthly contribution the goal can never be reached.',
      }
    }

    const projection = savingsGoal({
      goal: goalValue,
      startingBalance: startValue,
      monthlyContribution: contributionValue,
      annualRatePct: rateValue,
      compoundsPerYear: compounds,
      maxMonths: 1200,
    })

    const from = new Date(`${startDate}T00:00:00`)
    const validFrom = Number.isNaN(from.getTime()) ? new Date() : from
    const targetDate = addMonths(validFrom, projection.months)

    const steps = [
      `Interest is ${pct(rateValue)} a year, credited ${FREQUENCY_OPTIONS.find((option) => option.value === frequency)?.label.toLowerCase() ?? 'monthly'}`,
      `Each month the balance earns ${pct(rateValue)} ÷ 12 = ${pct(rateValue / 12, 4)} and the contribution of ${fmt(contributionValue)} is added at the end of the month`,
      `The account starts at ${fmt(startValue)} and the goal is ${fmt(goalValue)}`,
      projection.reached
        ? `The goal is reached after ${projection.months} monthly payments (${monthsToText(projection.months)})`
        : `The goal is not reached within ${projection.months} months — it is still ${fmt(projection.shortfall)} short`,
      `Total contributed = ${fmt(startValue)} starting balance + ${fmt(projection.totalContributions)} of contributions = ${fmt(startValue + projection.totalContributions)}`,
      `Interest earned = ${fmt(projection.finalBalance)} final balance − ${fmt(startValue + projection.totalContributions)} contributed = ${fmt(projection.interestEarned)}`,
    ]

    const summary = [
      `Time to goal: ${monthsToText(projection.months)} (${projection.months} months)`,
      `Target date: ${targetDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`,
      `Total contributions: ${fmt(projection.totalContributions)}`,
      `Interest earned: ${fmt(projection.interestEarned)}`,
      `Final balance: ${fmt(projection.finalBalance)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      projection,
      targetDate,
      goal: goalValue,
      start: startValue,
      contribution: contributionValue,
      rate: rateValue,
      compounds,
      steps,
      summary,
    }
  }, [goal, start, contribution, rate, frequency, startDate])

  const reset = () => {
    setGoal(DEFAULTS.goal)
    setStart(DEFAULTS.start)
    setContribution(DEFAULTS.contribution)
    setRate(DEFAULTS.rate)
    setFrequency(DEFAULTS.frequency)
    setStartDate(DEFAULTS.date)
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Savings goal"
        outputTitle={tool.name}
        input={
          <>
            <p className="hint">Fix the highlighted input and the projection will be recalculated.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const reached = result.projection.reached
  const targetLabel = result.targetDate.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <ToolShell
      inputTitle="Savings goal"
      outputTitle={tool.name}
      input={
        <>
          <Field
            label="Goal amount"
            value={goal}
            onChange={setGoal}
            type="number"
            step="any"
            hint="What you want to have saved."
          />
          <Field
            label="Starting balance"
            value={start}
            onChange={setStart}
            type="number"
            step="any"
            hint="What is already in the account."
          />
          <Field
            label="Monthly contribution"
            value={contribution}
            onChange={setContribution}
            type="number"
            step="any"
            hint="What you add each month."
          />
          <Field
            label="Annual interest rate (%)"
            value={rate}
            onChange={setRate}
            type="number"
            step="any"
            hint="The rate the account earns."
          />
          <Select
            label="Compounding frequency"
            value={frequency}
            onChange={setFrequency}
            options={FREQUENCY_OPTIONS}
            hint="How often interest is credited."
          />
          <Field
            label="Start date"
            value={startDate}
            onChange={setStartDate}
            type="date"
            hint="Used to work out the date you hit the goal."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox
              label={reached ? 'Time to goal' : 'Projection length'}
              value={monthsToText(result.projection.months)}
              tone="yellow"
              hint={`${result.projection.months} months`}
            />
            <StatBox label="Goal date" value={targetLabel} tone="blue" />
            <StatBox label="Total contributions" value={fmt(result.projection.totalContributions)} tone="mint" />
            <StatBox label="Interest earned" value={fmt(result.projection.interestEarned)} tone="coral" />
          </StatRow>

          {!reached && (
            <Note tone="coral">
              At {fmt(result.contribution)} a month this goal is not reached within {result.projection.months} months —
              the balance would be {fmt(result.projection.shortfall)} short. Raising the contribution or the starting
              balance closes the gap.
            </Note>
          )}

          {reached && result.projection.interestEarned > 0 && (
            <Note tone="yellow">
              Interest adds {fmt(result.projection.interestEarned)} on top of what you put in — that is{' '}
              {pct(
                (result.projection.interestEarned /
                  (result.start + result.projection.totalContributions || 1)) *
                  100,
                1,
              )}{' '}
              of the final balance.
            </Note>
          )}

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="blue">
            Illustrative: the rate is assumed to stay the same, taxes and fees are ignored, and the contribution is
            assumed to be made at the end of every month.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </div>
      }
    />
  )
}
