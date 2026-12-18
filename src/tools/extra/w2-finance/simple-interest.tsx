import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { compareInterestRates, toNumber } from './calc-core'
import { DataTable, Field, Note, Steps, fmt, pct } from './ui'

const DEFAULTS = {
  principal: '10000',
  rate: '5',
  years: '10',
  contribution: '200',
}

/**
 * Simple interest calculator.
 *
 * Puts simple interest, simple interest with regular contributions and
 * compound interest side by side so the difference is obvious.
 */
export default function SimpleInterestCalculator({ tool }: ToolComponentProps) {
  const [principal, setPrincipal] = useState(DEFAULTS.principal)
  const [rate, setRate] = useState(DEFAULTS.rate)
  const [years, setYears] = useState(DEFAULTS.years)
  const [contribution, setContribution] = useState(DEFAULTS.contribution)

  const result = useMemo(() => {
    const principalValue = toNumber(principal)
    const rateValue = toNumber(rate)
    const yearsValue = toNumber(years)
    const contributionValue = contribution.trim() === '' ? 0 : toNumber(contribution)

    if (!Number.isFinite(principalValue) || principalValue <= 0) {
      return { ok: false as const, error: 'Enter an amount greater than zero.' }
    }
    if (!Number.isFinite(rateValue) || rateValue < 0 || rateValue > 100) {
      return { ok: false as const, error: 'Enter an annual rate between 0% and 100%.' }
    }
    if (!Number.isFinite(yearsValue) || yearsValue <= 0 || yearsValue > 100) {
      return { ok: false as const, error: 'Enter a period between 1 and 100 years.' }
    }
    if (!Number.isFinite(contributionValue) || contributionValue < 0) {
      return { ok: false as const, error: 'The monthly contribution cannot be negative.' }
    }

    const comparison = compareInterestRates({
      principal: principalValue,
      annualRatePct: rateValue,
      years: yearsValue,
      monthlyContribution: contributionValue,
    })

    const contributions = contributionValue * comparison.months
    const compoundAdvantage = comparison.compoundTotal - comparison.simpleWithContributionsTotal

    const steps = [
      `Simple interest = P × r × t = ${fmt(principalValue)} × ${pct(rateValue)} × ${yearsValue} = ${fmt(comparison.simpleInterest)}`,
      `Contributions of ${fmt(contributionValue)} a month for ${comparison.months} months add up to ${fmt(contributions)}`,
      `Under the simple model a contribution only earns interest for the time it is invested, which adds ${fmt(comparison.contributionInterest)}`,
      `Simple interest with contributions = ${fmt(comparison.simpleInterest)} + ${fmt(comparison.contributionInterest)} = ${fmt(comparison.simpleWithContributionsInterest)}`,
      `Under the compound model the monthly rate is ${pct(rateValue)} ÷ 12 = ${pct(rateValue / 12, 4)} and the effective annual rate is ${pct(comparison.compoundEffectiveRatePct, 4)}`,
      `Compound interest = ${fmt(comparison.compoundTotal)} final balance − ${fmt(principalValue)} principal − ${fmt(contributions)} contributions = ${fmt(comparison.compoundInterest)}`,
    ]

    const summary = [
      `Simple interest: ${fmt(comparison.simpleInterest)}`,
      `Simple interest with contributions: ${fmt(comparison.simpleWithContributionsInterest)}`,
      `Compound interest: ${fmt(comparison.compoundInterest)}`,
      `Compound beats simple by: ${fmt(compoundAdvantage)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      comparison,
      contributions,
      compoundAdvantage,
      principal: principalValue,
      contribution: contributionValue,
      steps,
      summary,
    }
  }, [principal, rate, years, contribution])

  const reset = () => {
    setPrincipal(DEFAULTS.principal)
    setRate(DEFAULTS.rate)
    setYears(DEFAULTS.years)
    setContribution(DEFAULTS.contribution)
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Amount"
        outputTitle={tool.name}
        input={
          <>
            <p className="hint">Fix the highlighted input and the comparison will be recalculated.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const { comparison } = result

  return (
    <ToolShell
      inputTitle="Amount"
      outputTitle={tool.name}
      input={
        <>
          <Field
            label="Starting amount"
            value={principal}
            onChange={setPrincipal}
            type="number"
            step="any"
            hint="The money you start with."
          />
          <Field
            label="Annual interest rate (%)"
            value={rate}
            onChange={setRate}
            type="number"
            step="any"
            hint="The rate earned on the balance."
          />
          <Field
            label="Period (years)"
            value={years}
            onChange={setYears}
            type="number"
            step="any"
            hint="How long the money is invested for."
          />
          <Field
            label="Monthly contribution (optional)"
            value={contribution}
            onChange={setContribution}
            type="number"
            step="any"
            hint="Added at the end of every month."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Simple interest" value={fmt(comparison.simpleInterest)} tone="yellow" />
            <StatBox
              label="Simple + contributions"
              value={fmt(comparison.simpleWithContributionsInterest)}
              tone="blue"
            />
            <StatBox label="Compound interest" value={fmt(comparison.compoundInterest)} tone="coral" />
            <StatBox
              label="Compound advantage"
              value={fmt(result.compoundAdvantage)}
              tone="mint"
              hint="over simple interest with contributions"
            />
          </StatRow>

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Side by side</h3>
            <DataTable
              head={['Method', 'Interest earned', 'Total value', 'Effective annual rate']}
              rows={[
                [
                  'Simple interest',
                  fmt(comparison.simpleInterest),
                  fmt(comparison.simpleTotal),
                  pct(result.principal > 0 ? (comparison.simpleInterest / result.principal) * 100 : 0, 2),
                ],
                [
                  'Simple interest + contributions',
                  fmt(comparison.simpleWithContributionsInterest),
                  fmt(comparison.simpleWithContributionsTotal),
                  pct(
                    result.principal + result.contributions > 0
                      ? (comparison.simpleWithContributionsInterest /
                          (result.principal + result.contributions)) *
                        100
                      : 0,
                    2,
                  ),
                ],
                [
                  'Compound interest (monthly)',
                  fmt(comparison.compoundInterest),
                  fmt(comparison.compoundTotal),
                  pct(comparison.compoundEffectiveRatePct, 4),
                ],
              ]}
              align={['left', 'right', 'right', 'right']}
            />
          </div>

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="blue">
            Illustrative only. Compound interest assumes the rate never changes and no tax is taken; the simple model
            treats a contribution as earning simple interest for the months it is actually invested.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </div>
      }
    />
  )
}
