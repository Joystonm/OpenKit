import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { toNumber } from './calc-core'
import { projectWithFee, solveBreakEvenRate } from './calc-market'
import { DataTable, Field, Note, Select, Steps, fmt, pct } from './ui'

const DEFAULTS = {
  principal: '10000',
  returnPct: '8',
  feePct: '1',
  years: '10',
  frequency: '1',
  contribution: '0',
  target: '',
}

const FREQUENCY_OPTIONS = [
  { value: '1', label: 'Annually' },
  { value: '4', label: 'Quarterly' },
  { value: '12', label: 'Monthly' },
]

/**
 * Fee impact calculator.
 *
 * Shows what an annual management or transaction fee does to the effective
 * return, the final balance, and how much asset growth is needed to break
 * even against the fee.
 */
export default function FeeImpactCalculator({ tool }: ToolComponentProps) {
  const [principal, setPrincipal] = useState(DEFAULTS.principal)
  const [returnPct, setReturnPct] = useState(DEFAULTS.returnPct)
  const [feePct, setFeePct] = useState(DEFAULTS.feePct)
  const [years, setYears] = useState(DEFAULTS.years)
  const [frequency, setFrequency] = useState(DEFAULTS.frequency)
  const [contribution, setContribution] = useState(DEFAULTS.contribution)
  const [target, setTarget] = useState(DEFAULTS.target)

  const result = useMemo(() => {
    const principalValue = toNumber(principal)
    const returnValue = toNumber(returnPct)
    const feeValue = toNumber(feePct)
    const yearsValue = toNumber(years)
    const compounds = Number(frequency)
    const contributionValue = contribution.trim() === '' ? 0 : toNumber(contribution)

    if (!Number.isFinite(principalValue) || principalValue <= 0) {
      return { ok: false as const, error: 'Enter an investment amount greater than zero.' }
    }
    if (!Number.isFinite(returnValue) || returnValue < -100 || returnValue > 100) {
      return { ok: false as const, error: 'Enter a gross annual return between -100% and 100%.' }
    }
    if (!Number.isFinite(feeValue) || feeValue < 0 || feeValue > 100) {
      return { ok: false as const, error: 'Enter an annual fee between 0% and 100%.' }
    }
    if (!Number.isFinite(yearsValue) || yearsValue <= 0 || yearsValue > 80) {
      return { ok: false as const, error: 'Enter a period between 1 and 80 years.' }
    }
    if (!Number.isFinite(compounds) || compounds <= 0) {
      return { ok: false as const, error: 'Choose a compounding frequency.' }
    }
    if (!Number.isFinite(contributionValue) || contributionValue < 0) {
      return { ok: false as const, error: 'The annual contribution cannot be negative.' }
    }

    const base = {
      principal: principalValue,
      annualReturnPct: returnValue,
      years: yearsValue,
      compoundsPerYear: compounds,
      annualContribution: contributionValue,
    }

    const withoutFee = projectWithFee({ ...base, annualFeePct: 0 })
    const withFee = projectWithFee({ ...base, annualFeePct: feeValue })

    const targetValue = target.trim() === '' ? withoutFee.finalBalance : toNumber(target)
    if (!Number.isFinite(targetValue)) {
      return { ok: false as const, error: 'Enter a valid target amount.' }
    }

    const breakEven = solveBreakEvenRate({
      principal: principalValue,
      annualFeePct: feeValue,
      years: yearsValue,
      compoundsPerYear: compounds,
      annualContribution: contributionValue,
      target: targetValue,
    })

    const drag = returnValue - withFee.effectiveAnnualRatePct
    const cost = withoutFee.finalBalance - withFee.finalBalance

    const steps = [
      `Gross growth is ${pct(returnValue)} a year and the fee is ${pct(feeValue)} of the assets each period`,
      `With the fee the balance grows by (1 + g/n) × (1 − f/n) each period, so the effective annual rate is ${pct(withFee.effectiveAnnualRatePct, 4)} — a drag of ${pct(drag, 4)} a year`,
      `Without the fee the balance finishes at ${fmt(withoutFee.finalBalance)}`,
      `With the fee it finishes at ${fmt(withFee.finalBalance)}, which is ${fmt(cost)} less`,
      `Total fees charged over the period = ${fmt(withFee.totalFees)}`,
      breakEven === null
        ? `A target of ${fmt(targetValue)} cannot be reached at any plausible growth rate once the fee is charged`
        : `To still finish with ${fmt(targetValue)} after the fee, the assets need to grow at ${pct(breakEven, 4)} a year — ${pct(breakEven - returnValue, 4)} more than before`,
    ]

    const summary = [
      `Final balance without the fee: ${fmt(withoutFee.finalBalance)}`,
      `Final balance with the fee: ${fmt(withFee.finalBalance)}`,
      `Cost of the fee: ${fmt(cost)}`,
      `Effective annual return after the fee: ${pct(withFee.effectiveAnnualRatePct, 4)}`,
      `Break-even growth rate for ${fmt(targetValue)}: ${breakEven === null ? 'unreachable' : pct(breakEven, 4)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      withoutFee,
      withFee,
      breakEven,
      drag,
      cost,
      target: targetValue,
      steps,
      summary,
    }
  }, [principal, returnPct, feePct, years, frequency, contribution, target])

  const reset = () => {
    setPrincipal(DEFAULTS.principal)
    setReturnPct(DEFAULTS.returnPct)
    setFeePct(DEFAULTS.feePct)
    setYears(DEFAULTS.years)
    setFrequency(DEFAULTS.frequency)
    setContribution(DEFAULTS.contribution)
    setTarget(DEFAULTS.target)
  }

  const inputPanel = (
    <>
      <Field
        label="Starting investment"
        value={principal}
        onChange={setPrincipal}
        type="number"
        step="any"
        hint="What you invest now."
      />
      <Field
        label="Gross annual return (%)"
        value={returnPct}
        onChange={setReturnPct}
        type="number"
        step="any"
        hint="The return before the fee is taken."
      />
      <Field
        label="Annual fee (%)"
        value={feePct}
        onChange={setFeePct}
        type="number"
        step="any"
        hint="Management, administration or transaction fees, charged on the assets."
      />
      <Field
        label="Period (years)"
        value={years}
        onChange={setYears}
        type="number"
        step="any"
        hint="How long the money is invested for."
      />
      <Select
        label="Compounding frequency"
        value={frequency}
        onChange={setFrequency}
        options={FREQUENCY_OPTIONS}
        hint="How often the return and the fee are applied."
      />
      <Field
        label="Annual contribution (optional)"
        value={contribution}
        onChange={setContribution}
        type="number"
        step="any"
        hint="Added at the end of every compounding period."
      />
      <Field
        label="Target amount to reach (optional)"
        value={target}
        onChange={setTarget}
        type="number"
        step="any"
        hint="Leave empty to work out the growth rate needed to match the fee-free outcome."
      />
      <Button onClick={reset}>Reset</Button>
    </>
  )

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Investment"
        outputTitle={tool.name}
        input={inputPanel}
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const { withoutFee, withFee, breakEven } = result

  return (
    <ToolShell
      inputTitle="Investment"
      outputTitle={tool.name}
      input={inputPanel}
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Final balance, no fee" value={fmt(withoutFee.finalBalance)} tone="mint" />
            <StatBox label="Final balance, with fee" value={fmt(withFee.finalBalance)} tone="coral" />
            <StatBox label="Cost of the fee" value={fmt(result.cost)} tone="yellow" />
            <StatBox
              label="Effective return after fees"
              value={pct(withFee.effectiveAnnualRatePct, 2)}
              tone="blue"
              hint={`${pct(result.drag, 2)} a year below the gross return`}
            />
          </StatRow>

          <StatRow>
            <StatBox label="Total fees charged" value={fmt(withFee.totalFees)} tone="coral" />
            <StatBox
              label="Break-even growth rate"
              value={breakEven === null ? 'Unreachable' : pct(breakEven, 2)}
              tone="yellow"
              hint={`to still reach ${fmt(result.target)}`}
            />
            <StatBox label="Gross return" value={pct(Number(returnPct), 2)} tone="mint" />
            <StatBox label="Net return" value={pct(withFee.effectiveAnnualRatePct, 2)} tone="blue" />
          </StatRow>

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Side by side</h3>
            <DataTable
              head={['Measure', 'Without the fee', 'With the fee', 'Difference']}
              rows={[
                [
                  'Final balance',
                  fmt(withoutFee.finalBalance),
                  fmt(withFee.finalBalance),
                  fmt(withFee.finalBalance - withoutFee.finalBalance),
                ],
                [
                  'Effective annual return',
                  pct(Number(returnPct), 2),
                  pct(withFee.effectiveAnnualRatePct, 2),
                  pct(withFee.effectiveAnnualRatePct - Number(returnPct), 2),
                ],
                ['Total fees charged', fmt(0), fmt(withFee.totalFees), fmt(withFee.totalFees)],
                [
                  'Contributions paid in',
                  fmt(withoutFee.totalContributions),
                  fmt(withFee.totalContributions),
                  fmt(withFee.totalContributions - withoutFee.totalContributions),
                ],
              ]}
              align={['left', 'right', 'right', 'right']}
            />
          </div>

          <Note tone="yellow">
            A {pct(Number(feePct), 2)} fee sounds small, but it is charged on the balance, so it takes{' '}
            {fmt(result.cost)} off the final balance and costs about {pct(result.drag, 2)} of the annual return.
            {breakEven !== null && (
              <>
                {' '}
                To end up with the same {fmt(result.target)} you would need the assets to grow at{' '}
                {pct(breakEven, 2)} a year instead.
              </>
            )}
          </Note>

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="blue">
            Illustrative: the fee is modelled as a percentage of the assets taken each compounding period, the return is
            assumed to be constant, and no tax is applied. Real fee structures vary — some are charged on average assets,
            some on transactions, and some only above a threshold.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </div>
      }
    />
  )
}
