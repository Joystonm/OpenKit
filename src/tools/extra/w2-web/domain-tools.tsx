import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { validateHostname } from './lib/domain'
import { TLDS } from './data/tlds'
import { DetailRow, Field, ProblemList, ProblemRow, SubHead } from './shared'

/* -------------------------------------------------------------------------- */
/*  Entry point                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The Web Development domain rules checker.
 */
export default function WebDomainTool({ tool }: ToolComponentProps) {
  if (tool.id !== 'web-domain-rules-checker') {
    return (
      <EmptyState
        title="Unknown tool"
        description={`No domain tool is registered under the id "${tool.id}".`}
      />
    )
  }
  return <DomainRulesCheckerTool />
}

/* -------------------------------------------------------------------------- */
/*  Domain Rules Checker                                                      */
/* -------------------------------------------------------------------------- */

function DomainRulesCheckerTool() {
  const baseId = useId()
  const [hostname, setHostname] = useState('www.example.com')
  const [tldSearch, setTldSearch] = useState('')

  const result = useMemo(() => validateHostname(hostname), [hostname])

  const tlds = useMemo(() => {
    const wanted = tldSearch.trim().toLowerCase().replace(/^\./, '')
    if (wanted === '') return TLDS
    return TLDS.filter((entry) => entry.tld.includes(wanted))
  }, [tldSearch])

  const report = useMemo(() => {
    if (hostname.trim() === '') return ''
    const lines: string[] = []
    lines.push(`Host name: ${hostname.trim()}`)
    lines.push(`Result: ${result.valid ? 'PASS' : 'FAIL'}`)
    lines.push('')
    lines.push('Rules:')
    for (const check of result.checks) {
      lines.push(`  [${check.passed ? 'PASS' : 'FAIL'}] ${check.rule} — ${check.detail}`)
    }
    if (result.labels.length > 0) {
      lines.push('')
      lines.push('Labels:')
      for (const label of result.labels) {
        lines.push(
          `  ${label.label} (${label.length} characters) — ${label.valid ? 'valid' : label.issue}`,
        )
      }
    }
    if (result.tld !== '') {
      lines.push('')
      lines.push(`Top-level domain: .${result.tld} (${result.tldType ?? 'unknown type'})`)
    }
    return lines.join('\n')
  }, [hostname, result])

  return (
    <ToolShell
      inputTitle="Host name"
      outputTitle="Rules"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <Field
            label="Host name to check"
            htmlFor={baseId}
            hint="A domain name such as www.example.com — no scheme, no path."
          >
            <input
              id={baseId}
              className="input font-mono text-[13px]"
              value={hostname}
              placeholder="www.example.com"
              onChange={(e) => setHostname(e.target.value)}
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setHostname('www.example.com')}>
              Load example
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setHostname('')}
              disabled={hostname === ''}
            >
              Clear
            </Button>
          </div>

          <div className="border-t-2 border-ink-100 pt-3">
            <SubHead>Top-level domains</SubHead>
            <div className="mt-2 flex flex-col gap-2">
              <Field
                label="Search the root zone"
                htmlFor={`${baseId}-tld`}
                hint={`${tlds.length} of ${TLDS.length} top-level domains shown`}
              >
                <input
                  id={`${baseId}-tld`}
                  className="input font-mono text-[13px]"
                  value={tldSearch}
                  placeholder="co, dev, uk…"
                  onChange={(e) => setTldSearch(e.target.value)}
                />
              </Field>
            </div>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {tlds.slice(0, 120).map((entry) => (
                <li key={entry.tld}>
                  <span
                    className={
                      entry.type === 'ccTLD'
                        ? 'chip chip-blue'
                        : entry.type === 'gTLD'
                          ? 'chip chip-mint'
                          : entry.type === 'sponsored'
                            ? 'chip chip-yellow'
                            : 'chip chip-ink'
                    }
                  >
                    .{entry.tld}
                  </span>
                </li>
              ))}
            </ul>
            {tlds.length > 120 && (
              <p className="hint mt-2">Showing the first 120 — narrow the search to see more.</p>
            )}
            <p className="hint mt-2">
              Blue is a country code, green a generic domain, yellow a sponsored namespace and black
              an infrastructure name.
            </p>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {hostname.trim() === '' ? (
            <EmptyState
              title="Nothing to check yet"
              description="Type a host name on the left and the DNS rules are applied to it."
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Result"
                  value={result.valid ? 'PASS' : 'FAIL'}
                  tone={result.valid ? 'mint' : 'coral'}
                  hint={result.valid ? 'the name is usable' : 'the name breaks a rule'}
                />
                <StatBox label="Length" value={result.totalLength} tone="blue" hint="of 253" />
                <StatBox label="Labels" value={result.labels.length} tone="yellow" />
                <StatBox
                  label="TLD"
                  value={result.tld === '' ? '—' : `.${result.tld}`}
                  tone={result.tldKnown ? 'mint' : 'neutral'}
                  hint={result.tldType ?? undefined}
                />
              </StatRow>

              <div>
                <SubHead>Rules applied</SubHead>
                <div className="mt-2">
                  <ProblemList>
                    {result.checks.map((check) => (
                      <ProblemRow key={check.rule} tone={check.passed ? 'ok' : 'error'}>
                        {check.rule} — {check.detail}
                      </ProblemRow>
                    ))}
                  </ProblemList>
                </div>
              </div>

              {result.errors.length > 0 && (
                <div>
                  <SubHead>Errors</SubHead>
                  <div className="mt-2">
                    <ProblemList>
                      {result.errors.map((error, index) => (
                        <ProblemRow key={index} tone="error">
                          {error}
                        </ProblemRow>
                      ))}
                    </ProblemList>
                  </div>
                </div>
              )}

              {result.warnings.length > 0 && (
                <div>
                  <SubHead>Warnings</SubHead>
                  <div className="mt-2">
                    <ProblemList>
                      {result.warnings.map((warning, index) => (
                        <ProblemRow key={index} tone="warn">
                          {warning}
                        </ProblemRow>
                      ))}
                    </ProblemList>
                  </div>
                </div>
              )}

              {result.labels.length > 0 && (
                <div>
                  <SubHead>Labels</SubHead>
                  <div className="mt-2">
                    {result.labels.map((label, index) => (
                      <DetailRow
                        key={`${label.label}-${index}`}
                        label={label.label}
                        value={
                          label.valid ? (
                            <span className="font-mono text-[13px]">
                              {label.length} characters — valid
                            </span>
                          ) : (
                            <span className="font-mono text-[13px] text-[#a4262c]">
                              {label.length} characters — {label.issue}
                            </span>
                          )
                        }
                      />
                    ))}
                  </div>
                </div>
              )}

              <ToolOutput
                value={report}
                emptyMessage="The rule report appears here."
                downloadName="domain-check.txt"
              />
            </>
          )}
        </div>
      }
    />
  )
}
