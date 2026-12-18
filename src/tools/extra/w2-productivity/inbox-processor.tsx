import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { BUCKET_LABELS, BUCKET_ORDER, classifyInbox, parseRules } from './lib-capture'
import { Note, Tag, TextAreaField } from './ui'

const SAMPLE_CAPTURE = [
  'Call the landlord about the lease renewal',
  'https://example.com/article-on-deep-work',
  'waiting for Sam to send the signed contract',
  'Team sync every Thursday at 10',
  'Read the pricing research doc',
  'Book the flight to Lisbon before Friday',
].join('\n')

const SAMPLE_RULES = [
  '# keyword = bucket',
  'call = action',
  'book = action',
  'read = reference',
  'waiting = waiting',
  'sync = calendar',
  'flight = calendar',
].join('\n')

/**
 * Sort a messy capture list into actions, references, waiting-for and
 * calendar items.
 *
 * Each line is matched against the keyword rules you write; the rule that
 * decided each line is shown next to it, so you can see why something landed
 * where it did.
 */
export default function InboxProcessor({ tool }: ToolComponentProps) {
  void tool

  const [capture, setCapture] = useState(SAMPLE_CAPTURE)
  const [rulesText, setRulesText] = useState(SAMPLE_RULES)

  const parsedRules = useMemo(() => parseRules(rulesText), [rulesText])

  const result = useMemo(() => {
    const reference = new Date()
    return classifyInbox(capture, parsedRules.rules, reference)
  }, [capture, parsedRules.rules])

  const grouped = useMemo(() => {
    const map = new Map<string, typeof result.items>()
    for (const bucket of BUCKET_ORDER) map.set(bucket, [])
    for (const item of result.items) {
      map.get(item.bucket)?.push(item)
    }
    return map
  }, [result.items])

  const counts = useMemo(() => {
    const tally: Record<string, number> = { action: 0, reference: 0, waiting: 0, calendar: 0 }
    for (const item of result.items) tally[item.bucket] += 1
    return tally
  }, [result.items])

  const plainText = useMemo(() => {
    const lines: string[] = []
    for (const bucket of BUCKET_ORDER) {
      const items = grouped.get(bucket) ?? []
      if (items.length === 0) continue
      lines.push(`${BUCKET_LABELS[bucket].toUpperCase()} (${items.length})`)
      for (const item of items) {
        const bits = [item.text]
        if (item.owner) bits.push(`@${item.owner}`)
        if (item.due) bits.push(`due ${item.due.label}`)
        lines.push(`- ${bits.join(' · ')}`)
      }
      lines.push('')
    }
    return lines.join('\n').trim()
  }, [grouped])

  const reset = () => {
    setCapture('')
    setRulesText('')
  }

  const bucketTone: Record<string, 'yellow' | 'blue' | 'coral' | 'mint'> = {
    action: 'yellow',
    waiting: 'coral',
    calendar: 'blue',
    reference: 'mint',
  }

  return (
    <ToolShell
      inputTitle="Capture list"
      outputTitle="Sorted inbox"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Captured items (one per line)"
            value={capture}
            onChange={setCapture}
            rows={9}
            placeholder="Call the landlord about the lease renewal"
            hint="Bullets and numbering are stripped. Everything stays in this browser tab."
          />

          <TextAreaField
            label="Rules (keyword = bucket)"
            value={rulesText}
            onChange={setRulesText}
            rows={7}
            placeholder={'call = action\nread = reference'}
            hint="Buckets: action, reference, waiting, calendar. The first rule that matches a line wins."
          />

          {parsedRules.errors.length > 0 && (
            <ErrorState title="Some rules could not be read" message={parsedRules.errors.join(' ')} />
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={reset}
              icon={<RotateCcw className="h-4 w-4" aria-hidden />}
            >
              Clear everything
            </Button>
          </div>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Lines" value={result.items.length} tone="yellow" />
            <StatBox label="Actions" value={counts.action} tone="yellow" />
            <StatBox label="Waiting" value={counts.waiting} tone="coral" />
            <StatBox label="Reference" value={counts.reference} tone="mint" />
          </StatRow>

          {result.items.length === 0 ? (
            <Note tone="blue">
              Add some captured lines on the left. Every line is matched against your rules in order,
              and anything that matches nothing falls back to an action.
            </Note>
          ) : (
            BUCKET_ORDER.map((bucket) => {
              const items = grouped.get(bucket) ?? []
              if (items.length === 0) return null
              return (
                <section key={bucket} className="min-w-0">
                  <h3 className="flex flex-wrap items-center gap-2 font-display text-sm font-bold">
                    {BUCKET_LABELS[bucket]}
                    <Tag tone={bucketTone[bucket]}>{items.length}</Tag>
                  </h3>
                  <ul className="mt-1 flex flex-col gap-1">
                    {items.map((item) => (
                      <li
                        key={`${item.line}-${item.text}`}
                        className="min-w-0 border-2 border-ink bg-card px-3 py-2 text-[13px]"
                      >
                        <div className="break-words">{item.text}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-600">
                          <span className="font-mono">line {item.line}</span>
                          <span className="font-mono">rule: {item.rule}</span>
                          {item.owner && <span className="font-mono">owner: {item.owner}</span>}
                          {item.due && <span className="font-mono">due: {item.due.label}</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={plainText} label="Copy sorted list" size="sm" />
            <DownloadButton value={plainText} filename="inbox-sorted.txt" label="Download" size="sm" />
          </div>

          <p className="hint">
            The sorting is done by the rules you write, in your browser. Nothing is uploaded and no AI
            is involved.
          </p>
        </div>
      }
    />
  )
}
