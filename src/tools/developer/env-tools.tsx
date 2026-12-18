import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { formatEnv, parseEnv } from './lib/env'
import { ResetButton } from './ui'

/**
 * The environment file editor: it parses a `.env` file, lists the variables it
 * contains, flags the problems it finds and writes a cleaned copy.
 */
export default function DeveloperEnvTool({ tool }: ToolComponentProps) {
  const [source, setSource] = useState('')

  const parsed = useMemo(() => parseEnv(source), [source])
  const formatted = useMemo(() => formatEnv(parsed.entries), [parsed.entries])

  const errors = parsed.issues.filter((issue) => issue.severity === 'error')
  const warnings = parsed.issues.filter((issue) => issue.severity === 'warning')

  if (tool.id !== 'env-file-editor') {
    return (
      <ToolShell
        input={
          <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
        }
        output={
          <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
        }
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Environment file"
      outputTitle="Variables"
      input={
        <>
          <ToolTextArea
            label=".env contents"
            id="env-file-editor-input"
            value={source}
            onChange={setSource}
            rows={14}
            placeholder={'DATABASE_URL="postgres://localhost/app"\nPORT=3000\n# a comment\nDEBUG=true'}
            hint="Comments, blank lines, export prefixes and quoted values are all understood."
          />
          <ResetButton onClick={() => setSource('')} />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Variables" value={parsed.entries.length} tone="yellow" />
            <StatBox label="Errors" value={errors.length} tone="coral" />
            <StatBox label="Warnings" value={warnings.length} tone="blue" />
            <StatBox label="Issues" value={parsed.issues.length} tone="mint" />
          </StatRow>

          {source.trim() === '' && (
            <EmptyState
              title="Nothing to read yet"
              description="Paste the contents of a .env file on the left to inspect it."
            />
          )}

          {parsed.entries.length > 0 && (
            <Panel title="Variables">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b-2 border-ink">
                      <th className="py-1 pr-3 font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                        Name
                      </th>
                      <th className="py-1 pr-3 font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                        Value
                      </th>
                      <th className="py-1 font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                        Line
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.entries.map((entry) => (
                      <tr key={`${entry.key}-${entry.line}`} className="border-b border-ink-200">
                        <td className="py-1 pr-3 font-mono text-[13px] break-all">{entry.key}</td>
                        <td className="py-1 pr-3 font-mono text-[13px] break-all">
                          {entry.value === '' ? '(empty)' : entry.value}
                        </td>
                        <td className="py-1 font-mono text-xs text-ink-400">{entry.line}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {parsed.issues.length > 0 && (
            <Panel title="Issues">
              <ul className="flex flex-col gap-2 text-sm">
                {parsed.issues.map((issue, index) => (
                  <li key={`${issue.line}-${index}`} className="flex gap-2">
                    <span
                      className={
                        issue.severity === 'error' ? 'chip chip-coral' : 'chip chip-yellow'
                      }
                    >
                      {issue.severity === 'error' ? 'Error' : 'Warning'}
                    </span>
                    <span className="min-w-0 break-words">{issue.message}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {parsed.entries.length > 0 && (
            <>
              <ToolOutput
                value={formatted}
                downloadName=".env"
                mime="text/plain;charset=utf-8"
                emptyMessage="Paste a .env file on the left."
              />
              <CopyButton
                value={formatted}
                label="Copy cleaned file"
                variant="secondary"
              />
            </>
          )}
        </>
      }
    />
  )
}
