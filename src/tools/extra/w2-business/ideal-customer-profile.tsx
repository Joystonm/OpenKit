import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'

import {
  formatPercent,
  scoreIcpFit,
  toNumber,
  type IcpDefinition,
  type IcpCandidate,
} from './helpers'
import { LiveRegion, Meter, NumberField, ResultBlock, TextAreaField, TextField } from './ui'

const DEFAULT_ICP: IcpDefinition = {
  sizeMin: 20,
  sizeMax: 200,
  industry: 'software, ecommerce, agency',
  role: 'head of operations, operations manager, founder',
  triggers: 'hiring, funding, migration, peak season',
  objections: 'price, implementation time, switching',
  weights: { size: 20, industry: 25, role: 20, triggers: 20, objections: 15 },
}

const DEFAULT_CANDIDATE: IcpCandidate = {
  employees: 75,
  industry: 'ecommerce',
  role: 'operations manager',
  triggers: 'hiring, peak season',
  objections: 'price',
}

/**
 * Describe an ideal customer profile across five structured dimensions and
 * score how well a candidate account matches it.
 */
export default function IdealCustomerProfileTool({ tool }: ToolComponentProps) {
  void tool

  const [icp, setIcp] = useState<IcpDefinition>(DEFAULT_ICP)
  const [candidate, setCandidate] = useState<IcpCandidate>(DEFAULT_CANDIDATE)

  const result = useMemo(() => scoreIcpFit(icp, candidate), [icp, candidate])

  const setIcpField = <K extends keyof IcpDefinition>(key: K, value: IcpDefinition[K]) => {
    setIcp((current) => ({ ...current, [key]: value }))
  }

  const setWeight = (key: keyof IcpDefinition['weights'], value: string) => {
    const parsed = Math.max(0, toNumber(value, 0))
    setIcp((current) => ({
      ...current,
      weights: { ...current.weights, [key]: parsed },
    }))
  }

  const setCandidateField = <K extends keyof IcpCandidate>(key: K, value: IcpCandidate[K]) => {
    setCandidate((current) => ({ ...current, [key]: value }))
  }

  const reset = () => {
    setIcp(DEFAULT_ICP)
    setCandidate(DEFAULT_CANDIDATE)
  }

  const report = [
    `Fit score: ${result.overall}/100 (${result.verdict})`,
    '',
    ...result.dimensions.map(
      (dimension) =>
        `${dimension.label} — ${formatPercent(dimension.score * 100)} (weight ${dimension.weight}): ${dimension.detail}`,
    ),
    '',
    result.matched.length ? `Matched: ${result.matched.join(', ')}` : 'Matched: nothing',
    result.missing.length ? `Missing: ${result.missing.join(', ')}` : 'Missing: nothing',
  ].join('\n')

  return (
    <ToolShell
      inputTitle="Profile and candidate"
      outputTitle="Fit score"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <div className="border-2 border-ink bg-card p-3">
            <div className="font-display text-xs font-bold uppercase tracking-wider">
              Your ideal customer profile
            </div>
            <p className="hint mt-1">
              Separate keywords with commas. Weights say how much each dimension counts toward the
              final score.
            </p>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <NumberField
                id="biz-icp-min"
                label="Minimum employees"
                value={String(icp.sizeMin)}
                onChange={(value) => setIcpField('sizeMin', toNumber(value, 0))}
                min={0}
              />
              <NumberField
                id="biz-icp-max"
                label="Maximum employees"
                value={String(icp.sizeMax)}
                onChange={(value) => setIcpField('sizeMax', toNumber(value, 0))}
                min={0}
              />
            </div>

            <div className="mt-3 flex flex-col gap-3">
              <TextField
                id="biz-icp-industry"
                label="Target industries"
                value={icp.industry}
                onChange={(value) => setIcpField('industry', value)}
                placeholder="software, ecommerce, agency"
              />
              <TextField
                id="biz-icp-role"
                label="Target roles"
                value={icp.role}
                onChange={(value) => setIcpField('role', value)}
                placeholder="head of operations, founder"
              />
              <TextAreaField
                id="biz-icp-triggers"
                label="Buying triggers"
                value={icp.triggers}
                onChange={(value) => setIcpField('triggers', value)}
                rows={2}
                placeholder="hiring, funding, migration, peak season"
              />
              <TextAreaField
                id="biz-icp-objections"
                label="Common objections"
                value={icp.objections}
                onChange={(value) => setIcpField('objections', value)}
                rows={2}
                placeholder="price, implementation time, switching"
              />
            </div>

            <div className="mt-3">
              <div className="label">Dimension weights</div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <NumberField
                  id="biz-icp-w-size"
                  label="Size weight"
                  value={String(icp.weights.size)}
                  onChange={(value) => setWeight('size', value)}
                  min={0}
                  max={100}
                />
                <NumberField
                  id="biz-icp-w-industry"
                  label="Industry weight"
                  value={String(icp.weights.industry)}
                  onChange={(value) => setWeight('industry', value)}
                  min={0}
                  max={100}
                />
                <NumberField
                  id="biz-icp-w-role"
                  label="Role weight"
                  value={String(icp.weights.role)}
                  onChange={(value) => setWeight('role', value)}
                  min={0}
                  max={100}
                />
                <NumberField
                  id="biz-icp-w-triggers"
                  label="Triggers weight"
                  value={String(icp.weights.triggers)}
                  onChange={(value) => setWeight('triggers', value)}
                  min={0}
                  max={100}
                />
                <NumberField
                  id="biz-icp-w-objections"
                  label="Objections weight"
                  value={String(icp.weights.objections)}
                  onChange={(value) => setWeight('objections', value)}
                  min={0}
                  max={100}
                />
              </div>
            </div>
          </div>

          <div className="border-2 border-ink bg-card p-3">
            <div className="font-display text-xs font-bold uppercase tracking-wider">
              Candidate account
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3">
              <NumberField
                id="biz-icp-cand-size"
                label="Employees"
                value={String(candidate.employees)}
                onChange={(value) => setCandidateField('employees', toNumber(value, 0))}
                min={0}
              />
              <TextField
                id="biz-icp-cand-industry"
                label="Industry"
                value={candidate.industry}
                onChange={(value) => setCandidateField('industry', value)}
                placeholder="ecommerce"
              />
              <TextField
                id="biz-icp-cand-role"
                label="Role"
                value={candidate.role}
                onChange={(value) => setCandidateField('role', value)}
                placeholder="operations manager"
              />
              <TextAreaField
                id="biz-icp-cand-triggers"
                label="Buying triggers"
                value={candidate.triggers}
                onChange={(value) => setCandidateField('triggers', value)}
                rows={2}
                placeholder="hiring, peak season"
              />
              <TextAreaField
                id="biz-icp-cand-objections"
                label="Objections raised"
                value={candidate.objections}
                onChange={(value) => setCandidateField('objections', value)}
                rows={2}
                placeholder="price"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={reset}
              icon={<RotateCcw className="h-4 w-4" aria-hidden />}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Fit score" value={`${result.overall}/100`} tone="mint" />
            <StatBox label="Verdict" value={result.verdict} tone="blue" />
            <StatBox label="Matched signals" value={result.matched.length} tone="yellow" />
            <StatBox label="Missing signals" value={result.missing.length} tone="coral" />
          </StatRow>

          <div className="min-w-0">
            <div className="label">Overall fit</div>
            <Meter
              value={result.overall}
              label="Overall fit score out of 100"
              tone={result.overall >= 60 ? 'mint' : result.overall >= 40 ? 'yellow' : 'coral'}
            />
          </div>

          <div className="min-w-0">
            <div className="label">Dimension breakdown</div>
            <ul className="flex flex-col gap-3">
              {result.dimensions.map((dimension) => (
                <li key={dimension.key} className="min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-display font-bold uppercase tracking-wide">
                      {dimension.label}
                    </span>
                    <span className="font-mono text-ink-600">
                      {formatPercent(dimension.score * 100)} · weight {dimension.weight}
                    </span>
                  </div>
                  <div className="mt-1">
                    <Meter
                      value={dimension.score * 100}
                      label={`${dimension.label} match percentage`}
                      tone={dimension.score >= 0.75 ? 'mint' : dimension.score >= 0.4 ? 'yellow' : 'coral'}
                    />
                  </div>
                  <p className="mt-1 text-xs text-ink-600">{dimension.detail}</p>
                </li>
              ))}
            </ul>
          </div>

          {result.missing.length > 0 && (
            <ResultBlock label="Missing from this account" tone="coral">
              {result.missing.join('\n')}
            </ResultBlock>
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={report} label="Copy fit report" size="sm" />
          </div>

          <p className="hint">
            The score is a weighted keyword and headcount match against the profile you defined —
            a checklist for your own judgement, not a prediction of the deal.
          </p>
        </LiveRegion>
      }
    />
  )
}
