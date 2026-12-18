import { describe, expect, it } from 'vitest'

import { GITIGNORE_TEMPLATES, buildGitignore, groupTemplates } from './gitignore'

describe('gitignore templates', () => {
  it('offers the stacks developers actually use', () => {
    const ids = GITIGNORE_TEMPLATES.map((template) => template.id)
    expect(ids).toContain('node')
    expect(ids).toContain('python')
    expect(ids).toContain('go')
    expect(ids).toContain('rust')
  })

  it('builds a file with a section per template', () => {
    const output = buildGitignore(['node', 'python'])
    expect(output).toContain('# Node.js')
    expect(output).toContain('# Python')
    expect(output).toContain('node_modules/')
    expect(output).toContain('__pycache__/')
  })

  it('removes a pattern that two templates share', () => {
    const output = buildGitignore(['node', 'logs'])
    const matches = output.split('\n').filter((line) => line === 'npm-debug.log*')
    expect(matches).toHaveLength(1)
  })

  it('appends custom patterns', () => {
    const output = buildGitignore(['node'], ['*.local', 'secrets/'])
    expect(output).toContain('# Custom')
    expect(output).toContain('*.local')
    expect(output).toContain('secrets/')
  })

  it('returns nothing when nothing is selected', () => {
    expect(buildGitignore([])).toBe('')
  })

  it('groups the templates', () => {
    const groups = groupTemplates()
    expect(groups.length).toBeGreaterThan(3)
    expect(groups.some((group) => group.group === 'JavaScript')).toBe(true)
  })
})
