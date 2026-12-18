import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { w2FilesTools } from './index'
import {
  COMPRESSION_PROFILES,
  estimateCompression,
  extensionOf,
  profileFor,
} from './lib-compression'
import {
  calendarAge,
  describeAge,
  differenceInDays,
  fileAgeReport,
} from './lib-age'
import { fileExtension, findDuplicates, normaliseName, stripExtension } from './lib-duplicates'
import { evaluateGlob, globToRegExp, matchesGlob } from './lib-glob'
import { hexDump, inspectHeader, matchSignature } from './lib-header'
import { lookupMime, searchMime } from './mime-table'
import { parseFileList, parseSize, parseTargetList, planStorage } from './lib-storage'
import { buildTree, treeToPaths, treeToText } from './lib-tree'
import { readZipDirectory, buildZipBytes } from './lib-zip'

describe('glob matching', () => {
  it('matches a single segment wildcard against the file name only', () => {
    expect(matchesGlob('report.pdf', '*.pdf')).toBe(true)
    expect(matchesGlob('report.pdf', '*.txt')).toBe(false)
    // By default only the last path segment is considered.
    expect(matchesGlob('src/report.pdf', '*.pdf')).toBe(true)
  })

  it('matches the whole path when asked to', () => {
    expect(matchesGlob('src/report.pdf', '**/*.pdf', { matchFullPath: true })).toBe(true)
    expect(matchesGlob('src/deep/report.pdf', 'src/*.pdf', { matchFullPath: true })).toBe(false)
  })

  it('supports question marks and character classes', () => {
    expect(matchesGlob('a1.txt', 'a?.txt')).toBe(true)
    expect(matchesGlob('a12.txt', 'a?.txt')).toBe(false)
    expect(matchesGlob('cat.png', '[abc]at.png')).toBe(true)
    expect(matchesGlob('dog.png', '[!abc]at.png')).toBe(false)
    expect(matchesGlob('m.png', '[a-z].png')).toBe(true)
  })

  it('supports brace alternatives', () => {
    expect(matchesGlob('index.tsx', '*.{ts,tsx}')).toBe(true)
    expect(matchesGlob('index.js', '*.{ts,tsx}')).toBe(false)
  })

  it('honours the case sensitivity switch', () => {
    expect(matchesGlob('Report.PDF', '*.pdf')).toBe(false)
    expect(matchesGlob('Report.PDF', '*.pdf', { caseSensitive: false })).toBe(true)
  })

  it('evaluates a list and reports every name', () => {
    const results = evaluateGlob(['a.ts', 'b.js', 'c.tsx'], '*.{ts,tsx}')
    expect(results).toHaveLength(3)
    expect(results.map((result) => result.matched)).toEqual([true, false, true])
  })

  it('treats an unterminated character class as a literal bracket', () => {
    expect(globToRegExp('a[bc').test('a[bc')).toBe(true)
  })
})

describe('mime table', () => {
  it('looks a type up by extension', () => {
    expect(lookupMime('png')?.mime).toBe('image/png')
    expect(lookupMime('.PNG')?.mime).toBe('image/png')
    expect(lookupMime('not-a-real-extension')).toBeNull()
  })

  it('searches across extension, mime type and description', () => {
    expect(searchMime('png').some((entry) => entry.ext === 'png')).toBe(true)
    expect(searchMime('image/png').some((entry) => entry.ext === 'png')).toBe(true)
    expect(searchMime('archive').length).toBeGreaterThan(3)
  })

  it('filters by category', () => {
    const fonts = searchMime('', 'Font')
    expect(fonts.length).toBeGreaterThan(0)
    expect(fonts.every((entry) => entry.category === 'Font')).toBe(true)
  })
})

describe('directory tree', () => {
  it('nests paths into folders and files', () => {
    const result = buildTree(['src/a.ts', 'src/lib/b.ts', 'README.md'])
    expect(result.summary.fileCount).toBe(3)
    expect(result.summary.folderCount).toBe(2)
    expect(result.summary.maxDepth).toBe(3)
    expect(result.root.children.map((node) => node.name)).toEqual(['src', 'README.md'])
  })

  it('counts repeated paths as duplicates instead of adding nodes', () => {
    const result = buildTree(['a.txt', 'a.txt', 'b.txt'])
    expect(result.summary.fileCount).toBe(2)
    expect(result.summary.duplicatePaths).toBe(1)
  })

  it('renders an indented text tree', () => {
    const result = buildTree(['src/a.ts'])
    expect(treeToText(result.root)).toContain('src')
    expect(treeToText(result.root)).toContain('a.ts')
  })

  it('flattens back to sorted paths', () => {
    const result = buildTree(['b/a.ts', 'a.ts'])
    expect(treeToPaths(result.root)).toEqual(['a.ts', 'b/a.ts'])
  })
})

describe('duplicate detection', () => {
  it('groups identical names', () => {
    const report = findDuplicates(['a.txt', 'a.txt', 'b.txt'])
    expect(report.exact).toHaveLength(1)
    expect(report.exact[0].names).toEqual(['a.txt', 'a.txt'])
    expect(report.redundantCopies).toBe(1)
  })

  it('groups names that differ only in case', () => {
    const report = findDuplicates(['Report.pdf', 'report.pdf'])
    expect(report.exact).toHaveLength(0)
    expect(report.caseInsensitive).toHaveLength(1)
  })

  it('groups near-duplicates that only differ by noise', () => {
    const report = findDuplicates(['report.pdf', 'report (1).pdf'])
    expect(report.near).toHaveLength(1)
    expect(report.near[0].count).toBe(2)
  })

  it('strips extensions and normalises names', () => {
    expect(stripExtension('archive.tar.gz')).toBe('archive.tar')
    expect(stripExtension('.gitignore')).toBe('.gitignore')
    expect(fileExtension('Archive.TAR.GZ')).toBe('gz')
    expect(normaliseName('Report (1).PDF')).toBe('report')
  })
})

describe('file age', () => {
  it('counts whole days between two dates', () => {
    expect(differenceInDays(new Date(2024, 0, 1), new Date(2024, 0, 31))).toBe(30)
  })

  it('uses calendar months for the year/month/day breakdown', () => {
    // 15 December 2023 → 20 March 2024 is three months and five days.
    const age = calendarAge(new Date(2023, 11, 15), new Date(2024, 2, 20))
    expect(age.years).toBe(0)
    expect(age.months).toBe(3)
    expect(age.days).toBe(5)
    expect(age.totalDays).toBe(96)
  })

  it('labels an age in words', () => {
    expect(describeAge(calendarAge(new Date(2024, 0, 1), new Date(2024, 0, 1)))).toBe('today')
    expect(describeAge(calendarAge(new Date(2024, 0, 1), new Date(2024, 0, 2)))).toBe(
      'yesterday',
    )
  })

  it('reports the storage a file has been holding onto', () => {
    const report = fileAgeReport(new Date(2024, 0, 1), new Date(2024, 0, 11), 1024)
    expect(report.age.totalDays).toBe(10)
    expect(report.storageDayBytes).toBe(10240)
    expect(report.lastModified).toContain('Last modified')
  })
})

describe('storage planner', () => {
  it('places files on the first target with room', () => {
    const plan = planStorage(
      [
        { name: 'big.mp4', size: 800 },
        { name: 'small.txt', size: 100 },
      ],
      [
        { name: 'SSD', capacity: 1000 },
        { name: 'HDD', capacity: 2000 },
      ],
    )
    expect(plan.unplaced).toHaveLength(0)
    expect(plan.usage[0].used).toBe(900)
    expect(plan.usage[0].free).toBe(100)
    expect(plan.usage[1].used).toBe(0)
    expect(plan.complete).toBe(true)
  })

  it('reports files that fit nowhere', () => {
    const plan = planStorage([{ name: 'huge.iso', size: 5000 }], [
      { name: 'SSD', capacity: 1000 },
    ])
    expect(plan.unplaced).toHaveLength(1)
    expect(plan.complete).toBe(false)
  })

  it('parses human sizes and file lists', () => {
    expect(parseSize('1.5 GB')).toBe(1610612736)
    expect(parseSize('512')).toBe(512)
    expect(parseSize('nonsense')).toBeNull()
    expect(parseFileList('movie.mp4 1 GB\nnotes.txt 12 KB')).toEqual([
      { name: 'movie.mp4', size: 1073741824 },
      { name: 'notes.txt', size: 12288 },
    ])
    expect(parseTargetList('Disk 1 TB\nFloppy 1.4 MB')).toEqual([
      { name: 'Disk', capacity: 1099511627776 },
      { name: 'Floppy', capacity: 1468006 },
    ])
  })
})

describe('compression estimator', () => {
  it('uses the documented ratio for a format family', () => {
    const estimate = estimateCompression('notes.txt', 1000)
    expect(estimate.profile.id).toBe('text')
    expect(estimate.estimatedBytes).toBe(350)
    expect(estimate.savedBytes).toBe(650)
  })

  it('flags formats that will not compress', () => {
    const estimate = estimateCompression('song.mp3', 1000)
    expect(estimate.willNotCompress).toBe(true)
    expect(estimate.warning).not.toBeNull()
  })

  it('falls back to the unknown profile for an unusual extension', () => {
    expect(profileFor('thing.qzx').id).toBe('unknown')
    expect(profileFor('a.ts').id).toBe('source')
    expect(extensionOf('dir/file.TXT')).toBe('txt')
  })

  it('documents every profile with a ratio and a note', () => {
    expect(COMPRESSION_PROFILES.length).toBeGreaterThan(5)
    for (const profile of COMPRESSION_PROFILES) {
      expect(profile.ratio).toBeGreaterThan(0)
      expect(profile.ratio).toBeLessThanOrEqual(1)
      expect(profile.note.length).toBeGreaterThan(0)
    }
  })
})

describe('header inspection', () => {
  it('identifies a PNG from its magic number', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    expect(matchSignature(png)?.signature.id).toBe('png')
  })

  it('identifies a PDF and a ZIP', () => {
    expect(matchSignature(new TextEncoder().encode('%PDF-1.7'))?.signature.id).toBe('pdf')
    expect(matchSignature(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))?.signature.id).toBe('zip')
  })

  it('returns null when nothing is recognised', () => {
    expect(matchSignature(new Uint8Array([0x00, 0x01, 0x02, 0x03]))).toBeNull()
  })

  it('renders a hex dump with an ascii column', () => {
    const dump = hexDump(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))
    expect(dump).toContain('00000000')
    expect(dump).toContain('89 50 4e 47')
    expect(dump).toContain('|.PNG|')
  })

  it('detects plain text', () => {
    const summary = inspectHeader(new TextEncoder().encode('hello world\n'))
    expect(summary.text.isText).toBe(true)
    expect(summary.detection).toBeNull()
  })
})

describe('zip central directory', () => {
  it('returns null for data that is not a zip', () => {
    expect(readZipDirectory(new Uint8Array([1, 2, 3, 4, 5]))).toBeNull()
  })

  it('reads back the entries of a zip it just built', async () => {
    const bytes = await buildZipBytes([
      { path: 'notes.txt', data: new TextEncoder().encode('hello from the archive') },
      { path: 'nested/data.bin', data: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]) },
    ])
    const directory = readZipDirectory(bytes)

    expect(directory).not.toBeNull()
    expect(directory!.fileCount).toBe(2)
    expect(directory!.entries.map((entry) => entry.name).sort()).toEqual([
      'nested/',
      'nested/data.bin',
      'notes.txt',
    ])
    expect(directory!.directoryCount).toBe(1)
    expect(directory!.entries.find((entry) => entry.name === 'nested/')?.isDirectory).toBe(true)
    expect(directory!.totalUncompressed).toBe('hello from the archive'.length + 8)
    expect(directory!.totalCompressed).toBeGreaterThan(0)
  })
})

describe('tool metadata', () => {
  it('publishes exactly ten tools with unique files- slugs', () => {
    expect(w2FilesTools).toHaveLength(10)
    const slugs = w2FilesTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(10)
    for (const slug of slugs) expect(slug.startsWith('files-')).toBe(true)
  })

  it('gives every tool a description, keywords and aliases', () => {
    for (const tool of w2FilesTools) {
      expect(tool.categoryId).toBe('files')
      expect(tool.description.length).toBeGreaterThan(0)
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.featured).toBe(false)
    }
  })

  it('marks at most two tools as popular', () => {
    expect(w2FilesTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)
  })

  it('mounts every tool without throwing', async () => {
    for (const tool of w2FilesTools) {
      const { default: Component } = await tool.load()
      const { unmount } = render(<Component tool={tool} params={new URLSearchParams()} />)
      unmount()
    }
  })
})
