import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { describeComparison, parseRange, parseSemver, satisfiesRange } from './semver'

const RANGE_EXAMPLES = [
  { range: '^1.2.0', note: 'Any 1.x.y from 1.2.0 up to (but not including) 2.0.0' },
  { range: '~1.2.3', note: '1.2.3 and later patch releases, below 1.3.0' },
  { range: '>=1.0.0 <2.0.0', note: 'Explicit lower and upper bounds' },
  { range: '1.x', note: 'Any 1.x version — the wildcard form' },
  { range: '^1.0.0 || ^2.0.0', note: 'Either of two major lines' },
]

/**
 * SemVer Comparator — compares two versions and checks a version against a
 * range expression, all locally.
 */
export default function SemverComparatorTool(_props: ToolComponentProps) {
  const [left, setLeft] = useState('1.4.2')
  const [right, setRight] = useState('1.4.10')
  const [candidate, setCandidate] = useState('1.5.0')
  const [range, setRange] = useState('^1.2.0')

  const comparison = useMemo(() => describeComparison(left, right), [left, right])
  const check = useMemo(() => satisfiesRange(candidate, range), [candidate, range])
  const branches = useMemo(() => parseRange(range), [range])
  const leftParsed = useMemo(() => parseSemver(left), [left])
  const rightParsed = useMemo(() => parseSemver(right), [right])

  return (
    <ToolShell
      inputTitle="Versions"
      outputTitle="Result"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <div className="flex min-w-0 flex-col gap-3">
          <ToolInput
            id="dev-semver-left"
            label="Version A"
            value={left}
            onChange={setLeft}
            placeholder="1.4.2"
            hint="Major.minor.patch, with optional -prerelease and +build"
          />
          <ToolInput
            id="dev-semver-right"
            label="Version B"
            value={right}
            onChange={setRight}
            placeholder="1.4.10"
          />
          <div className="border-t-2 border-ink-200 pt-3">
            <ToolInput
              id="dev-semver-candidate"
              label="Version to test"
              value={candidate}
              onChange={setCandidate}
              placeholder="1.5.0"
            />
            <div className="mt-3">
              <ToolInput
                id="dev-semver-range"
                label="Range expression"
                value={range}
                onChange={setRange}
                placeholder="^1.2.0 || ^2.0.0"
                hint="Supports ^, ~, >=, <=, >, <, || and x wildcards."
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {RANGE_EXAMPLES.map((example) => (
              <Button key={example.range} variant="ghost" size="sm" onClick={() => setRange(example.range)}>
                {example.range}
              </Button>
            ))}
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              setLeft('1.4.2')
              setRight('1.4.10')
              setCandidate('1.5.0')
              setRange('^1.2.0')
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex min-w-0 flex-col gap-3" aria-live="polite">
          <div className="border-2 border-ink bg-accent-blue px-3 py-2">
            <p className="font-display text-sm font-bold uppercase tracking-wider text-ink-600">
              Comparison
            </p>
            <p className="mt-1 text-sm">{comparison.text}</p>
            <div className="mt-2 flex flex-wrap gap-2 font-mono text-xs">
              <span className="border-2 border-ink bg-card px-2 py-1">
                A: {leftParsed ? `${leftParsed.major}.${leftParsed.minor}.${leftParsed.patch}` : 'invalid'}
              </span>
              <span className="border-2 border-ink bg-card px-2 py-1">
                B: {rightParsed ? `${rightParsed.major}.${rightParsed.minor}.${rightParsed.patch}` : 'invalid'}
              </span>
            </div>
          </div>

          <div
            className={`border-2 border-ink px-3 py-2 ${
              check.satisfied ? 'bg-accent-mint' : 'bg-accent-coral/40'
            }`}
          >
            <p className="font-display text-sm font-bold uppercase tracking-wider text-ink-600">
              Range check
            </p>
            <p className="mt-1 text-sm font-medium">
              {candidate.trim() || '(no version)'} {check.satisfied ? 'satisfies' : 'does not satisfy'}{' '}
              <span className="font-mono">{range.trim() || '(empty range)'}</span>
            </p>
            <p className="mt-1 text-xs text-ink-600">{check.explanation}</p>
          </div>

          {branches.length > 0 && (
            <div className="min-w-0">
              <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                How the range expands
              </h3>
              <ul className="flex flex-col gap-2">
                {branches.map((branch, index) => (
                  <li key={`${branch.source}-${index}`} className="border-2 border-ink-200 bg-card px-3 py-2">
                    <code className="font-mono text-xs">{branch.source}</code>
                    {branch.comparators.length > 0 ? (
                      <p className="mt-1 font-mono text-xs text-ink-600">
                        {branch.comparators
                          .map((comparator) => `${comparator.operator}${comparator.version.raw}`)
                          .join('  ')}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-ink-600">Matches every version.</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="min-w-0">
            <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Range examples
            </h3>
            <ul className="flex flex-col gap-1 text-xs text-ink-600">
              {RANGE_EXAMPLES.map((example) => (
                <li key={example.range}>
                  <code className="font-mono">{example.range}</code> — {example.note}
                </li>
              ))}
            </ul>
          </div>

          <CopyButton
            value={[
              comparison.text,
              `${candidate} ${check.satisfied ? 'satisfies' : 'does not satisfy'} ${range}`,
              check.explanation,
            ].join('\n')}
            label="Copy result"
            size="sm"
          />
        </div>
      }
    />
  )
}
