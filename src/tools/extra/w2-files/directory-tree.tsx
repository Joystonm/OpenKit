import { useMemo, useState } from 'react'
import { FolderOpen } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { buildTree, treeToPaths, treeToText } from './lib-tree'
import type { TreeNode } from './lib-tree'
import { Mono } from './w2-files-ui'

const SAMPLE = `src/tools/files/index.ts
src/tools/files/lib.ts
src/tools/files/files-ui.tsx
src/components/ui/Button.tsx
src/components/ui/Panel.tsx
src/utils/download.ts
README.md
package.json`

/** Recursively render one level of the tree. */
function TreeBranch({
  node,
  depth,
  showCounts,
}: {
  node: TreeNode
  depth: number
  showCounts: boolean
}) {
  if (node.children.length === 0) return null

  return (
    <ul className="min-w-0">
      {node.children.map((child) => (
        <li key={child.path} className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 py-0.5">
            <span className="min-w-0 break-all font-mono text-[12px]">
              {child.type === 'folder' ? (
                <span className="font-bold">{child.name}/</span>
              ) : (
                <span>{child.name}</span>
              )}
            </span>
            {showCounts && child.type === 'folder' && (
              <span className="whitespace-nowrap text-[11px] text-ink-400">
                {child.fileCount} file{child.fileCount === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <div className="border-l-2 border-ink-200 pl-3">
            <TreeBranch node={child} depth={depth + 1} showCounts={showCounts} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/**
 * Directory Tree Builder — turns a flat list of paths into a folder tree.
 *
 * Pure text in, pure text out; nothing is read from disk.
 */
export default function DirectoryTreeTool({ tool }: ToolComponentProps) {
  const [paths, setPaths] = useState(SAMPLE)
  const [showCounts, setShowCounts] = useState(true)

  const result = useMemo(() => buildTree(paths.split(/\r?\n/)), [paths])
  const text = useMemo(() => treeToText(result.root, { showCounts }), [result, showCounts])
  const flat = useMemo(() => treeToPaths(result.root).join('\n'), [result])

  const deepest = useMemo(() => {
    let deepestPath = ''
    let deepestDepth = 0
    const walk = (node: TreeNode): void => {
      if (node.type === 'file' && node.path.split('/').length > deepestDepth) {
        deepestDepth = node.path.split('/').length
        deepestPath = node.path
      }
      for (const child of node.children) walk(child)
    }
    walk(result.root)
    return deepestPath
  }, [result])

  return (
    <ToolShell
      inputTitle="Paths"
      outputTitle="Tree"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <ToolTextArea
            id="tree-paths"
            label="Paths (one per line)"
            value={paths}
            onChange={setPaths}
            rows={14}
            placeholder="src/components/ui/Button.tsx"
            hint="Use forward or backslashes. A trailing slash marks a folder."
          />

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showCounts}
              onChange={(event) => setShowCounts(event.target.checked)}
            />
            Show the file count next to each folder
          </label>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setPaths(SAMPLE)
              setShowCounts(true)
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox label="Files" value={result.summary.fileCount} tone="mint" />
            <StatBox label="Folders" value={result.summary.folderCount} tone="blue" />
            <StatBox label="Max depth" value={result.summary.maxDepth} tone="yellow" />
            <StatBox
              label="Duplicates"
              value={result.summary.duplicatePaths}
              tone={result.summary.duplicatePaths > 0 ? 'coral' : 'neutral'}
              hint={result.summary.duplicatePaths > 0 ? 'paths listed twice' : undefined}
            />
          </StatRow>

          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={text} label="Copy tree" size="sm" />
            <DownloadButton value={text} filename="directory-tree.txt" size="sm" />
            <DownloadButton value={flat} filename="directory-paths.txt" size="sm" />
          </div>

          {result.summary.fileCount === 0 && result.summary.folderCount === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              {tool.name} turns a list of paths into a folder tree.
            </div>
          ) : (
            <div className="max-h-[420px] overflow-auto border-2 border-ink bg-card px-3 py-3">
              <div className="mb-2 flex items-center gap-2 border-b-2 border-ink-200 pb-2 font-display text-sm font-bold">
                <FolderOpen className="h-4 w-4" aria-hidden />
                root
              </div>
              <TreeBranch node={result.root} depth={0} showCounts={showCounts} />
            </div>
          )}

          {deepest && (
            <p className="text-xs text-ink-400">
              Deepest path: <Mono>{deepest}</Mono>
              {result.summary.skipped > 0 && ` · ${result.summary.skipped} blank line(s) ignored`}
            </p>
          )}
        </div>
      }
    />
  )
}
