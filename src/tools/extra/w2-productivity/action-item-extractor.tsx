import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { extractActionItems } from './lib-capture'
import { formatShortDate } from './lib-timeline'
import { DataTable, Note } from './ui'

const SAMPLE_NOTES = `Standup — 4 March

Sarah will send the updated rollout numbers by Friday.
Decision: we ship the new onboarding on the 12th.
Action items:
- Priya to review the pricing page copy before end of week
- Marcus needs to book the venue for the customer workshop
[ ] Draft the Q1 summary deck
[ ] Chase the vendor about the invoice
Open question: should we include the free tier in the launch?

Ben: update the runbook after the deploy.`

/**
 * Pull action items, owners and due dates out of pasted meeting notes.
 *
 * The extractor looks for commitment language — checkboxes, "X will …", "X
 * to …", "needs to …" and the usual action verbs — and reads owners and
 * dates out of the same sentences.
 */
export default function ActionItemExtractor({ tool }: ToolComponentProps) {
  void tool

  const [notes, setNotes] = useState(SAMPLE_NOTES)

  const items = useMemo(() => extractActionItems(notes, new Date()), [notes])

  const stats = useMemo(() => {
    const owned = items.filter((item) => item.owner !== null).length
    const dated = items.filter((item) => item.due !== null).length
    return { owned, dated }
  }, [items])

  const plainText = useMemo(() => {
    if (items.length === 0) return ''
    return items
      .map((item) => {
        const bits = [item.text]
        if (item.owner) bits.push(`owner: ${item.owner}`)
        if (item.due) bits.push(`due: ${item.due.label}`)
        return `- ${bits.join(' · ')}`
      })
      .join('\n')
  }, [items])

  const rows = useMemo(
    () =>
      items.map((item) => [
        item.text,
        item.owner ?? '—',
        item.due ? item.due.label : '—',
        item.due ? formatShortDate(item.due.date) : '—',
        item.kind === 'checklist' ? 'checkbox' : 'sentence',
      ]),
    [items],
  )

  const reset = () => setNotes('')

  return (
    <ToolShell
      inputTitle="Meeting notes"
      outputTitle="Action items"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <TextAreaPaste value={notes} onChange={setNotes} />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={reset}
              icon={<RotateCcw className="h-4 w-4" aria-hidden />}
            >
              Clear notes
            </Button>
          </div>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Actions found" value={items.length} tone="yellow" />
            <StatBox label="With an owner" value={stats.owned} tone="blue" />
            <StatBox label="With a due date" value={stats.dated} tone="mint" />
            <StatBox
              label="Missing owner"
              value={items.length - stats.owned}
              tone="coral"
              hint="Worth chasing in the meeting"
            />
          </StatRow>

          {items.length === 0 ? (
            <Note tone="blue">
              Paste some notes on the left. Checkbox lines, sentences that start with a verb and
              sentences naming somebody with &ldquo;will&rdquo; or &ldquo;to&rdquo; are picked up.
            </Note>
          ) : (
            <DataTable
              head={['Action', 'Owner', 'Due', 'Date', 'Found by']}
              rows={rows}
              align={['left', 'left', 'left', 'left', 'left']}
            />
          )}

          {items.some((item) => item.owner === null) && items.length > 0 && (
            <Note tone="coral">
              {items.filter((item) => item.owner === null).length} action
              {items.filter((item) => item.owner === null).length === 1 ? ' has' : 's have'} no owner
              in the notes — someone needs to pick those up.
            </Note>
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={plainText} label="Copy action list" size="sm" />
            <DownloadButton value={plainText} filename="action-items.txt" label="Download" size="sm" />
          </div>

          <p className="hint">
            This reads patterns out of the text you paste — it does not understand your notes. Check
            the list before you send it on.
          </p>
        </div>
      }
    />
  )
}

/** The notes textarea, kept local so the file stays tidy. */
function TextAreaPaste({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const id = 'prod-actions-notes'
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>
        Paste your meeting notes
      </label>
      <textarea
        id={id}
        className="textarea font-mono text-[13px]"
        rows={14}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        placeholder={'Sarah will send the numbers by Friday.\n- [ ] Draft the summary deck'}
      />
      <p className="hint mt-1">
        Lines starting with <code className="font-mono">[ ]</code> are read as actions too. Nothing
        leaves this tab.
      </p>
    </div>
  )
}
