import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { conceptMapStats, parseConceptMap, renderConceptOutline } from './lib-teaching'
import { DataTable, Note, TextAreaField } from './ui'

const SAMPLE = `Photosynthesis
  Light reactions
    Chlorophyll absorbs light
    Water is split
  Calvin cycle
    Carbon is fixed
Cell respiration
  Glycolysis
  Krebs cycle
  Electron transport chain`

/**
 * Concept map builder.
 *
 * An indented list becomes a tree: indentation gives the parent/child
 * relationship and the tool renders the outline, the depth profile and the
 * relationships between the concepts.
 */
export default function ConceptMapBuilder({ tool }: ToolComponentProps) {
  const [text, setText] = useState(SAMPLE)

  const result = useMemo(() => {
    const map = parseConceptMap(text)
    if (map.all.length === 0) {
      return { ok: false as const, error: 'Add at least one concept to build a map.' }
    }
    const stats = conceptMapStats(map)
    const outline = renderConceptOutline(map)

    const rows = map.all.map((node) => {
      const parent = map.all.find((candidate) => candidate.children.includes(node))
      return {
        node,
        parent: parent?.name ?? '—',
        children: node.children.length,
      }
    })

    const relationships = map.all
      .filter((node) => node.children.length > 0)
      .map((node) => `${node.name} → ${node.children.map((child) => child.name).join(', ')}`)

    const textOut = [
      'CONCEPT MAP',
      '',
      ...outline,
      '',
      'RELATIONSHIPS',
      ...relationships.map((line) => `  ${line}`),
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      map,
      stats,
      outline,
      relationships,
      rows,
      text: textOut,
    }
  }, [text])

  const reset = () => setText(SAMPLE)

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Concepts"
        outputTitle={tool.name}
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <p className="hint">Fix the highlighted input and the map will be rebuilt.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Concepts"
      outputTitle={tool.name}
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Concept list"
            value={text}
            onChange={setText}
            rows={12}
            placeholder={'Photosynthesis\n  Light reactions\n    Chlorophyll'}
            hint="Indent a line to make it a child of the line above. You can also write a path: Light reactions > Chlorophyll."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Concepts" value={result.stats.concepts} tone="yellow" />
            <StatBox label="Top level" value={result.stats.roots} tone="blue" hint="root concepts" />
            <StatBox label="Leaves" value={result.stats.leaves} tone="mint" hint="no children" />
            <StatBox label="Depth" value={result.stats.maxDepth} tone="coral" hint="levels deep" />
          </StatRow>

          {result.map.errors.length > 0 && (
            <Note tone="coral">{result.map.errors.join(' ')}</Note>
          )}

          <div>
            <h3 className="font-display text-sm font-bold">Outline</h3>
            <pre className="output-area mt-1 max-h-[320px] overflow-auto whitespace-pre-wrap break-words">
              {result.outline.join('\n')}
            </pre>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold">Parent and child relationships</h3>
            <div className="mt-1">
              <DataTable
                head={['Concept', 'Parent', 'Level', 'Children']}
                align={['left', 'left', 'right', 'right']}
                rows={result.rows.map((row) => [
                  row.node.name,
                  row.parent,
                  row.node.depth,
                  row.children,
                ])}
              />
            </div>
          </div>

          {result.relationships.length > 0 && (
            <div>
              <h3 className="font-display text-sm font-bold">Relationships</h3>
              <ul className="mt-1 flex flex-col gap-0.5">
                {result.relationships.map((line) => (
                  <li key={line} className="break-words font-mono text-[13px]">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.stats.byDepth.length > 1 && (
            <div>
              <h3 className="font-display text-sm font-bold">Concepts per level</h3>
              <div className="mt-1">
                <DataTable
                  head={['Level', 'Concepts']}
                  align={['left', 'right']}
                  rows={result.stats.byDepth.map((entry) => [
                    entry.depth === 0 ? '0 (root)' : String(entry.depth),
                    entry.count,
                  ])}
                />
              </div>
            </div>
          )}

          <Note tone="blue">
            The tree is built from the indentation you typed. Two spaces or one tab count as one level, and a line
            written as a path is attached to the named parent wherever it appears.
          </Note>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.text} label="Copy map" size="sm" />
            <DownloadButton value={result.text} filename="concept-map.txt" label="Download map" size="sm" />
          </div>
        </div>
      }
    />
  )
}
