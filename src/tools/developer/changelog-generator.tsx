import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import {
  COMMIT_TYPES,
  countByType,
  formatChangelog,
  groupCommits,
  parseCommits,
  type ChangelogOptions,
} from './lib/changelog'

/**
 * Changelog Generator — turns Conventional Commits into a changelog.
 *
 * The commits are pasted in as text — either the output of `git log` or a list
 * typed by hand. Nothing is read from a repository and nothing is uploaded.
 */

const SAMPLE = `feat(api): add pagination to the search endpoint
fix(auth): stop refreshing the token when it is still valid
feat(ui): add a dark mode toggle
docs: explain how the caching works
refactor(core): move the parser into its own module
chore: bump the dependencies
feat(api)!: remove the v1 search endpoint`

export default function ChangelogGeneratorTool(_props: ToolComponentProps) {
  const [input, setInput] = useState(SAMPLE)
  const [release, setRelease] = useState('v1.4.0')
  const [date, setDate] = useState('')
  const [includeBreaking, setIncludeBreaking] = useState(true)
  const [includeHashes, setIncludeHashes] = useState(false)

  const commits = useMemo(() => parseCommits(input), [input])
  const groups = useMemo(() => groupCommits(commits), [commits])
  const counts = useMemo(() => countByType(commits), [commits])

  const options: ChangelogOptions = { release, date, includeBreaking, includeHashes }
  const markdown = useMemo(() => formatChangelog(groups, commits, options), [commits, groups, options])

  const breaking = commits.filter((commit) => commit.breaking).length
  const unparsed = input.split('\n').filter((line) => line.trim().length > 0).length - commits.length

  const reset = () => {
    setInput(SAMPLE)
    setRelease('v1.4.0')
    setDate('')
    setIncludeBreaking(true)
    setIncludeHashes(false)
  }

  return (
    <ToolShell
      inputTitle="Commits"
      outputTitle="Changelog"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="changelog-release">
                Release
              </label>
              <input
                id="changelog-release"
                className="input"
                value={release}
                onChange={(event) => setRelease(event.target.value)}
                placeholder="v1.4.0"
              />
            </div>
            <div>
              <label className="label" htmlFor="changelog-date">
                Date <span className="font-normal text-ink-400">(optional)</span>
              </label>
              <input
                id="changelog-date"
                className="input"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                placeholder="2026-03-14"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#171717]"
                checked={includeBreaking}
                onChange={(event) => setIncludeBreaking(event.target.checked)}
              />
              Breaking changes section
            </label>
            <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#171717]"
                checked={includeHashes}
                onChange={(event) => setIncludeHashes(event.target.checked)}
              />
              Commit hashes
            </label>
          </div>
        </div>
      }
      input={
        <>
          <div>
            <label className="label" htmlFor="changelog-input">
              Commit lines
            </label>
            <textarea
              id="changelog-input"
              className="textarea font-mono text-xs"
              rows={12}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              spellCheck={false}
              placeholder="feat(api): add pagination to the search endpoint"
            />
            <p className="hint mt-1">
              One commit per line, in the Conventional Commits format:{' '}
              <code>type(scope): subject</code>. A <code>!</code> after the scope marks a breaking
              change, and a leading hash is ignored.
            </p>
          </div>

          {counts.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {counts.map((entry) => {
                const known = COMMIT_TYPES.find((type) => type.value === entry.type)
                return (
                  <li
                    key={entry.type}
                    className="border-2 border-ink bg-accent-blue/40 px-2 py-1 font-mono text-[11px]"
                  >
                    {known?.heading ?? entry.type}: {entry.count}
                  </li>
                )
              })}
            </ul>
          )}

          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Commits" value={commits.length} tone="yellow" />
            <StatBox label="Sections" value={groups.filter((group) => group.commits.length > 0).length} tone="blue" />
            <StatBox label="Breaking" value={breaking} tone="coral" />
            <StatBox label="Not a commit" value={Math.max(0, unparsed)} />
          </StatRow>

          <ToolOutput
            value={markdown}
            downloadName="CHANGELOG.md"
            mime="text/markdown"
            emptyMessage="Paste some commits to see the changelog."
          />

          {unparsed > 0 && (
            <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-xs">
              {unparsed} line{unparsed === 1 ? '' : 's'} did not follow the convention and{' '}
              {unparsed === 1 ? 'was' : 'were'} left out. The usual reasons are a missing colon or
              a type that is not a single word.
            </p>
          )}

          <p className="hint">
            The changelog is Markdown. Copy it into a <code>CHANGELOG.md</code> file, or paste it
            into a release note.
          </p>
        </>
      }
    />
  )
}
