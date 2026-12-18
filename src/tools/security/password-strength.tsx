import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Notice } from './ui'
import { analysePassword, describeEntropy, profileCharset } from './password-analysis'

/** Colours used for the five score buckets. */
const SCORE_TONES = [
  { bar: 'bg-accent-coral', chip: 'bg-accent-coral/30', text: 'Very weak' },
  { bar: 'bg-accent-coral', chip: 'bg-accent-coral/30', text: 'Weak' },
  { bar: 'bg-accent-yellow', chip: 'bg-accent-yellow/40', text: 'Fair' },
  { bar: 'bg-accent-blue', chip: 'bg-accent-blue/30', text: 'Strong' },
  { bar: 'bg-accent-mint', chip: 'bg-accent-mint/30', text: 'Very strong' },
]

/**
 * Score a pasted password with a transparent heuristic and show exactly which
 * criteria passed or failed.
 *
 * This is a pattern estimate computed in the browser. It is not a guarantee of
 * strength and it is not a breach-database lookup.
 */
export default function PasswordStrengthCheckerTool(_props: ToolComponentProps) {
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)

  const result = useMemo(() => (password ? analysePassword(password) : null), [password])
  const profile = useMemo(() => profileCharset(password), [password])
  const tone = result ? SCORE_TONES[result.score] : SCORE_TONES[0]

  const reset = () => {
    setPassword('')
    setReveal(false)
  }

  const passedCount = result ? result.criteria.filter((c) => c.passed).length : 0

  return (
    <ToolShell
      inputTitle="Password"
      outputTitle="Analysis"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="psc-password">
              Password to check
            </label>
            <input
              id="psc-password"
              type={reveal ? 'text' : 'password'}
              className="input font-mono text-[13px]"
              value={password}
              autoComplete="off"
              spellCheck={false}
              placeholder="Paste a password here"
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="hint mt-1">
              The password is analysed in this tab only. It is never sent anywhere.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setReveal((v) => !v)}
              aria-pressed={reveal}
            >
              {reveal ? 'Hide password' : 'Show password'}
            </Button>
            <Button variant="danger" size="sm" onClick={reset}>
              Clear
            </Button>
          </div>

          <Notice tone="blue">
            This is a <strong>pattern-based estimate</strong> computed in your browser from length,
            character variety and known patterns. It is <strong>not a guarantee</strong> that a
            password is safe, and it is <strong>not</strong> a breach-database check — that would
            require a network service, which OpenKit does not call.
          </Notice>
        </>
      }
      output={
        <>
          {!password || !result ? (
            <p className="text-sm text-ink-400">
              Paste a password on the left to see which criteria it meets.
            </p>
          ) : (
            <>
              <div className="border-2 border-ink bg-card p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-lg font-bold">{result.label}</span>
                  <span className="font-mono text-xs text-ink-600">
                    {passedCount}/{result.criteria.length} checks passed
                  </span>
                </div>
                <div
                  className="mt-2 flex gap-1"
                  role="img"
                  aria-label={`Strength score ${result.score} of 4: ${result.label}`}
                >
                  {[0, 1, 2, 3].map((index) => (
                    <span
                      key={index}
                      className={`h-3 flex-1 border-2 border-ink ${
                        index <= result.score ? tone.bar : 'bg-card'
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-2 text-[13px] text-ink-600">
                  Estimated entropy: <strong>{result.entropyBits.toFixed(1)} bits</strong> —{' '}
                  {describeEntropy(result.entropyBits)}
                </p>
              </div>

              <StatRow>
                <StatBox label="Length" value={password.length} tone="yellow" />
                <StatBox
                  label="Character classes"
                  value={profile.classes.length}
                  hint={profile.classes.join(', ') || 'none'}
                  tone="blue"
                />
                <StatBox
                  label="Est. entropy"
                  value={`${result.entropyBits.toFixed(1)}`}
                  hint="bits"
                  tone="mint"
                />
                <StatBox label="Score" value={`${result.score}/4`} hint={result.label} />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                  Criteria
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {result.criteria.map((criterion) => (
                    <li
                      key={criterion.label}
                      className="flex items-start gap-2 border-2 border-ink bg-card px-2 py-1.5"
                    >
                      <span
                        aria-hidden
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border-2 border-ink text-[10px] font-bold ${
                          criterion.passed ? 'bg-accent-mint' : 'bg-accent-coral/40'
                        }`}
                      >
                        {criterion.passed ? '✓' : '✕'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-[13px] font-bold">
                          {criterion.label}
                        </span>
                        <span className="block font-mono text-[11px] text-ink-600">
                          {criterion.detail}
                        </span>
                      </span>
                      <span className="shrink-0 font-display text-[10px] font-bold uppercase tracking-wide text-ink-600">
                        {criterion.passed ? 'Pass' : 'Fail'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {result.warnings.length > 0 && (
                <div>
                  <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                    Patterns that reduce the estimate
                  </h3>
                  <ul className="flex flex-col gap-1">
                    {result.warnings.map((warning) => (
                      <li
                        key={warning}
                        className="border-2 border-ink bg-accent-yellow/40 px-2 py-1 font-mono text-[12px]"
                      >
                        {warning}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.entropyBits < 60 && (
                <ErrorState
                  title="Below the recommended threshold"
                  message={`This password is estimated at ${result.entropyBits.toFixed(1)} bits. A long passphrase of several unrelated words is usually the easiest way to get past 60 bits.`}
                />
              )}
            </>
          )}
        </>
      }
    />
  )
}
