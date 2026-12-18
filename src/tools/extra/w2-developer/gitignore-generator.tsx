import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { GITIGNORE_SECTIONS, buildGitignore, summariseGitignore } from './gitignore'

const DEFAULT_SECTIONS = ['node', 'python', 'vscode', 'jetbrains', 'os', 'env', 'build']

const GROUP_ORDER = ['Languages', 'Frameworks', 'Editors', 'System', 'Secrets', 'Build output'] as const

/**
 * Gitignore Generator — builds a `.gitignore` from the languages, frameworks
 * and editors you pick, with an explanation beside every section.
 */
export default function GitignoreGeneratorTool(_props: ToolComponentProps) {
  const [selected, setSelected] = useState<string[]>(DEFAULT_SECTIONS)

  const result = useMemo(() => buildGitignore(selected), [selected])
  const summary = useMemo(() => summariseGitignore(selected), [selected])

  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    )

  const grouped = useMemo(
    () =>
      GROUP_ORDER.map((group) => ({
        group,
        sections: GITIGNORE_SECTIONS.filter((section) => section.group === group),
      })).filter((entry) => entry.sections.length > 0),
    [],
  )

  return (
    <ToolShell
      inputTitle="What are you using?"
      outputTitle=".gitignore"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex min-w-0 flex-col gap-4">
          {grouped.map((entry) => (
            <fieldset key={entry.group} className="border-2 border-ink-200 p-3">
              <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
                {entry.group}
              </legend>
              <div className="flex flex-col gap-2">
                {entry.sections.map((section) => (
                  <label
                    key={section.id}
                    htmlFor={`dev-gitignore-${section.id}`}
                    className="flex items-start gap-2 text-sm"
                  >
                    <input
                      id={`dev-gitignore-${section.id}`}
                      type="checkbox"
                      className="mt-1"
                      checked={selected.includes(section.id)}
                      onChange={() => toggle(section.id)}
                    />
                    <span className="min-w-0">
                      <span className="font-display font-bold">{section.title}</span>
                      <span className="block text-xs text-ink-600">{section.note}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelected(GITIGNORE_SECTIONS.map((section) => section.id))}
            >
              Select all
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
              Select none
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelected(DEFAULT_SECTIONS)}>
              Reset to common
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex min-w-0 flex-col gap-3" aria-live="polite">
          <p className="text-sm text-ink-600">{summary}</p>

          {result.content.trim() === '' ? (
            <div className="flex min-h-[140px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Select at least one section to generate a file.
            </div>
          ) : (
            <>
              <pre className="output-area max-h-[420px] overflow-auto whitespace-pre">
                {result.content}
              </pre>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={result.content} label="Copy .gitignore" size="sm" />
                <DownloadButton
                  value={result.content}
                  filename=".gitignore"
                  label="Download .gitignore"
                  size="sm"
                />
              </div>

              {result.included.length > 0 && (
                <div className="min-w-0">
                  <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                    What each section covers
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {result.included.map((section) => (
                      <li key={section.id} className="border-2 border-ink-200 bg-card px-3 py-2">
                        <p className="font-display text-xs font-bold uppercase tracking-wide">
                          {section.title}
                        </p>
                        <p className="mt-1 text-xs text-ink-600">{section.note}</p>
                        <p className="mt-1 font-mono text-[11px] text-ink-600">
                          {section.patterns.join(' ')}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      }
    />
  )
}
