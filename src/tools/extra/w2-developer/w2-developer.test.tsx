import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { w2DeveloperTools } from './index'
import { buildCronExpression, explainCron, nextRunTimes, parseCronField } from './cron'
import { compareSemver, parseSemver, satisfiesRange } from './semver'
import { findHttpStatus, searchHttpStatuses } from './http-status'
import { buildGitignore } from './gitignore'
import { buildDockerfile } from './dockerfile'

describe('w2-developer registry', () => {
  it('publishes exactly 5 tools with unique dev- slugs', () => {
    expect(w2DeveloperTools).toHaveLength(5)
    const slugs = w2DeveloperTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(5)
    for (const tool of w2DeveloperTools) {
      expect(tool.slug.startsWith('dev-')).toBe(true)
      expect(tool.categoryId).toBe('developer')
      expect(tool.featured).toBe(false)
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
    }
    expect(w2DeveloperTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)
  })

  it('loads every implementation as a component', async () => {
    for (const tool of w2DeveloperTools) {
      const module = await tool.load()
      expect(typeof module.default).toBe('function')
      const view = render(<module.default tool={tool} params={new URLSearchParams()} />)
      expect(view.container.textContent?.length).toBeGreaterThan(0)
      view.unmount()
    }
  })
})

describe('cron', () => {
  it('parses a field into the values it matches', () => {
    expect([...parseCronField('*/15', 0, 59).values].sort((a, b) => a - b)).toEqual([
      0, 15, 30, 45,
    ])
    expect(parseCronField('*', 0, 59).restricted).toBe(false)
    expect([...parseCronField('1,2', 0, 59).values].sort((a, b) => a - b)).toEqual([1, 2])
  })

  it('builds a five-field expression', () => {
    expect(
      buildCronExpression({
        minute: '*/5',
        hour: '9-17',
        dayOfMonth: '*',
        month: '*',
        dayOfWeek: '1-5',
      }),
    ).toBe('*/5 9-17 * * 1-5')
  })

  it('explains each field in plain English', () => {
    const explanation = explainCron('*/15 9 * * 1-5')
    expect(explanation).toHaveLength(5)
    expect(explanation[0].meaning).toContain('Every 15 minutes')
    expect(explanation[1].meaning).toContain('9')
    expect(explanation[4].meaning).toContain('Monday')
  })

  it('computes the next run times', () => {
    const from = new Date(2026, 0, 5, 8, 30, 0)
    const runs = nextRunTimes('0 9 * * *', from, 3)
    expect(runs).toHaveLength(3)
    expect(runs[0].getHours()).toBe(9)
    expect(runs[0].getMinutes()).toBe(0)
    expect(runs[1].getDate()).toBe(6)
  })
})

describe('semver', () => {
  it('parses and compares versions', () => {
    expect(parseSemver('1.4.2')?.minor).toBe(4)
    expect(parseSemver('nope')).toBeNull()
    expect(compareSemver(parseSemver('1.4.2')!, parseSemver('1.4.10')!)).toBe(-1)
    expect(compareSemver(parseSemver('2.0.0')!, parseSemver('2.0.0')!)).toBe(0)
    expect(compareSemver(parseSemver('1.0.0-alpha')!, parseSemver('1.0.0')!)).toBe(-1)
  })

  it('checks versions against ranges', () => {
    expect(satisfiesRange('1.5.0', '^1.2.0').satisfied).toBe(true)
    expect(satisfiesRange('2.0.0', '^1.2.0').satisfied).toBe(false)
    expect(satisfiesRange('1.2.9', '~1.2.0').satisfied).toBe(true)
    expect(satisfiesRange('1.3.0', '~1.2.0').satisfied).toBe(false)
    expect(satisfiesRange('1.9.9', '1.x').satisfied).toBe(true)
    expect(satisfiesRange('2.0.0', '^1.0.0 || ^2.0.0').satisfied).toBe(true)
    expect(satisfiesRange('3.0.0', '^1.0.0 || ^2.0.0').satisfied).toBe(false)
  })
})

describe('http status table', () => {
  it('finds a code and searches the table', () => {
    expect(findHttpStatus(404)?.name).toBe('Not Found')
    expect(findHttpStatus(999)).toBeNull()
    expect(searchHttpStatuses('not modified')[0]?.code).toBe(304)
    expect(searchHttpStatuses('404').length).toBeGreaterThan(0)
  })
})

describe('gitignore generation', () => {
  it('writes the selected sections with their notes', () => {
    const result = buildGitignore(['node', 'env'])
    expect(result.included).toHaveLength(2)
    expect(result.content).toContain('# Node.js')
    expect(result.content).toContain('node_modules/')
    expect(result.content).toContain('.env')
    expect(result.content).not.toContain('__pycache__')
  })

  it('ignores unknown sections', () => {
    expect(buildGitignore(['nope']).included).toHaveLength(0)
  })
})

describe('dockerfile generation', () => {
  it('writes a multi-stage Node build with a dockerignore', () => {
    const result = buildDockerfile({
      runtime: 'node',
      version: '22-alpine',
      port: 3000,
      startCommand: 'node dist/server.js',
      buildCommand: 'npm run build',
      packageManager: 'npm',
      outputDir: 'dist',
    })
    expect(result.dockerfile).toContain('FROM node:22-alpine AS deps')
    expect(result.dockerfile).toContain('FROM node:22-alpine AS runtime')
    expect(result.dockerfile).toContain('EXPOSE 3000')
    expect(result.dockerignore).toContain('node_modules/')
    expect(result.stages).toHaveLength(3)
  })

  it('writes a Go build that ships a static binary', () => {
    const result = buildDockerfile({
      runtime: 'go',
      version: '1.23-alpine',
      port: 8080,
      startCommand: '/app/app',
      buildCommand: 'go build -o /out/app ./cmd/...',
      packageManager: 'npm',
      outputDir: 'dist',
    })
    expect(result.dockerfile).toContain('FROM golang:1.23-alpine AS builder')
    expect(result.dockerfile).toContain('CGO_ENABLED=0')
    expect(result.dockerfile).toContain('EXPOSE 8080')
  })
})
