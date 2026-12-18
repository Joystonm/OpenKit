import { describe, expect, it } from 'vitest'

import { WORKFLOW_PATH, buildWorkflow, workflowNotes } from './github-actions'
import type { WorkflowOptions } from './github-actions'

function workflow(overrides: Partial<WorkflowOptions> = {}): WorkflowOptions {
  return {
    name: 'CI',
    triggers: { push: true, pullRequest: true, workflowDispatch: false, schedule: false, cron: '', branches: 'main' },
    language: 'node',
    version: '22',
    matrix: false,
    packageManager: 'npm',
    installCommand: 'npm ci',
    lintCommand: 'npm run lint',
    testCommand: 'npm test',
    buildCommand: 'npm run build',
    cache: false,
    ...overrides,
  }
}

describe('GitHub Actions workflow generation', () => {
  it('writes the triggers', () => {
    const yaml = buildWorkflow(workflow())
    expect(yaml).toContain('name: CI')
    expect(yaml).toContain('on:')
    expect(yaml).toContain('push:')
    expect(yaml).toContain('pull_request:')
    expect(yaml).toContain("- 'main'")
  })

  it('writes a schedule trigger with the cron expression', () => {
    const yaml = buildWorkflow(
      workflow({
        triggers: {
          push: false,
          pullRequest: false,
          workflowDispatch: false,
          schedule: true,
          cron: '0 3 * * *',
          branches: '',
        },
      }),
    )
    expect(yaml).toContain("cron: '0 3 * * *'")
  })

  it('sets up the runtime for the language', () => {
    const yaml = buildWorkflow(workflow())
    expect(yaml).toContain('actions/setup-node@v4')
    expect(yaml).toContain("node-version: '22'")
  })

  it('sets up Python', () => {
    const yaml = buildWorkflow(workflow({ language: 'python', version: '3.12' }))
    expect(yaml).toContain('actions/setup-python@v5')
    expect(yaml).toContain("python-version: '3.12'")
  })

  it('writes the steps', () => {
    const yaml = buildWorkflow(workflow())
    expect(yaml).toContain('run: npm ci')
    expect(yaml).toContain('run: npm test')
    expect(yaml).toContain('run: npm run build')
  })

  it('adds caching when it is asked for', () => {
    const yaml = buildWorkflow(workflow({ cache: true }))
    expect(yaml).toContain('actions/cache@v4')
    expect(yaml).toContain('path: ~/.npm')
  })

  it('adds a matrix when it is asked for', () => {
    const yaml = buildWorkflow(workflow({ matrix: true }))
    expect(yaml).toContain('strategy:')
    expect(yaml).toContain('matrix:')
  })

  it('always leaves a manual trigger behind', () => {
    const yaml = buildWorkflow(
      workflow({
        triggers: { push: false, pullRequest: false, workflowDispatch: false, schedule: false, cron: '', branches: '' },
      }),
    )
    expect(yaml).toContain('workflow_dispatch:')
  })

  it('points at the usual file path', () => {
    expect(WORKFLOW_PATH).toBe('.github/workflows/ci.yml')
  })

  it('notes that pull requests are not covered', () => {
    const options = workflow({
      triggers: { push: true, pullRequest: false, workflowDispatch: false, schedule: false, cron: '', branches: '' },
    })
    const yaml = buildWorkflow(options)
    expect(workflowNotes(options).join(' ')).toContain('Pull requests')
    expect(yaml).toContain('push:')
  })
})
