import { describe, expect, it } from 'vitest'
import {
  COMMIT_TYPES,
  countByType,
  formatChangelog,
  groupCommits,
  parseCommit,
  parseCommits,
} from './lib/changelog'
import { badgeMarkdown, badgeSvg, measureBadge, DEFAULT_BADGE } from './lib/badges'
import { assembleReadme, defaultBlocks, tableOfContents } from './lib/readme'

describe('the changelog engine', () => {
  it('parses a conventional commit', () => {
    const commit = parseCommit('feat(api)!: drop the v1 endpoints')
    expect(commit).not.toBeNull()
    expect(commit?.type).toBe('feat')
    expect(commit?.scope).toBe('api')
    expect(commit?.breaking).toBe(true)
    expect(commit?.subject).toBe('drop the v1 endpoints')
  })

  it('ignores a leading hash and a leading bullet', () => {
    const commit = parseCommit('- a1b2c3d fix(ui): correct the alignment')
    expect(commit?.type).toBe('fix')
    expect(commit?.scope).toBe('ui')
    expect(commit?.hash).toBe('a1b2c3d')
  })

  it('rejects a line that is not a commit', () => {
    expect(parseCommit('just some notes')).toBeNull()
    expect(parseCommit('## A heading')).toBeNull()
    expect(parseCommit('')).toBeNull()
  })

  it('groups commits by type in the documented order', () => {
    const groups = groupCommits(
      parseCommits('fix: a bug\nfeat: a feature\ndocs: some words\nfeat: another'),
    )
    expect(groups.map((group) => group.value)).toEqual(['feat', 'fix', 'docs'])
    expect(groups[0].commits).toHaveLength(2)
  })

  it('counts the commits by type, most common first', () => {
    const counts = countByType(parseCommits('feat: a\nfeat: b\nfix: c'))
    expect(counts[0]).toEqual({ type: 'feat', count: 2 })
    expect(counts[1]).toEqual({ type: 'fix', count: 1 })
  })

  it('renders the changelog with a breaking section and a hash', () => {
    const commits = parseCommits(
      'a1b2c3d feat(api): add pagination\nd4e5f6a feat(api)!: remove the v1 endpoint',
    )
    const groups = groupCommits(commits)
    const markdown = formatChangelog(groups, commits, {
      release: 'v1.4.0',
      date: '2026-03-14',
      includeBreaking: true,
      includeHashes: true,
    })

    expect(markdown).toContain('## v1.4.0')
    expect(markdown).toContain('_2026-03-14_')
    expect(markdown).toContain('### ⚠ Breaking changes')
    expect(markdown).toContain('remove the v1 endpoint')
    expect(markdown).toContain('`a1b2c3d`')
  })

  it('leaves the breaking section out when it is switched off', () => {
    const commits = parseCommits('feat(api)!: remove the v1 endpoint')
    const markdown = formatChangelog(groupCommits(commits), commits, {
      release: 'v1.0.0',
      date: '',
      includeBreaking: false,
      includeHashes: false,
    })
    expect(markdown).not.toContain('Breaking changes')
  })

  it('never emits an empty section', () => {
    const commits = parseCommits('feat: only one thing')
    const markdown = formatChangelog(groupCommits(commits), commits, {
      release: 'v1',
      date: '',
      includeBreaking: true,
      includeHashes: false,
    })
    expect(markdown).not.toContain('### Fixed')
    expect(markdown).not.toContain('### Chores')
  })

  it('knows the standard commit types', () => {
    expect(COMMIT_TYPES.map((type) => type.value)).toContain('feat')
    expect(COMMIT_TYPES.map((type) => type.value)).toContain('fix')
  })
})

describe('the badge builder', () => {
  it('produces a self-contained SVG', () => {
    const svg = badgeSvg(DEFAULT_BADGE)
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg.endsWith('</svg>')).toBe(true)
    expect(svg).toContain('build')
    expect(svg).toContain('passing')
  })

  it('escapes the characters that would break the XML', () => {
    const svg = badgeSvg({ ...DEFAULT_BADGE, label: 'a & b', message: '<script>' })
    expect(svg).toContain('a &amp; b')
    expect(svg).toContain('&lt;script&gt;')
    expect(svg).not.toContain('<script>')
  })

  it('measures a badge wide enough for its text', () => {
    const narrow = measureBadge({ ...DEFAULT_BADGE, label: 'a', message: 'b' })
    const wide = measureBadge({ ...DEFAULT_BADGE, label: 'a long label', message: 'a long message' })
    expect(wide.width).toBeGreaterThan(narrow.width)
    expect(narrow.height).toBe(20)
  })

  it('makes the for-the-badge style taller', () => {
    const metrics = measureBadge({ ...DEFAULT_BADGE, style: 'for-the-badge' })
    expect(metrics.height).toBe(28)
  })

  it('builds a Markdown snippet that points at the badge service', () => {
    const markdown = badgeMarkdown({ ...DEFAULT_BADGE, label: 'build', message: 'passing' })
    expect(markdown).toBe('![build: passing](https://img.shields.io/badge/build-passing-4C1)')
  })
})

describe('the README builder', () => {
  it('assembles the sections into Markdown', () => {
    const blocks = defaultBlocks()
    const markdown = assembleReadme(
      {
        name: 'My project',
        tagline: 'A short line.',
        repository: 'github.com/you/my-project',
        license: 'MIT',
        includeToc: false,
      },
      blocks,
    )
    expect(markdown).toContain('# My project')
    expect(markdown).toContain('A short line.')
    expect(markdown).toContain('MIT')
  })

  it('leaves a disabled section out', () => {
    const blocks = defaultBlocks().map((block, index) =>
      index === 0 ? { ...block, enabled: false } : block,
    )
    const markdown = assembleReadme(
      { name: 'P', tagline: '', repository: '', license: '', includeToc: false },
      blocks,
    )
    expect(markdown).not.toContain(blocks[0].title)
  })

  it('builds a table of contents from the enabled headings', () => {
    const toc = tableOfContents(defaultBlocks())
    expect(toc).toContain('- [')
    expect(toc.split('\n').length).toBeGreaterThan(2)
  })
})
