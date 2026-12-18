import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import type { FindingSeverity } from './core'
import { detectWeakPatterns } from './core'
import { LocalOnlyNotice, Notice, TextField } from './ui'

const SEVERITY_TONE: Record<FindingSeverity, string> = {
  high: 'bg-accent-coral',
  medium: 'bg-accent-yellow',
  low: 'bg-accent-blue',
}

const SEVERITY_LABEL: Record<FindingSeverity, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

/**
 * Report the structural weaknesses of a password.
 *
 * The password itself is never echoed back, never written down and never sent
 * anywhere — only the findings are shown.
 */
export default function PasswordPatternCheckerTool({ tool }: ToolComponentProps) {
  void tool
  const [password, setPassword] = useState('')
  const [checked, setChecked] = useState<string | null>(null)

  // Only the value that was actually checked is analysed, so nothing is
  // re-analysed on every keystroke.
  const findings = useMemo(() => {
    if (checked === null) return []
    return detectWeakPatterns(checked)
  }, [checked])

  const counts = useMemo(
    () => ({
      high: findings.filter((f) => f.severity === 'high').length,
      medium: findings.filter((f) => f.severity === 'medium').length,
      low: findings.filter((f) => f.severity === 'low').length,
    }),
    [findings],
  )

  const check = () => {
    setChecked(password)
  }

  const reset = () => {
    setPassword('')
    setChecked(null)
  }

  const analysed = checked ?? ''
  const length = analysed.length

  return (
    <ToolShell
      inputTitle="Password"
      outputTitle="Findings"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <TextField
            label="Password to check"
            htmlFor="sec-pattern-password"
            value={password}
            onChange={(value) => {
              setPassword(value)
              setChecked(null)
            }}
            type="password"
            placeholder="Type a password to analyse"
            hint="The field is masked and the value is never echoed back in the results."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={check}>
              Check patterns
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <LocalOnlyNotice>
            The check is a set of pattern rules running in this tab. The password is not stored, not
            logged and not transmitted, and it is not compared against any list of breached
            passwords.
          </LocalOnlyNotice>

          <Notice tone="coral">
            <strong className="font-display font-bold">Findings only.</strong> This tool reports the
            patterns it recognises and nothing else — it never shows your password back to you and
            it never stores it. It also cannot tell you whether a password is good: it looks at
            structure, not at whether the password has appeared in a breach.
          </Notice>
        </>
      }
      output={
        <div aria-live="polite">
          {checked === null ? (
            <EmptyState
              title="Nothing checked yet"
              description="Type a password on the left and press Check patterns."
            />
          ) : findings.length === 0 ? (
            <>
              <StatRow>
                <StatBox label="Findings" value={0} tone="mint" />
                <StatBox label="Length" value={length} tone="blue" />
              </StatRow>
              <Notice tone="mint">
                No structural pattern was recognised — no keyboard run, no repeated block, no
                ascending or descending sequence, no common word and no leetspeak substitution. That
                is not a statement that the password is strong, only that these particular rules did
                not fire.
              </Notice>
            </>
          ) : (
            <>
              <StatRow>
                <StatBox label="Findings" value={findings.length} tone="coral" />
                <StatBox label="High" value={counts.high} tone="coral" />
                <StatBox label="Medium" value={counts.medium} tone="yellow" />
                <StatBox label="Low" value={counts.low} tone="blue" />
              </StatRow>

              <ul className="flex flex-col gap-1.5">
                {findings.map((finding, index) => (
                  <li
                    key={`${finding.id}-${index}`}
                    className="border-2 border-ink bg-card px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`shrink-0 border-2 border-ink px-1.5 py-0.5 font-display text-[10px] font-bold uppercase ${SEVERITY_TONE[finding.severity]}`}
                      >
                        {SEVERITY_LABEL[finding.severity]}
                      </span>
                      <span className="font-display text-[13px] font-bold">{finding.label}</span>
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-700">{finding.detail}</p>
                  </li>
                ))}
              </ul>

              <Notice tone="yellow">
                These are the patterns cracking tools try first. Replacing them with random words or
                random characters removes the structure that makes guessing cheap.
              </Notice>
            </>
          )}
        </div>
      }
    />
  )
}
