import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fileTools } from './index'
import {
  addDuplicateSuffix,
  applyCaseStyle,
  cleanFilenameDetailed,
  detectFromBytes,
  hashBuffer,
  md5,
  splitName,
  toHex,
} from './lib'
import { base64ToBytes, bytesToBase64, extractStrings, toUrlSafe } from './bytes'
import { expandPattern } from './names'

describe('filename cleaning', () => {
  it('strips illegal characters and keeps the extension', () => {
    const result = cleanFilenameDetailed('Q1 report (final): v2?.pdf')
    expect(result.name).toBe('Q1 report (final)- v2-.pdf')
    expect(result.ext).toBe('pdf')
  })

  it('converts to kebab-case', () => {
    const result = cleanFilenameDetailed('Holiday Photos 2024', { caseStyle: 'kebab' })
    expect(result.name).toBe('holiday-photos-2024')
  })

  it('splits camelCase into words', () => {
    expect(applyCaseStyle('myFileName', 'kebab', 'hyphen')).toBe('my-file-name')
    expect(applyCaseStyle('myFileName', 'snake', 'underscore')).toBe('my_file_name')
    expect(applyCaseStyle('my file name', 'camel', 'space')).toBe('myFileName')
  })

  it('caps the length but keeps the extension', () => {
    const result = cleanFilenameDetailed('a-very-long-file-name-that-keeps-going.txt', { maxLength: 10 })
    expect(result.truncated).toBe(true)
    expect(result.base.length).toBeLessThanOrEqual(10)
    expect(result.name.endsWith('.txt')).toBe(true)
  })

  it('escapes reserved Windows device names', () => {
    expect(cleanFilenameDetailed('CON.txt').name).toBe('_CON.txt')
    expect(cleanFilenameDetailed('nul').name).toBe('_nul')
  })

  it('drops the extension on request', () => {
    const result = cleanFilenameDetailed('notes.md', { extension: 'drop' })
    expect(result.extensionDropped).toBe(true)
    expect(result.name).toBe('notes')
  })

  it('numbers duplicates', () => {
    expect(addDuplicateSuffix('report.txt', 2, 'paren')).toBe('report (2).txt')
    expect(addDuplicateSuffix('report.txt', 3, 'hyphen')).toBe('report-3.txt')
    expect(addDuplicateSuffix('report.txt', 2, 'underscore')).toBe('report_2.txt')
  })

  it('splits names into base and extension', () => {
    expect(splitName('archive.tar.gz')).toEqual({ base: 'archive.tar', ext: 'gz' })
    expect(splitName('.gitignore')).toEqual({ base: '.gitignore', ext: '' })
    expect(splitName('noext')).toEqual({ base: 'noext', ext: '' })
  })
})

describe('rename patterns', () => {
  const context = {
    name: 'report',
    ext: 'pdf',
    original: 'report.pdf',
    index: 3,
    counter: 1,
    size: 2048,
    date: new Date(Date.UTC(2024, 4, 17, 9, 30, 15)),
  }

  it('expands the standard tokens', () => {
    expect(expandPattern('{name}-{index}.{ext}', context)).toBe('report-3.pdf')
    expect(expandPattern('{index:3}-{name}', context)).toBe('003-report')
    expect(expandPattern('{counter}-{name}', context)).toBe('1-report')
    expect(expandPattern('{size_kb}-{name}', context)).toBe('2-report')
    expect(expandPattern('{date}_{name}', context)).toBe('2024-05-17_report')
    expect(expandPattern('{original}', context)).toBe('report.pdf')
  })

  it('produces a random token of the requested length', () => {
    const result = expandPattern('{rand:6}', context)
    expect(result).toHaveLength(6)
    expect(result).toMatch(/^[0-9a-f]{6}$/)
  })
})

describe('hashing', () => {
  it('computes a correct MD5', () => {
    expect(toHex(md5(new TextEncoder().encode('hello')))).toBe('5d41402abc4b2a76b9719d911017c592')
    expect(toHex(md5(new TextEncoder().encode('')))).toBe('d41d8cd98f00b204e9800998ecf8427e')
  })

  it('computes a correct SHA-256', async () => {
    const digest = await hashBuffer('SHA-256', new TextEncoder().encode('hello').buffer as ArrayBuffer)
    expect(digest).toBe('2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824')
  })

  it('computes a correct SHA-512', async () => {
    const digest = await hashBuffer('SHA-512', new TextEncoder().encode('hello').buffer as ArrayBuffer)
    expect(digest).toBe(
      '9b71d224bd62f3785d96d46ad3ea3d73319bfbc2890caadae2dff72519673ca72323c3d99ba5c11d7c7acc6e14b8c5da0c4663475c2e5c3adef46f73bcdec043',
    )
  })
})

describe('base64', () => {
  it('round-trips bytes', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255])
    const encoded = bytesToBase64(bytes)
    expect(encoded).toBe('AAEC+vv8/f7/')
    expect(toHex(base64ToBytes(encoded))).toBe(toHex(bytes))
  })

  it('encodes text correctly', () => {
    expect(bytesToBase64(new TextEncoder().encode('Hello, world!'))).toBe('SGVsbG8sIHdvcmxkIQ==')
    expect(new TextDecoder().decode(base64ToBytes('SGVsbG8sIHdvcmxkIQ=='))).toBe('Hello, world!')
  })

  it('produces a URL-safe variant', () => {
    const urlSafe = toUrlSafe(bytesToBase64(new Uint8Array([251, 255, 190])))
    expect(urlSafe).not.toContain('+')
    expect(urlSafe).not.toContain('/')
    expect(urlSafe).not.toContain('=')
  })

  it('rejects invalid Base64', () => {
    expect(() => base64ToBytes('not base64!!')).toThrow()
  })
})

describe('string extraction', () => {
  it('finds printable runs inside binary noise', () => {
    const bytes = new Uint8Array([
      0x00, 0xff, 0x00, ...new TextEncoder().encode('HelloWorld'), 0x00, 0xfe, ...new TextEncoder().encode('SecondString'), 0x00,
    ])
    const found = extractStrings(bytes, 4, true)
    expect(found.map((entry) => entry.text)).toEqual(['HelloWorld', 'SecondString'])
    expect(found[0].offset).toBe(3)
  })

  it('honours the minimum length filter', () => {
    const bytes = new Uint8Array([...new TextEncoder().encode('ab'), 0x00, ...new TextEncoder().encode('abcdef')])
    const found = extractStrings(bytes, 4, true)
    expect(found.map((entry) => entry.text)).toEqual(['abcdef'])
  })

  it('decodes UTF-8 sequences', () => {
    const bytes = new TextEncoder().encode('héllo wörld')
    const found = extractStrings(bytes, 4, true)
    expect(found[0].text).toBe('héllo wörld')
  })
})

describe('format detection', () => {
  it('detects PNG from its magic bytes', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])
    expect(detectFromBytes(png)?.mime).toBe('image/png')
  })

  it('detects PDF from its magic bytes', () => {
    const pdf = new TextEncoder().encode('%PDF-1.7\n')
    expect(detectFromBytes(pdf)?.mime).toBe('application/pdf')
  })

  it('detects a ZIP archive', () => {
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0, 0, 0])
    expect(detectFromBytes(zip)?.mime).toBe('application/zip')
  })

  it('detects plain text', () => {
    const text = new TextEncoder().encode('hello world, this is just text\n')
    expect(detectFromBytes(text)?.mime).toBe('text/plain')
  })

  it('detects GIF and WebP', () => {
    expect(detectFromBytes(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))?.mime).toBe('image/gif')
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ])
    expect(detectFromBytes(webp)?.mime).toBe('image/webp')
  })
})

describe('every tool renders', () => {
  it('mounts all 15 file tools without throwing', async () => {
    expect(fileTools).toHaveLength(15)
    for (const tool of fileTools) {
      const { default: Component } = await tool.load()
      const { unmount } = render(<Component tool={tool} params={new URLSearchParams()} />)
      unmount()
    }
  })
})
