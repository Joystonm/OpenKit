import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice } from './ui'
import { describeEntropy, estimateEntropy, profileCharset } from './password-analysis'

/**
 * Estimate the entropy of a password in bits and explain the arithmetic.
 *
 * The base estimate is `length × log2(pool size)`. Recognisable patterns —
 * dictionary words, dates, keyboard walks, repeated blocks — are far cheaper
 * to guess, so each one is costed at the number of guesses it really takes.
 */
export default function PasswordEntropyEstimatorTool(_props: ToolComponentProps) {
  const [password, setPassword] = useState('')

  const profile = useMemo(() => profileCharset(password), [password])
  const estimate = useMemo(() => estimateEntropy(password), [password])

  const naiveBits = password.length * Math.log2(profile.poolSize || 1)
  const lostBits = Math.max(0, naiveBits - estimate.bits)

  const reset = () => setPassword('')

  return (
    <ToolShell
      inputTitle="Password"
      outputTitle="Entropy estimate"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="pee-password">
              Password or passphrase
            </label>
            <input
              id="pee-password"
              type="text"
              className="input font-mono text-[13px]"
              value={password}
              autoComplete="off"
              spellCheck={false}
              placeholder="Type or paste a password"
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="hint mt-1">Nothing is uploaded — the estimate runs entirely in this tab.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="danger" size="sm" onClick={reset}>
              Clear
            </Button>
          </div>

          <Notice tone="blue">
            <strong>The formula.</strong> A password of <em>n</em> characters drawn uniformly from a
            pool of <em>P</em> characters has <em>n × log2(P)</em> bits of entropy. Recognisable
            patterns break that assumption, so each one is re-costed at the number of guesses it
            actually takes.
          </Notice>

          {password.length > 0 && (
            <div className="border-2 border-ink bg-card px-3 py-2">
              <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                Character pool
              </h3>
              <p className="mt-1 font-mono text-[12px]">
                {profile.classes.length > 0 ? profile.classes.join(' + ') : 'none'}
                {' = '}
                <strong>{profile.poolSize}</strong> characters
              </p>
            </div>
          )}
        </>
      }
      output={
        <>
          {!password ? (
            <p className="text-sm text-ink-400">
              Type a password on the left to see the estimated entropy in bits.
            </p>
          ) : (
            <>
              <div className="border-2 border-ink bg-card p-3">
                <div className="font-display text-3xl font-bold leading-none">
                  {estimate.bits.toFixed(1)}
                  <span className="ml-2 text-sm font-normal text-ink-600">bits of entropy</span>
                </div>
                <p className="mt-2 text-[13px] text-ink-600">{describeEntropy(estimate.bits)}</p>
              </div>

              <StatRow>
                <StatBox label="Length" value={password.length} tone="yellow" />
                <StatBox label="Pool size" value={profile.poolSize} tone="blue" />
                <StatBox
                  label="Naïve estimate"
                  value={`${naiveBits.toFixed(1)}`}
                  hint="length × log2(pool)"
                />
                <StatBox
                  label="Lost to patterns"
                  value={`${lostBits.toFixed(1)}`}
                  hint="bits"
                  tone="coral"
                />
              </StatRow>

              <div className="border-2 border-ink bg-card px-3 py-2">
                <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                  How the estimate is built
                </h3>
                <ul className="mt-2 flex flex-col gap-1 font-mono text-[12px]">
                  <li>
                    Random characters: <strong>{estimate.bits.toFixed(1)} bits</strong> total
                  </li>
                  {estimate.segments
                    .filter((s) => s.kind !== 'random')
                    .map((segment, index) => (
                      <li key={`${segment.label}-${index}`}>
                        {segment.label} → {segment.bits.toFixed(1)} bits
                      </li>
                    ))}
                </ul>
              </div>

              {estimate.warnings.length > 0 && (
                <div>
                  <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                    What lowered the estimate
                  </h3>
                  <ul className="flex flex-col gap-1">
                    {estimate.warnings.map((warning) => (
                      <li
                        key={warning}
                        className="border-2 border-ink bg-accent-coral/25 px-2 py-1 font-mono text-[12px]"
                      >
                        {warning}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Notice tone="yellow">
                This is a <strong>heuristic estimate</strong> of how hard a password is to guess by
                pattern. It is not a measurement of the real search space, and it says nothing about
                whether the password has appeared in a breach — that check needs a network service,
                which OpenKit does not call.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
