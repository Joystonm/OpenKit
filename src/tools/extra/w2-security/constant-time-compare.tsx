import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { constantTimeCompare } from './core'
import { LocalOnlyNotice, Notice, TextAreaField } from './ui'

/**
 * Compare two strings without an early exit.
 *
 * `===` stops at the first differing byte, so the time it takes reveals how
 * much of the two values matched. This tool walks every byte and reports what
 * it found.
 */
export default function ConstantTimeCompareTool({ tool }: ToolComponentProps) {
  void tool
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [checked, setChecked] = useState(false)

  const result = checked ? constantTimeCompare(a, b) : null

  const reset = () => {
    setA('')
    setB('')
    setChecked(false)
  }

  return (
    <ToolShell
      inputTitle="Two values"
      outputTitle="Comparison"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="First value"
            htmlFor="sec-compare-a"
            value={a}
            onChange={(value) => {
              setA(value)
              setChecked(false)
            }}
            rows={4}
            placeholder="The value you already know"
          />

          <TextAreaField
            label="Second value"
            htmlFor="sec-compare-b"
            value={b}
            onChange={(value) => {
              setB(value)
              setChecked(false)
            }}
            rows={4}
            placeholder="The value that arrived"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setChecked(true)}>
              Compare
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <LocalOnlyNotice>
            The comparison happens in this tab. Neither value is stored or sent anywhere.
          </LocalOnlyNotice>

          <Notice tone="blue">
            <strong className="font-display font-bold">Why not <code className="font-mono">===</code>?</strong>{' '}
            A plain string comparison returns as soon as it finds a byte that differs, so it does
            less work for a value that matches on three bytes than for one that matches on none.
            Over many attempts that timing difference leaks how much of a secret was guessed
            correctly. A constant-time comparison visits every byte and accumulates the differences
            into one value, so the work does not depend on where the two values diverge. It still
            depends on their lengths, which is why this tool reports the length difference
            separately.
          </Notice>
        </>
      }
      output={
        <div aria-live="polite">
          {!result && (
            <EmptyState
              title="Nothing compared yet"
              description="Enter two values and press Compare."
            />
          )}

          {result && (
            <>
              <StatRow>
                <StatBox
                  label="Outcome"
                  value={result.equal ? 'Equal' : 'Not equal'}
                  tone={result.equal ? 'mint' : 'coral'}
                />
                <StatBox
                  label="Lengths"
                  value={
                    result.sameLength
                      ? `${result.byteLengthA} = ${result.byteLengthB}`
                      : `${result.byteLengthA} ≠ ${result.byteLengthB}`
                  }
                  hint="bytes"
                  tone="blue"
                />
                <StatBox
                  label="First difference"
                  value={result.firstDifference === null ? 'none' : `byte ${result.firstDifference}`}
                  hint="0-based index"
                />
                <StatBox
                  label="Compared"
                  value={`${Math.max(result.byteLengthA, result.byteLengthB)}`}
                  hint="bytes visited"
                  tone="yellow"
                />
              </StatRow>

              <Notice tone={result.equal ? 'mint' : 'coral'}>
                {result.equal ? (
                  <>
                    The two values are byte-identical. Every byte position was visited before the
                    answer was produced.
                  </>
                ) : result.sameLength ? (
                  <>
                    The two values differ. The first differing byte is at index{' '}
                    {result.firstDifference} (counting from zero). All{' '}
                    {result.byteLengthA} bytes were compared regardless.
                  </>
                ) : (
                  <>
                    The two values are different lengths, so they cannot be equal. Comparing them
                    this way leaks the length difference — a constant-time comparison hides the
                    <em> position</em> of a mismatch, not the fact that the lengths differ.
                  </>
                )}
              </Notice>
            </>
          )}
        </div>
      }
    />
  )
}
