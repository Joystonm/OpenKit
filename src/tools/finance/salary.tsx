import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DataTable, Field, Note, Select, Steps, fmt, toNum } from './ui'

/**
 * Salary converter.
 *
 * Works in both directions: annual salary to every other unit, and hourly
 * rate back up to a yearly figure, using a working year you can configure
 * (contracted weeks, days per week, hours per day).
 */
export default function SalaryCalculator({ tool }: ToolComponentProps) {
  const [mode, setMode] = useState('annual')
  const [annual, setAnnual] = useState('60000')
  const [hourly, setHourly] = useState('30')
  const [weeks, setWeeks] = useState('52')
  const [days, setDays] = useState('5')
  const [hoursPerDay, setHoursPerDay] = useState('8')

  const result = useMemo(() => {
    const w = toNum(weeks)
    const d = toNum(days)
    const h = toNum(hoursPerDay)

    if (!Number.isFinite(w) || w <= 0) return { ok: false as const, error: 'Enter the number of working weeks per year (greater than zero).' }
    if (!Number.isFinite(d) || d <= 0) return { ok: false as const, error: 'Enter the number of working days per week (greater than zero).' }
    if (!Number.isFinite(h) || h <= 0) return { ok: false as const, error: 'Enter the number of hours worked per day (greater than zero).' }
    if (w > 53 || d > 7 || h > 24) return { ok: false as const, error: 'Those working-year figures look unrealistic — check the values.' }

    const workingDays = w * d
    const workingHours = workingDays * h

    let annualValue: number
    if (mode === 'annual') {
      const a = toNum(annual)
      if (!Number.isFinite(a)) return { ok: false as const, error: 'Enter an annual salary.' }
      if (a < 0) return { ok: false as const, error: 'The annual salary cannot be negative.' }
      annualValue = a
    } else {
      const rate = toNum(hourly)
      if (!Number.isFinite(rate)) return { ok: false as const, error: 'Enter an hourly rate.' }
      if (rate < 0) return { ok: false as const, error: 'The hourly rate cannot be negative.' }
      annualValue = rate * workingHours
    }

    const monthly = annualValue / 12
    const weekly = annualValue / w
    const daily = annualValue / workingDays
    const hourlyRate = annualValue / workingHours

    const rows: (string | number)[][] = [
      ['Annual', fmt(annualValue), `${fmt(workingHours, 0)} working hours`],
      ['Monthly (12 months)', fmt(monthly), `${fmt(annualValue / 12 / 4, 2)} per 4-week month`],
      ['Weekly', fmt(weekly), `${fmt(workingDays, 0)} working days`],
      ['Daily', fmt(daily), `${fmt(h, 2)} hours per day`],
      ['Hourly', fmt(hourlyRate, 2), `${fmt(workingHours, 0)} hours per year`],
    ]

    const steps = [
      `Working days per year = ${fmt(w, 0)} weeks × ${fmt(d, 0)} days = ${fmt(workingDays, 0)} days`,
      `Working hours per year = ${fmt(workingDays, 0)} days × ${fmt(h, 2)} hours = ${fmt(workingHours, 0)} hours`,
      `Monthly = Annual ÷ 12 = ${fmt(annualValue)} ÷ 12 = ${fmt(monthly)}`,
      `Weekly = Annual ÷ ${fmt(w, 0)} weeks = ${fmt(annualValue)} ÷ ${fmt(w, 0)} = ${fmt(weekly)}`,
      `Daily = Annual ÷ ${fmt(workingDays, 0)} days = ${fmt(annualValue)} ÷ ${fmt(workingDays, 0)} = ${fmt(daily)}`,
      `Hourly = Annual ÷ ${fmt(workingHours, 0)} hours = ${fmt(annualValue)} ÷ ${fmt(workingHours, 0)} = ${fmt(hourlyRate, 2)}`,
    ]

    const summary = [
      `Annual: ${fmt(annualValue)}`,
      `Monthly: ${fmt(monthly)}`,
      `Weekly: ${fmt(weekly)}`,
      `Daily: ${fmt(daily)}`,
      `Hourly: ${fmt(hourlyRate, 2)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      annual: annualValue,
      monthly,
      weekly,
      daily,
      hourly: hourlyRate,
      workingHours,
      workingDays,
      rows,
      steps,
      summary,
    }
  }, [mode, annual, hourly, weeks, days, hoursPerDay])

  const reset = () => {
    setMode('annual')
    setAnnual('60000')
    setHourly('30')
    setWeeks('52')
    setDays('5')
    setHoursPerDay('8')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Pay"
        outputTitle={tool.name}
        input={
          <>
            <Select
              label="Start from"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'annual', label: 'An annual salary' },
                { value: 'hourly', label: 'An hourly rate' },
              ]}
            />
            <Field label="Annual salary" value={annual} onChange={setAnnual} type="number" step="any" />
            <Field label="Hourly rate" value={hourly} onChange={setHourly} type="number" step="any" />
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Pay"
      outputTitle={tool.name}
      input={
        <>
          <Select
            label="Start from"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'annual', label: 'An annual salary' },
              { value: 'hourly', label: 'An hourly rate' },
            ]}
          />
          {mode === 'annual' ? (
            <Field
              label="Annual salary"
              value={annual}
              onChange={setAnnual}
              type="number"
              step="any"
              hint="Gross annual pay before tax and deductions."
            />
          ) : (
            <Field
              label="Hourly rate"
              value={hourly}
              onChange={setHourly}
              type="number"
              step="any"
              hint="Hourly pay before tax and deductions."
            />
          )}
          <Field
            label="Working weeks per year"
            value={weeks}
            onChange={setWeeks}
            type="number"
            step="1"
            hint="52 is the usual assumption; use your contracted weeks."
          />
          <Field label="Working days per week" value={days} onChange={setDays} type="number" step="1" />
          <Field label="Hours worked per day" value={hoursPerDay} onChange={setHoursPerDay} type="number" step="0.5" />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Annual" value={fmt(result.annual)} tone="yellow" />
            <StatBox label="Monthly" value={fmt(result.monthly)} tone="blue" />
            <StatBox label="Weekly" value={fmt(result.weekly)} tone="mint" />
            <StatBox label="Daily" value={fmt(result.daily)} tone="coral" />
          </StatRow>
          <StatRow>
            <StatBox label="Hourly" value={fmt(result.hourly, 2)} hint={`${fmt(result.workingHours, 0)} hours per year`} />
          </StatRow>

          <DataTable head={['Period', 'Amount', 'Based on']} rows={result.rows} align={['left', 'right', 'right']} />

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="yellow">
            These are gross figures — tax, pension and other deductions are not subtracted. The default working year is
            52 weeks × 5 days × 8 hours, which ignores holidays, so a 37.5-hour week gives a slightly higher hourly
            rate for the same salary. Adjust the working year to match your contract.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </>
      }
    />
  )
}
