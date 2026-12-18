import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput, ToolInput } from '@/components/tools/TextToolFrame'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  bumpVersion,
  compareVersions,
  explainRange,
  formatVersion,
  isValidRange,
  parseVersion,
  satisfies,
} from './lib/semver'
import type { ReleaseKind } from './lib/semver'
import { ResetButton, ToolError } from './ui'

/**
 * Semantic version tools.
 *
 * Everything here is a pure calculation over the text in the boxes — no
 * registry is consulted, so a version range is checked against the rules in
 * the SemVer specification and npm's range grammar rather than a live
 * package index.
 */

const RELEASE_KINDS: ReleaseKind[] = ['major', 'minor', 'patch', 'prerelease']

interface ListEntry {
  text: string
  kind: 'version' | 'range' | 'invalid'
  detail: string
}

export default function DeveloperVersionTool({ tool }: ToolComponentProps) {
  const [version, setVersion] = useState('1.4.2')
  const [range, setRange] = useState('^1.2.0')
  const [list, setList] = useState('')

  const parsed = useMemo(() => (version.trim() === '' ? null : parseVersion(version)), [version])

  const rangeValid = useMemo(
    () => (range.trim() === '' ? null : isValidRange(range)),
    [range],
  )

  const satisfiesRange = useMemo(() => {
    if (version.trim() === '' || range.trim() === '') return null
    return satisfies(version, range)
  }, [version, range])

  const explanation = useMemo(() => {
    if (version.trim() === '' || range.trim() === '') return []
    return explainRange(version, range)
  }, [version, range])

  const bumps = useMemo(() => {
    if (!parsed) return []
    return RELEASE_KINDS.map((kind) => ({
      kind,
      value: bumpVersion(version, kind),
    }))
  }, [parsed, version])

  const listEntries = useMemo<ListEntry[]>(() => {
    return list
      .split(/\r\n|\r|\n/)
      .map((line) => line.trim())
      .filter((line) => line !== '')
      .map((line) => {
        if (parseVersion(line)) {
          return { text: line, kind: 'version' as const, detail: 'Exact version.' }
        }
        if (isValidRange(line)) {
          return { text: line, kind: 'range' as const, detail: 'Valid range.' }
        }
        return { text: line, kind: 'invalid' as const, detail: 'Not a version or a range.' }
      })
  }, [list])

  const comparison = useMemo(() => {
    const versions = listEntries
      .map((entry) => parseVersion(entry.text))
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    if (versions.length < 2) return null
    const sorted = [...versions].sort(compareVersions)
    return {
      highest: formatVersion(sorted[sorted.length - 1]),
      lowest: formatVersion(sorted[0]),
      order: sorted.map(formatVersion),
    }
  }, [listEntries])

  const summary = useMemo(() => {
    const lines: string[] = []
    if (parsed) {
      lines.push(`Version: ${formatVersion(parsed)}`)
      lines.push(`Major: ${parsed.major}`)
      lines.push(`Minor: ${parsed.minor}`)
      lines.push(`Patch: ${parsed.patch}`)
      if (parsed.prerelease.length > 0) lines.push(`Prerelease: ${parsed.prerelease.join('.')}`)
      if (parsed.build.length > 0) lines.push(`Build: ${parsed.build.join('.')}`)
      lines.push('')
      lines.push(`Range: ${range || '(none)'}`)
      lines.push(`Satisfies range: ${satisfiesRange === null ? 'n/a' : satisfiesRange ? 'yes' : 'no'}`)
      for (const note of explanation) lines.push(note)
      lines.push('')
      lines.push('Next releases:')
      for (const bump of bumps) {
        if (bump.value) lines.push(`  ${bump.kind}: ${bump.value}`)
      }
    }
    if (listEntries.length > 0) {
      lines.push('')
      lines.push('Listed versions and ranges:')
      for (const entry of listEntries) {
        lines.push(`  ${entry.text} — ${entry.detail}`)
      }
    }
    if (comparison) {
      lines.push('')
      lines.push(`Lowest: ${comparison.lowest}`)
      lines.push(`Highest: ${comparison.highest}`)
      lines.push(`Order: ${comparison.order.join(' < ')}`)
    }
    return lines.join('\n')
  }, [parsed, range, satisfiesRange, explanation, bumps, listEntries, comparison])

  switch (tool.id) {
    case 'semver-comparator': {
      return (
        <ToolShell
          inputTitle="Version"
          outputTitle="Analysis"
          input={
            <>
              <ToolTextArea
                label="Version"
                id="semver-comparator-version"
                value={version}
                onChange={setVersion}
                rows={3}
                placeholder="1.4.2"
                hint="A full semantic version, for example 1.4.2 or 2.0.0-beta.1."
              />
              <ToolInput
                label="Range to test against"
                id="semver-comparator-range"
                value={range}
                onChange={setRange}
                placeholder="^1.2.0"
                hint="Supports ^, ~, x wildcards, hyphen ranges, comparisons and || unions."
              />
              <ToolTextArea
                label="Other versions or ranges (one per line)"
                id="semver-comparator-list"
                value={list}
                onChange={setList}
                rows={5}
                placeholder={'1.2.3\n2.0.0-beta.1\n>=1.0.0 <2.0.0'}
                hint="Each line is checked on its own and the exact versions are ordered."
              />
              <ResetButton
                onClick={() => {
                  setVersion('')
                  setRange('')
                  setList('')
                }}
              />
            </>
          }
          output={
            <>
              {version.trim() !== '' && !parsed && (
                <ToolError message="That is not a complete semantic version. Use major.minor.patch." />
              )}
              {range.trim() !== '' && rangeValid === false && (
                <ToolError message="That range could not be parsed." />
              )}
              {!parsed && (
                <EmptyState
                  title="Nothing to compare yet"
                  description="Enter a semantic version on the left to see how it breaks down."
                />
              )}
              {parsed && (
                <>
                  <StatRow>
                    <StatBox label="Version" value={formatVersion(parsed)} tone="yellow" />
                    <StatBox label="Prerelease" value={parsed.prerelease.length > 0 ? 'yes' : 'no'} />
                    <StatBox
                      label="Satisfies range"
                      value={satisfiesRange === null ? '—' : satisfiesRange ? 'yes' : 'no'}
                      tone={satisfiesRange ? 'mint' : 'coral'}
                    />
                    <StatBox label="Range valid" value={rangeValid === null ? '—' : rangeValid ? 'yes' : 'no'} tone="blue" />
                  </StatRow>

                  <Panel title="Breakdown">
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      <dt className="text-ink-600">Major</dt>
                      <dd className="font-mono">{parsed.major}</dd>
                      <dt className="text-ink-600">Minor</dt>
                      <dd className="font-mono">{parsed.minor}</dd>
                      <dt className="text-ink-600">Patch</dt>
                      <dd className="font-mono">{parsed.patch}</dd>
                      <dt className="text-ink-600">Prerelease</dt>
                      <dd className="font-mono">
                        {parsed.prerelease.length > 0 ? parsed.prerelease.join('.') : '—'}
                      </dd>
                      <dt className="text-ink-600">Build</dt>
                      <dd className="font-mono">
                        {parsed.build.length > 0 ? parsed.build.join('.') : '—'}
                      </dd>
                    </dl>
                  </Panel>

                  {explanation.length > 0 && (
                    <Panel title="Range check">
                      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                        {explanation.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    </Panel>
                  )}

                  <Panel title="Next releases">
                    <ul className="flex flex-col gap-2">
                      {bumps.map((bump) => (
                        <li key={bump.kind} className="flex items-center justify-between gap-2">
                          <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                            {bump.kind}
                          </span>
                          <span className="font-mono text-[13px]">{bump.value ?? '—'}</span>
                          {bump.value && (
                            <CopyButton value={bump.value} label="Copy" size="sm" variant="ghost" />
                          )}
                        </li>
                      ))}
                    </ul>
                  </Panel>

                  {listEntries.length > 0 && (
                    <Panel title="Listed versions and ranges">
                      <ul className="flex flex-col gap-2">
                        {listEntries.map((entry) => (
                          <li key={entry.text} className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[13px] break-all">{entry.text}</span>
                            <span
                              className={
                                entry.kind === 'invalid'
                                  ? 'border-2 border-ink bg-accent-coral px-2 py-0.5 text-[11px] font-bold uppercase'
                                  : 'border-2 border-ink bg-accent-mint px-2 py-0.5 text-[11px] font-bold uppercase'
                              }
                            >
                              {entry.detail}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {comparison && (
                        <p className="mt-3 text-sm">
                          Lowest <span className="font-mono">{comparison.lowest}</span>, highest{' '}
                          <span className="font-mono">{comparison.highest}</span>. Order:{' '}
                          <span className="font-mono break-all">{comparison.order.join(' < ')}</span>
                        </p>
                      )}
                    </Panel>
                  )}

                  <ToolOutput
                    value={summary}
                    downloadName="semver-report.txt"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Enter a version on the left to see the report."
                  />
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
