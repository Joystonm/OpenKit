/**
 * Directory tree builder.
 *
 * Takes a flat list of paths (as pasted by the user) and folds them into a
 * tree of folders and files, plus a summary of counts and depth.
 */

import { normalisePath } from './lib-glob'

export interface TreeNode {
  /** Segment name for this node. */
  name: string
  /** Full path from the root. */
  path: string
  /** `folder` for directories, `file` for leaves. */
  type: 'folder' | 'file'
  /** Child nodes — always empty for files. */
  children: TreeNode[]
  /** Number of files at or below this node. */
  fileCount: number
}

export interface TreeSummary {
  /** Number of distinct file paths in the tree. */
  fileCount: number
  /** Number of distinct folders in the tree. */
  folderCount: number
  /** Deepest file path, measured in segments. */
  maxDepth: number
  /** Deepest folder path, measured in segments. */
  maxFolderDepth: number
  /** Paths that were listed more than once. */
  duplicatePaths: number
  /** Paths that were ignored because they were blank. */
  skipped: number
}

export interface TreeResult {
  root: TreeNode
  summary: TreeSummary
}

/**
 * Build a directory tree from a list of paths.
 *
 * A path ending in `/` is treated as an explicit folder. Duplicate paths are
 * collapsed (and counted) rather than producing two identical nodes.
 */
export function buildTree(paths: string[]): TreeResult {
  const root: TreeNode = {
    name: '',
    path: '',
    type: 'folder',
    children: [],
    fileCount: 0,
  }

  const folders = new Map<string, TreeNode>()
  const files = new Map<string, TreeNode>()
  let duplicatePaths = 0
  let skipped = 0

  for (const raw of paths) {
    const trimmed = raw.trim()
    if (!trimmed) {
      skipped += 1
      continue
    }

    const explicitFolder = /[/\\]$/.test(trimmed)
    const cleaned = normalisePath(trimmed).replace(/^\/+/, '').replace(/\/+$/, '')
    if (!cleaned) {
      skipped += 1
      continue
    }

    const segments = cleaned.split('/').filter(Boolean)
    if (segments.length === 0) {
      skipped += 1
      continue
    }

    let parent = root
    let parentPath = ''

    for (let i = 0; i < segments.length - 1; i += 1) {
      const segment = segments[i]
      parentPath = parentPath ? `${parentPath}/${segment}` : segment
      let folder = folders.get(parentPath)
      if (!folder) {
        folder = {
          name: segment,
          path: parentPath,
          type: 'folder',
          children: [],
          fileCount: 0,
        }
        folders.set(parentPath, folder)
        parent.children.push(folder)
      }
      parent = folder
    }

    const leafName = segments[segments.length - 1]
    const leafPath = parentPath ? `${parentPath}/${leafName}` : leafName

    if (explicitFolder) {
      if (!folders.has(leafPath)) {
        folders.set(leafPath, {
          name: leafName,
          path: leafPath,
          type: 'folder',
          children: [],
          fileCount: 0,
        })
        parent.children.push({
          name: leafName,
          path: leafPath,
          type: 'folder',
          children: [],
          fileCount: 0,
        })
        // Re-use the node that was just pushed so counts stay consistent.
        const pushed = parent.children[parent.children.length - 1]
        folders.set(leafPath, pushed)
      }
      continue
    }

    if (files.has(leafPath)) {
      duplicatePaths += 1
      continue
    }

    const node: TreeNode = {
      name: leafName,
      path: leafPath,
      type: 'file',
      children: [],
      fileCount: 1,
    }
    files.set(leafPath, node)
    parent.children.push(node)
  }

  const folderCount = folders.size
  let maxDepth = 0
  let maxFolderDepth = 0

  const annotate = (node: TreeNode, depth: number): number => {
    let count = 0
    if (node.type === 'file') {
      count = 1
    } else {
      for (const child of node.children) {
        count += annotate(child, depth + 1)
      }
    }
    node.fileCount = count
    if (node.type === 'folder' && node.path) {
      maxFolderDepth = Math.max(maxFolderDepth, depth)
    }
    if (node.type === 'file') {
      maxDepth = Math.max(maxDepth, depth)
    }
    return count
  }

  annotate(root, 0)

  sortTree(root)

  return {
    root,
    summary: {
      fileCount: files.size,
      folderCount,
      maxDepth,
      maxFolderDepth,
      duplicatePaths,
      skipped,
    },
  }
}

/** Sort folders before files, then alphabetically, recursively. */
function sortTree(node: TreeNode): void {
  node.children.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1
    return a.name.localeCompare(b.name)
  })
  for (const child of node.children) sortTree(child)
}

/**
 * Render the tree as indented text (the classic `tree` command look).
 * Useful for copy-to-clipboard and for downloading as a `.txt` listing.
 */
export function treeToText(root: TreeNode, options: { showCounts?: boolean } = {}): string {
  const lines: string[] = []

  const walk = (node: TreeNode, prefix: string): void => {
    node.children.forEach((child, index) => {
      const isLast = index === node.children.length - 1
      const branch = isLast ? '└── ' : '├── '
      const suffix = options.showCounts && child.type === 'folder' ? `  (${child.fileCount})` : ''
      lines.push(`${prefix}${branch}${child.name}${suffix}`)
      walk(child, `${prefix}${isLast ? '    ' : '│   '}`)
    })
  }

  walk(root, '')
  return lines.join('\n')
}

/** Flatten the tree back into a sorted list of paths. */
export function treeToPaths(root: TreeNode): string[] {
  const paths: string[] = []
  const walk = (node: TreeNode): void => {
    if (node.type === 'file' && node.path) paths.push(node.path)
    for (const child of node.children) walk(child)
  }
  walk(root)
  return paths.sort()
}
