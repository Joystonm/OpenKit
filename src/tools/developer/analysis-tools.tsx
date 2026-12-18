import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput, ToolInput } from '@/components/tools/TextToolFrame'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { diffLines, diffStats, toLines } from './lib/diff'
import { algorithmNote, decodeJwt, verifyHsJwt, type VerificationResult } from './lib/jwt'
import { ResetButton, ToolError } from './ui'

/**
 * Analysis tools: the regular expression tester, the line-based diff checker
 * and the JWT decoder.
 */

const FLAG_OPTIONS = [
  { flag: 'g', label: 'g', title: 'global — find every match' },
  { flag: 'i', label: 'i', title: 'ignore case' },
  { flag: 'm', label: 'm', title: 'multiline — ^ and $ match at line breaks' },
  { flag: 's', label: 's', title: 'dotAll — . matches line breaks' },
  { flag: 'u', label: 'u', title: 'unicode' },
  { flag: 'y', label: 'y', title: 'sticky — match only at the last position' },
  { flag: 'd', label: 'd', title: 'indices — record the start of every capture group' },
]

interface RegexMatch {
  index: number
  text: string
  groups: Array<string | undefined>
  named: Array<{ name: string; value: string | undefined }>
}

interface RegexOutcome {
  matches: RegexMatch[]
  error: string | null
}

function runRegex(pattern: string, flags: string, subject: string): RegexOutcome {
  if (pattern === '') return { matches: [], error: null }
  const effectiveFlags = flags.includes('g') ? flags : `${flags}g`
  let regex: RegExp
  try {
    regex = new RegExp(pattern, effectiveFlags)
  } catch (error) {
    return {
      matches: [],
      error:
        error instanceof Error
          ? `Invalid regular expression: ${error.message}`
          : 'The regular expression is not valid.',
    }
  }

  const matches: RegexMatch[] = []
  try {
    for (const match of subject.matchAll(regex)) {
      const groups = match.slice(1).map((group) => (group === undefined ? undefined : group))
      const named: Array<{ name: string; value: string | undefined }> = []
      if (match.groups) {
        for (const [name, value] of Object.entries(match.groups)) {
          named.push({ name, value })
        }
      }
      matches.push({
        index: match.index ?? 0,
        text: match[0],
        groups,
        named,
      })
    }
  } catch (error) {
    return {
      matches: [],
      error:
        error instanceof Error ? error.message : 'The regular expression could not be run.',
    }
  }

  return { matches, error: null }
}

export default function DeveloperAnalysisTool({ tool }: ToolComponentProps) {
  const [pattern, setPattern] = useState('')
  const [flags, setFlags] = useState('g')
  const [subject, setSubject] = useState('')

  const [left, setLeft] = useState('')
  const [right, setRight] = useState('')

  const [token, setToken] = useState('')
  const [secret, setSecret] = useState('')
  const [verification, setVerification] = useState<VerificationResult | null>(null)
  const [verifying, setVerifying] = useState(false)

  const regex = useMemo(() => runRegex(pattern, flags, subject), [pattern, flags, subject])

  const diff = useMemo(
    () => diffLines(toLines(left), toLines(right)),
    [left, right],
  )
  const stats = useMemo(() => diffStats(diff), [diff])

  const jwt = useMemo(() => {
    if (token.trim() === '') return { value: null as ReturnType<typeof decodeJwt> | null, error: null as string | null }
    try {
      return { value: decodeJwt(token), error: null as string | null }
    } catch (error) {
      return {
        value: null,
        error: error instanceof Error ? error.message : 'The token could not be decoded.',
      }
    }
  }, [token])

  // HS256/384/512 verification runs locally with the Web Crypto HMAC.
  useEffect(() => {
    const algorithm = jwt.value?.header.alg
    if (!jwt.value || !algorithm || secret === '') {
      setVerification(null)
      return
    }
    let cancelled = false
    setVerifying(true)
    void verifyHsJwt(token.trim(), secret, algorithm).then((result) => {
      if (!cancelled) {
        setVerification(result)
        setVerifying(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [jwt.value, secret, token])

  const flagList = useMemo(() => flags.split(''), [flags])

  function toggleFlag(flag: string): void {
    setFlags((current) =>
      current.includes(flag)
        ? current.replace(flag, '')
        : current
            .split('')
            .filter((item) => item !== flag)
            .concat(flag)
            .join(''),
    )
  }

  switch (tool.id) {
    case 'regex-tester':
      return (
        <ToolShell
          inputTitle="Pattern"
          outputTitle="Matches"
          input={
            <>
              <ToolInput
                label="Regular expression"
                id="regex-tester-pattern"
                value={pattern}
                onChange={setPattern}
                placeholder="(\w+)@(\w+)\.com"
                hint="An invalid pattern is reported as an error rather than breaking the page."
              />
              <div>
                <p className="label">Flags</p>
                <div className="flex flex-wrap gap-2">
                  {FLAG_OPTIONS.map((option) => (
                    <button
                      key={option.flag}
                      type="button"
                      title={option.title}
                      aria-pressed={flagList.includes(option.flag)}
                      onClick={() => toggleFlag(option.flag)}
                      className={
                        flagList.includes(option.flag)
                          ? 'chip chip-ink'
                          : 'chip border-ink bg-card text-ink hover:bg-accent-yellow'
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              <ToolTextArea
                label="Test subject"
                id="regex-tester-subject"
                value={subject}
                onChange={setSubject}
                rows={10}
                placeholder="Contact ada@example.com or grace@example.com"
                hint="Matches update as you type."
              />
              <ResetButton
                onClick={() => {
                  setPattern('')
                  setFlags('g')
                  setSubject('')
                }}
              />
            </>
          }
          output={
            <>
              {regex.error && <ToolError title="Invalid pattern" message={regex.error} />}
              {!regex.error && (
                <>
                  <StatRow>
                    <StatBox label="Matches" value={regex.matches.length} tone="yellow" />
                    <StatBox label="Flags" value={flags || 'none'} tone="blue" />
                  </StatRow>
                  {regex.matches.length === 0 ? (
                    <EmptyState
                      title="No matches yet"
                      description={
                        pattern === ''
                          ? 'Enter a pattern on the left to start matching.'
                          : 'The pattern is valid but nothing in the subject matches it.'
                      }
                    />
                  ) : (
                    <Panel title="Match list">
                      <ul className="flex flex-col gap-3">
                        {regex.matches.map((match, matchIndex) => (
                          <li key={`${match.index}-${matchIndex}`} className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="chip chip-yellow">#{matchIndex + 1}</span>
                              <span className="text-xs text-ink-600">
                                at index {match.index}–{match.index + match.text.length}
                              </span>
                            </div>
                            <p className="mt-1 break-all font-mono text-[13px]">
                              <span className="bg-accent-mint px-1">{match.text}</span>
                            </p>
                            {match.groups.length > 0 && (
                              <ul className="mt-2 flex flex-col gap-1 border-l-2 border-ink-200 pl-3">
                                {match.groups.map((group, groupIndex) => (
                                  <li key={groupIndex} className="break-all font-mono text-xs">
                                    <span className="font-bold">${groupIndex + 1}:</span>{' '}
                                    {group ?? '(no match)'}
                                  </li>
                                ))}
                              </ul>
                            )}
                            {match.named.length > 0 && (
                              <ul className="mt-2 flex flex-col gap-1 border-l-2 border-ink-200 pl-3">
                                {match.named.map((group) => (
                                  <li key={group.name} className="break-all font-mono text-xs">
                                    <span className="font-bold">{group.name}:</span>{' '}
                                    {group.value ?? '(no match)'}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  )}
                  <ToolOutput
                    value={regex.matches.map((match) => match.text).join('\n')}
                    downloadName="matches.txt"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Enter a pattern and a subject to see the matches."
                  />
                </>
              )}
            </>
          }
        />
      )

    case 'diff-checker': {
      const unified = diff
        .map((line) => {
          const marker = line.kind === 'added' ? '+' : line.kind === 'removed' ? '-' : ' '
          return `${marker}${line.text}`
        })
        .join('\n')
      return (
        <ToolShell
          inputTitle="Documents"
          outputTitle="Differences"
          input={
            <>
              <ToolTextArea
                label="Original"
                id="diff-checker-left"
                value={left}
                onChange={setLeft}
                rows={9}
                placeholder="Paste the original text on the left."
              />
              <ToolTextArea
                label="Changed"
                id="diff-checker-right"
                value={right}
                onChange={setRight}
                rows={9}
                placeholder="Paste the changed text on the right."
              />
              <ResetButton
                onClick={() => {
                  setLeft('')
                  setRight('')
                }}
              />
            </>
          }
          output={
            <>
              <StatRow>
                <StatBox label="Added" value={stats.added} tone="mint" />
                <StatBox label="Removed" value={stats.removed} tone="coral" />
                <StatBox label="Unchanged" value={stats.unchanged} tone="blue" />
                <StatBox label="Lines" value={diff.length} tone="yellow" />
              </StatRow>
              {left === '' && right === '' ? (
                <EmptyState
                  title="Nothing to compare yet"
                  description="Paste text into both boxes to see the line-by-line differences."
                />
              ) : (
                <>
                  <div className="max-h-[560px] overflow-auto border-2 border-ink bg-card font-mono text-[13px]">
                    {diff.map((line, index) => (
                      <div
                        key={`${index}-${line.kind}`}
                        className={
                          line.kind === 'added'
                            ? 'flex bg-accent-mint/40'
                            : line.kind === 'removed'
                              ? 'flex bg-accent-coral/40'
                              : 'flex'
                        }
                      >
                        <span className="w-10 shrink-0 select-none border-r-2 border-ink-200 px-1 text-right text-xs text-ink-400">
                          {line.leftNumber ?? ''}
                        </span>
                        <span className="w-10 shrink-0 select-none border-r-2 border-ink-200 px-1 text-right text-xs text-ink-400">
                          {line.rightNumber ?? ''}
                        </span>
                        <span
                          className={
                            line.kind === 'added'
                              ? 'w-4 shrink-0 select-none font-bold text-ink'
                              : line.kind === 'removed'
                                ? 'w-4 shrink-0 select-none font-bold text-ink'
                                : 'w-4 shrink-0 select-none text-ink-400'
                          }
                        >
                          {line.kind === 'added' ? '+' : line.kind === 'removed' ? '-' : ' '}
                        </span>
                        <span className="whitespace-pre-wrap break-words px-1">{line.text}</span>
                      </div>
                    ))}
                  </div>
                  <ToolOutput
                    value={unified}
                    downloadName="diff.txt"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Nothing to compare yet."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    case 'jwt-decoder': {
      const decoded = jwt.value
      const algorithm = decoded?.header.alg ?? ''
      const isHmac = algorithm.toUpperCase().startsWith('HS')
      return (
        <ToolShell
          inputTitle="Token"
          outputTitle="Decoded"
          input={
            <>
              <ToolTextArea
                label="JSON Web Token"
                id="jwt-decoder-token"
                value={token}
                onChange={setToken}
                rows={8}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.signature"
                hint="The token is decoded in the browser. Nothing is sent anywhere."
              />
              <ToolInput
                label={isHmac ? 'Shared secret (optional)' : 'Shared secret (not applicable)'}
                id="jwt-decoder-secret"
                value={secret}
                onChange={setSecret}
                type="password"
                placeholder="your-secret"
                hint={
                  isHmac
                    ? 'HS256 tokens can be verified with this secret using a local HMAC.'
                    : 'Only HMAC signatures can be verified with a shared secret.'
                }
              />
              <ResetButton
                onClick={() => {
                  setToken('')
                  setSecret('')
                }}
              />
            </>
          }
          output={
            <>
              {jwt.error && <ToolError title="Could not decode the token" message={jwt.error} />}
              {!jwt.error && !decoded && (
                <EmptyState
                  title="Nothing to decode yet"
                  description="Paste a JSON Web Token on the left to inspect it."
                />
              )}
              {!jwt.error && decoded && (
                <>
                  <StatRow>
                    <StatBox label="Algorithm" value={algorithm || 'unknown'} tone="blue" />
                    <StatBox label="Type" value={String(decoded.header.typ ?? '—')} tone="yellow" />
                    <StatBox
                      label="Signature"
                      value={decoded.signatureText === '' ? 'absent' : 'present'}
                      tone="mint"
                    />
                    <StatBox label="Claims" value={decoded.claims.length} />
                  </StatRow>

                  <Panel title="Header">
                    <pre className="output-area overflow-auto text-[13px]">
                      {JSON.stringify(decoded.header, null, 2)}
                    </pre>
                  </Panel>

                  <Panel title="Payload">
                    <pre className="output-area overflow-auto text-[13px]">
                      {JSON.stringify(decoded.payload, null, 2)}
                    </pre>
                  </Panel>

                  {decoded.claims.length > 0 && (
                    <Panel title="Claim dates">
                      <ul className="flex flex-col gap-2 text-sm">
                        {decoded.claims.map((claim) => (
                          <li key={claim.name} className="flex flex-col">
                            <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                              {claim.name}
                            </span>
                            <span className="font-mono text-[13px] break-all">{claim.value}</span>
                            {claim.note && <span className="text-xs text-ink-400">{claim.note}</span>}
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  )}

                  <Panel title="Signature">
                    <p className="text-sm text-ink-600">
                      {decoded.signatureText === ''
                    ? 'This token has no signature segment at all.'
                    : decoded.signatureReadable
                      ? 'A signature is present. A signature can only be proven valid with the key that produced it.'
                      : 'A signature segment is present but it is not valid Base64URL text.'}
                    </p>
                    <p className="mt-2 text-sm text-ink-600">{algorithmNote(algorithm)}</p>
                    {decoded.signatureText !== '' && (
                      <p className="mt-2 break-all font-mono text-xs text-ink-400">
                        {decoded.signatureText}
                      </p>
                    )}
                  </Panel>

                  {isHmac && secret !== '' && (
                    <div
                      className={
                        verification?.status === 'valid'
                          ? 'border-2 border-ink bg-accent-mint px-4 py-3'
                          : verification?.status === 'invalid'
                            ? 'border-2 border-ink bg-accent-coral/30 px-4 py-3'
                            : 'border-2 border-ink bg-accent-yellow px-4 py-3'
                      }
                    >
                      <p className="font-display text-sm font-bold">
                        {verifying
                          ? 'Checking the signature…'
                          : verification?.status === 'valid'
                            ? 'Signature verified'
                            : verification?.status === 'invalid'
                              ? 'Signature does not match'
                              : 'Could not verify'}
                      </p>
                      {verification && (
                        <p className="mt-1 text-sm text-ink-600">{verification.message}</p>
                      )}
                    </div>
                  )}

                  {!isHmac && algorithm !== '' && (
                    <div className="border-2 border-ink bg-accent-yellow px-4 py-3">
                      <p className="font-display text-sm font-bold">Unverified</p>
                      <p className="mt-1 text-sm text-ink-600">
                        This token uses {algorithm}. Its signature is reported as present but
                        unverified — this tool will not claim that it is valid.
                      </p>
                    </div>
                  )}

                  <ToolOutput
                    value={JSON.stringify(
                      { header: decoded.header, payload: decoded.payload },
                      null,
                      2,
                    )}
                    downloadName="jwt.json"
                    mime="application/json"
                    emptyMessage="Paste a token on the left to decode it."
                  />
                  <CopyButton value={decoded.signingInput} label="Copy signing input" />
                </>
              )}
            </>
          }
        />
      )
    }

    default:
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
}
