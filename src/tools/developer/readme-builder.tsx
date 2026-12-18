import { useCallback, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button, IconButton } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import {
  assembleReadme,
  defaultBlocks,
  readmeWordCount,
  tableOfContents,
  type ReadmeBlock,
} from './lib/readme'

/**
 * README Builder — assembles a README out of separate sections.
 *
 * Each section can be renamed, rewritten, turned off, moved or removed, and
 * the Markdown is rebuilt from scratch every time anything changes.
 */

export default function ReadmeBuilderTool(_props: ToolComponentProps) {
  const [name, setName] = useState('My project')
  const [tagline, setTagline] = useState('A short line that says what this is.')
  const [repository, setRepository] = useState('github.com/you/my-project')
  const [license, setLicense] = useState('MIT')
  const [includeToc, setIncludeToc] = useState(true)
  const [blocks, setBlocks] = useState<ReadmeBlock[]>(defaultBlocks)
  const [activeId, setActiveId] = useState<string>(() => defaultBlocks()[0]?.id ?? '')

  const meta = useMemo(
    () => ({ name, tagline, repository, license, includeToc }),
    [includeToc, license, name, repository, tagline],
  )

  const markdown = useMemo(() => assembleReadme(meta, blocks), [blocks, meta])
  const toc = useMemo(() => tableOfContents(blocks), [blocks])
  const active = blocks.find((block) => block.id === activeId) ?? blocks[0]

  const updateBlock = useCallback((id: string, patch: Partial<ReadmeBlock>) => {
    setBlocks((previous) =>
      previous.map((block) => (block.id === id ? { ...block, ...patch } : block)),
    )
  }, [])

  const moveBlock = useCallback((id: string, delta: number) => {
    setBlocks((previous) => {
      const index = previous.findIndex((block) => block.id === id)
      const target = index + delta
      if (index < 0 || target < 0 || target >= previous.length) return previous
      const next = [...previous]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }, [])

  const removeBlock = useCallback((id: string) => {
    setBlocks((previous) => {
      const next = previous.filter((block) => block.id !== id)
      return next.length > 0 ? next : defaultBlocks().slice(0, 1)
    })
  }, [])

  const addBlock = useCallback(() => {
    setBlocks((previous) => {
      const id = `custom-${previous.length}-${previous.map((b) => b.id).join('').length}`
      const block: ReadmeBlock = {
        id,
        type: 'notes',
        title: 'New section',
        body: '',
        enabled: true,
      }
      setActiveId(id)
      return [...previous, block]
    })
  }, [])

  const reset = useCallback(() => {
    setName('My project')
    setTagline('A short line that says what this is.')
    setRepository('github.com/you/my-project')
    setLicense('MIT')
    setIncludeToc(true)
    setBlocks(defaultBlocks())
    setActiveId(defaultBlocks()[0]?.id ?? '')
  }, [])

  return (
    <ToolShell
      inputTitle="Sections"
      outputTitle="README.md"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="readme-name">
                Project name
              </label>
              <input
                id="readme-name"
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="My project"
              />
            </div>
            <div>
              <label className="label" htmlFor="readme-tagline">
                Tagline
              </label>
              <input
                id="readme-tagline"
                className="input"
                value={tagline}
                onChange={(event) => setTagline(event.target.value)}
                placeholder="A short line that says what this is."
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="readme-repo">
                Repository
              </label>
              <input
                id="readme-repo"
                className="input"
                value={repository}
                onChange={(event) => setRepository(event.target.value)}
                placeholder="github.com/you/my-project"
              />
            </div>
            <div>
              <label className="label" htmlFor="readme-license">
                Licence
              </label>
              <input
                id="readme-license"
                className="input"
                value={license}
                onChange={(event) => setLicense(event.target.value)}
                placeholder="MIT"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#171717]"
              checked={includeToc}
              onChange={(event) => setIncludeToc(event.target.checked)}
            />
            Include a table of contents
          </label>
        </div>
      }
      input={
        <>
          <ol className="flex flex-col gap-2">
            {blocks.map((block, index) => (
              <li
                key={block.id}
                className={`flex items-center gap-2 border-2 border-ink px-2 py-1.5 ${
                  block.id === activeId ? 'bg-accent-yellow' : 'bg-white'
                } ${block.enabled ? '' : 'opacity-60'}`}
              >
                <button
                  type="button"
                  className="flex h-6 w-6 shrink-0 items-center justify-center border-2 border-ink bg-card font-display text-[11px] font-bold"
                  onClick={() => setActiveId(block.id)}
                  aria-label={`Edit ${block.title}`}
                >
                  {index + 1}
                </button>
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => setActiveId(block.id)}
                >
                  <span className="block truncate font-display text-xs font-bold">
                    {block.title || 'Untitled section'}
                  </span>
                </button>
                <label className="flex shrink-0 items-center gap-1">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#171717]"
                    checked={block.enabled}
                    onChange={(event) => updateBlock(block.id, { enabled: event.target.checked })}
                    aria-label={`Include ${block.title}`}
                  />
                </label>
                <IconButton
                  label={`Move ${block.title} up`}
                  variant="ghost"
                  onClick={() => moveBlock(block.id, -1)}
                  disabled={index === 0}
                >
                  ↑
                </IconButton>
                <IconButton
                  label={`Move ${block.title} down`}
                  variant="ghost"
                  onClick={() => moveBlock(block.id, 1)}
                  disabled={index === blocks.length - 1}
                >
                  ↓
                </IconButton>
                <IconButton
                  label={`Remove ${block.title}`}
                  variant="ghost"
                  onClick={() => removeBlock(block.id)}
                >
                  ✕
                </IconButton>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={addBlock}>
              Add a section
            </Button>
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>

          {active && (
            <div className="flex flex-col gap-3">
              <div>
                <label className="label" htmlFor="readme-block-title">
                  Section heading
                </label>
                <input
                  id="readme-block-title"
                  className="input"
                  value={active.title}
                  onChange={(event) => updateBlock(active.id, { title: event.target.value })}
                  placeholder="Installation"
                />
              </div>
              <div>
                <label className="label" htmlFor="readme-block-body">
                  Section body <span className="font-normal text-ink-400">(Markdown)</span>
                </label>
                <textarea
                  id="readme-block-body"
                  className="textarea font-mono text-xs"
                  rows={10}
                  value={active.body}
                  onChange={(event) => updateBlock(active.id, { body: event.target.value })}
                  placeholder="## Overview"
                />
              </div>
            </div>
          )}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Sections" value={blocks.filter((block) => block.enabled).length} tone="yellow" />
            <StatBox label="Words" value={readmeWordCount(markdown)} tone="blue" />
            <StatBox label="Characters" value={markdown.length} tone="mint" />
            <StatBox label="Lines" value={markdown.split('\n').length} />
          </StatRow>

          <ToolOutput
            value={markdown}
            downloadName="README.md"
            mime="text/markdown"
            emptyMessage="Your README appears here."
          />

          {toc && (
            <details className="border-2 border-ink bg-card p-3">
              <summary className="cursor-pointer font-display text-xs font-bold uppercase tracking-wider">
                Table of contents
              </summary>
              <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px] text-ink-600">{toc}</pre>
            </details>
          )}

          <p className="hint">
            The Markdown is plain text — copy it into a <code>README.md</code> file. A section with
            no body is left out entirely, so you never get an empty heading.
          </p>
        </>
      }
    />
  )
}
