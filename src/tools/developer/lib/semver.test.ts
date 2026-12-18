import { describe, expect, it } from 'vitest'

import {
  bumpVersion,
  compareVersions,
  formatVersion,
  isValidRange,
  parseVersion,
  satisfies,
} from './semver'

describe('semantic versions', () => {
  it('parses a full version', () => {
    const version = parseVersion('1.2.3')
    expect(version).not.toBeNull()
    expect(version?.major).toBe(1)
    expect(version?.minor).toBe(2)
    expect(version?.patch).toBe(3)
    expect(version?.prerelease).toEqual([])
  })

  it('parses a pre-release and build metadata', () => {
    const version = parseVersion('2.0.0-beta.1+build.5')
    expect(version?.prerelease).toEqual(['beta', 1])
    expect(version?.build).toEqual(['build', '5'])
    expect(formatVersion(version!)).toBe('2.0.0-beta.1+build.5')
  })

  it('rejects a version that is not complete', () => {
    expect(parseVersion('1.2')).toBeNull()
    expect(parseVersion('not-a-version')).toBeNull()
  })

  it('orders versions by major, minor and patch', () => {
    expect(compareVersions('1.0.0', '1.0.1')).toBe(-1)
    expect(compareVersions('1.1.0', '1.0.9')).toBe(1)
    expect(compareVersions('2.0.0', '2.0.0')).toBe(0)
  })

  it('ranks a pre-release below its release', () => {
    expect(compareVersions('1.0.0-alpha', '1.0.0')).toBe(-1)
    expect(compareVersions('1.0.0-alpha', '1.0.0-beta')).toBe(-1)
    expect(compareVersions('1.0.0-alpha.1', '1.0.0-alpha.2')).toBe(-1)
    expect(compareVersions('1.0.0-alpha', '1.0.0-alpha.1')).toBe(-1)
  })

  it('bumps each release kind', () => {
    expect(bumpVersion('1.2.3', 'major')).toBe('2.0.0')
    expect(bumpVersion('1.2.3', 'minor')).toBe('1.3.0')
    expect(bumpVersion('1.2.3', 'patch')).toBe('1.2.4')
    expect(bumpVersion('1.2.3', 'premajor')).toBe('2.0.0-0')
    expect(bumpVersion('1.2.3', 'prerelease')).toBe('1.2.4-0')
    expect(bumpVersion('1.2.3-beta.1', 'prerelease')).toBe('1.2.3-beta.2')
  })

  it('matches an exact version', () => {
    expect(satisfies('1.2.3', '1.2.3')).toBe(true)
    expect(satisfies('1.2.3', '1.2.4')).toBe(false)
  })

  it('matches caret ranges', () => {
    expect(satisfies('1.2.3', '^1.2.3')).toBe(true)
    expect(satisfies('1.9.9', '^1.2.3')).toBe(true)
    expect(satisfies('2.0.0', '^1.2.3')).toBe(false)
    expect(satisfies('0.2.9', '^0.2.3')).toBe(true)
    expect(satisfies('0.3.0', '^0.2.3')).toBe(false)
    expect(satisfies('0.0.3', '^0.0.3')).toBe(true)
    expect(satisfies('0.0.4', '^0.0.3')).toBe(false)
  })

  it('matches tilde ranges', () => {
    expect(satisfies('1.2.9', '~1.2.3')).toBe(true)
    expect(satisfies('1.3.0', '~1.2.3')).toBe(false)
    expect(satisfies('1.2.9', '~1.2')).toBe(true)
    expect(satisfies('1.9.0', '~1.2')).toBe(false)
    expect(satisfies('1.9.0', '~1')).toBe(true)
    expect(satisfies('2.0.0', '~1')).toBe(false)
  })

  it('matches wildcard ranges', () => {
    expect(satisfies('1.4.0', '1.x')).toBe(true)
    expect(satisfies('2.0.0', '1.x')).toBe(false)
    expect(satisfies('1.2.7', '1.2.x')).toBe(true)
    expect(satisfies('1.3.0', '1.2.x')).toBe(false)
    expect(satisfies('9.9.9', '*')).toBe(true)
  })

  it('matches comparison operators', () => {
    expect(satisfies('1.2.3', '>=1.2.3')).toBe(true)
    expect(satisfies('1.2.3', '>1.2.3')).toBe(false)
    expect(satisfies('1.2.3', '<=1.2.3')).toBe(true)
    expect(satisfies('1.2.2', '<1.2.3')).toBe(true)
  })

  it('matches hyphen ranges', () => {
    expect(satisfies('1.5.0', '1.0.0 - 2.0.0')).toBe(true)
    expect(satisfies('2.0.1', '1.0.0 - 2.0.0')).toBe(false)
  })

  it('matches unions of ranges', () => {
    expect(satisfies('1.5.0', '^1.0.0 || ^2.0.0')).toBe(true)
    expect(satisfies('3.0.0', '^1.0.0 || ^2.0.0')).toBe(false)
    expect(satisfies('2.5.0', '^1.0.0 || ^2.0.0')).toBe(true)
  })

  it('keeps a pre-release out of a range that does not mention one', () => {
    expect(satisfies('1.0.0-beta.1', '>=1.0.0')).toBe(false)
    expect(satisfies('1.0.0-beta.1', '>=1.0.0-alpha')).toBe(true)
  })

  it('reports an unusable range', () => {
    expect(isValidRange('^1.0.0')).toBe(true)
    expect(isValidRange('not a range')).toBe(false)
    expect(satisfies('1.0.0', 'not a range')).toBeNull()
    expect(satisfies('nope', '^1.0.0')).toBeNull()
  })
})
