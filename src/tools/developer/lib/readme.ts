/**
 * Assembling a README from a set of blocks.
 *
 * The tool holds one block per section so the visitor can rename, fill in,
 * move or remove each part, and the Markdown is rebuilt from scratch every
 * time something changes.
 */

export type ReadmeBlockType =
  | 'overview'
  | 'features'
  | 'install'
  | 'usage'
  | 'api'
  | 'faq'
  | 'contributing'
  | 'license'
  | 'notes'

export interface ReadmeBlock {
  /** Stable key — used to keep the block when the list is reordered. */
  id: string
  type: ReadmeBlockType
  title: string
  body: string
  /** Whether the block appears in the assembled README. */
  enabled: boolean
}

/** The default heading for a block type. */
export const BLOCK_TITLES: Record<ReadmeBlockType, string> = {
  overview: 'Overview',
  features: 'Features',
  install: 'Installation',
  usage: 'Usage',
  api: 'API',
  faq: 'FAQ',
  contributing: 'Contributing',
  license: 'License',
  notes: 'Notes',
}

/** A fresh set of blocks to start from. */
export function defaultBlocks(): ReadmeBlock[] {
  return [
    {
      id: 'overview',
      type: 'overview',
      title: BLOCK_TITLES.overview,
      body: 'One paragraph that says what the project does and who it is for.',
      enabled: true,
    },
    {
      id: 'features',
      type: 'features',
      title: BLOCK_TITLES.features,
      body: '- Fast\n- Small\n- No configuration needed',
      enabled: true,
    },
    {
      id: 'install',
      type: 'install',
      title: BLOCK_TITLES.install,
      body: '```bash\nnpm install my-project\n```',
      enabled: true,
    },
    {
      id: 'usage',
      type: 'usage',
      title: BLOCK_TITLES.usage,
      body: '```bash\nmy-project --help\n```',
      enabled: true,
    },
    {
      id: 'api',
      type: 'api',
      title: BLOCK_TITLES.api,
      body: '| Option | Description |\n| --- | --- |\n| `--help` | Show the help text |',
      enabled: false,
    },
    {
      id: 'faq',
      type: 'faq',
      title: BLOCK_TITLES.faq,
      body: '**Does it need an account?**\n\nNo.',
      enabled: false,
    },
    {
      id: 'contributing',
      type: 'contributing',
      title: BLOCK_TITLES.contributing,
      body: 'Pull requests are welcome. For major changes, open an issue first.',
      enabled: true,
    },
    {
      id: 'license',
      type: 'license',
      title: BLOCK_TITLES.license,
      body: 'MIT',
      enabled: true,
    },
    {
      id: 'notes',
      type: 'notes',
      title: BLOCK_TITLES.notes,
      body: '',
      enabled: false,
    },
  ]
}

/** The anchor GitHub gives a heading. */
export function headingAnchor(title: string): string {
  return title
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
}

/** Build the table of contents from the enabled blocks. */
export function tableOfContents(blocks: ReadmeBlock[]): string {
  const entries = blocks
    .filter((block) => block.enabled && block.title.trim())
    .map((block) => `- [${block.title.trim()}](#${headingAnchor(block.title)})`)
  if (!entries.length) return ''
  return ['## Table of contents', '', ...entries].join('\n')
}

export interface ReadmeMeta {
  name: string
  tagline: string
  repository: string
  license: string
  includeToc: boolean
}

/**
 * Build the README Markdown.
 *
 * Blocks appear in the order given; a block with no title or no body is
 * skipped rather than leaving an empty heading behind.
 */
export function assembleReadme(meta: ReadmeMeta, blocks: ReadmeBlock[]): string {
  const parts: string[] = []

  parts.push(`# ${meta.name.trim() || 'My project'}`)
  if (meta.tagline.trim()) {
    parts.push('', meta.tagline.trim())
  }

  if (meta.includeToc) {
    const toc = tableOfContents(blocks)
    if (toc) parts.push('', toc)
  }

  for (const block of blocks) {
    if (!block.enabled) continue
    const title = block.title.trim()
    const body = block.body.trim()
    if (!title || !body) continue
    parts.push('', `## ${title}`, '', body)
  }

  if (meta.repository.trim()) {
    parts.push('', `**Repository:** ${meta.repository.trim()}`)
  }
  if (meta.license.trim()) {
    parts.push('', `**License:** ${meta.license.trim()}`)
  }

  return parts.join('\n') + '\n'
}

/** The word count of the assembled README, ignoring code fences. */
export function readmeWordCount(markdown: string): number {
  const withoutCode = markdown.replace(/```[\s\S]*?```/g, ' ')
  return withoutCode.split(/\s+/).filter(Boolean).length
}
