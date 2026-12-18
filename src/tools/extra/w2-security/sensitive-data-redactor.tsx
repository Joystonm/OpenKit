import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import type { RedactionType } from './core'
import {
  REDACTION_LABELS,
  REDACTION_PLACEHOLDERS,
  REDACTION_TYPES,
  redactText,
} from './core'
import { CheckRow, LocalOnlyNotice, Notice, TextAreaField } from './ui'

/** Show only the edges of a matched value, so the screen does not repeat it. */
function preview(value: string): string {
  const clean = value.replace(/\s+/g, ' ').trim()
  if (clean.length <= 4) return `${clean.slice(0, 1)}***`
  return `${clean.slice(0, 2)}***${clean.slice(-2)}`
}

/**
 * Find and mask sensitive values in a block of text.
 *
 * Each kind of value can be switched on and off, and the output can be copied
 * straight into a bug report or a log excerpt.
 */
export default function SensitiveDataRedactorTool({ tool }: ToolComponentProps) {
  void tool
  const [text, setText] = useState('')
  const [enabled, setEnabled] = useState<RedactionType[]>([...REDACTION_TYPES])

  const types = useMemo(
    () => REDACTION_TYPES.filter((type) => enabled.includes(type)),
    [enabled],
  )

  const result = useMemo(() => redactText(text, types), [text, types])

  const toggle = (type: RedactionType, on: boolean) => {
    setEnabled((current) =>
      on ? [...REDACTION_TYPES.filter((t) => current.includes(t) || t === type)] : current.filter((t) => t !== type),
    )
  }

  const reset = () => {
    setText('')
    setEnabled([...REDACTION_TYPES])
  }

  const total = result.matches.length

  return (
    <ToolShell
      inputTitle="Text"
      outputTitle="Redacted text"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Text to scan"
            htmlFor="sec-redact-text"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Paste a log line, an error message or an email here"
          />

          <fieldset className="border-2 border-ink px-3 py-2">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wide">
              What to look for
            </legend>
            <div className="flex flex-col gap-2">
              {REDACTION_TYPES.map((type) => (
                <CheckRow
                  key={type}
                  label={REDACTION_LABELS[type]}
                  htmlFor={`sec-redact-${type}`}
                  checked={enabled.includes(type)}
                  onChange={(on) => toggle(type, on)}
                  hint={`Replaced with ${REDACTION_PLACEHOLDERS[type]}`}
                />
              ))}
            </div>
          </fieldset>

          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <LocalOnlyNotice>
            The scan is a set of regular expressions running in this tab. The text is never uploaded
            and nothing is written down.
          </LocalOnlyNotice>
        </>
      }
      output={
        <div aria-live="polite">
          {!text.trim() ? (
            <EmptyState
              title="Nothing to scan"
              description="Paste some text on the left and the redacted version appears here."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Found" value={total} tone="coral" />
                <StatBox label="Emails" value={result.counts.email} tone="blue" />
                <StatBox label="Phones" value={result.counts.phone} tone="yellow" />
                <StatBox label="Cards" value={result.counts.card} tone="mint" />
              </StatRow>
              <StatRow>
                <StatBox label="IP addresses" value={result.counts.ip} tone="blue" />
                <StatBox label="API keys" value={result.counts.apikey} tone="coral" />
                <StatBox label="Types on" value={types.length} hint="of 5" />
                <StatBox
                  label="Characters"
                  value={result.redacted.length}
                  hint="after masking"
                />
              </StatRow>

              {total > 0 && (
                <div className="border-2 border-ink bg-card">
                  <div className="border-b-2 border-ink px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                    What was found
                  </div>
                  <ul className="flex flex-col">
                    {result.matches.map((match, index) => (
                      <li
                        key={`${match.type}-${match.start}-${index}`}
                        className="flex flex-wrap items-center gap-2 border-b border-dashed border-ink-200 px-3 py-1.5 last:border-b-0"
                      >
                        <span className="shrink-0 border-2 border-ink bg-accent-coral px-1.5 py-0.5 font-display text-[10px] font-bold uppercase">
                          {match.type}
                        </span>
                        <span className="min-w-0 flex-1 break-all font-mono text-[12px]">
                          {preview(match.value)}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-ink-600">
                          at {match.start}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border-2 border-ink bg-card px-3 py-2">
                <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                  Redacted text
                </div>
                <div className="mt-1 whitespace-pre-wrap break-words font-mono text-[12px]">
                  {result.redacted}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={result.redacted} label="Copy redacted text" size="sm" />
                <DownloadButton
                  value={result.redacted}
                  filename="redacted.txt"
                  label="Download .txt"
                  size="sm"
                />
              </div>

              {total === 0 && (
                <Notice tone="mint">
                  Nothing matched the patterns that are switched on. That is not a guarantee that the
                  text holds nothing sensitive — these are patterns, not a parser.
                </Notice>
              )}

              <Notice tone="yellow">
                The patterns look for shapes that usually mean a sensitive value, so a long number
                can be reported as a card number when it is something else. Check the redacted text
                before you share it. Nothing here has been checked against a database of real
                card numbers or leaked keys.
              </Notice>
            </>
          )}
        </div>
      }
    />
  )
}
