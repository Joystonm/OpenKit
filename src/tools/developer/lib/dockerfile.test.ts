import { describe, expect, it } from 'vitest'

import { DOCKERFILE_PRESETS, buildDockerfile, buildDockerignore, dockerfileNotes, parseEnvLines } from './dockerfile'
import type { DockerfileOptions } from './dockerfile'

function nodeOptions(overrides: Partial<DockerfileOptions> = {}): DockerfileOptions {
  return {
    language: 'node',
    baseImage: 'node:22-alpine',
    packageManager: 'npm',
    installCommand: 'npm ci',
    buildCommand: 'npm run build',
    startCommand: 'npm start',
    port: '3000',
    envVars: [],
    workDir: '/app',
    user: '',
    multiStage: false,
    ...overrides,
  }
}

describe('Dockerfile generation', () => {
  it('writes a single-stage file', () => {
    const dockerfile = buildDockerfile(nodeOptions())
    expect(dockerfile).toContain('FROM node:22-alpine')
    expect(dockerfile).toContain('WORKDIR /app')
    expect(dockerfile).toContain('RUN npm ci')
    expect(dockerfile).toContain('RUN npm run build')
    expect(dockerfile).toContain('EXPOSE 3000')
    expect(dockerfile).toContain('CMD npm start')
    expect(dockerfile).not.toContain('AS builder')
  })

  it('writes a multi-stage file for Node', () => {
    const dockerfile = buildDockerfile(nodeOptions({ multiStage: true }))
    expect(dockerfile).toContain('FROM node:22-alpine AS builder')
    expect(dockerfile).toContain('COPY --from=builder /app/ .')
  })

  it('copies the built binary for Go', () => {
    const dockerfile = buildDockerfile(
      nodeOptions({
        language: 'go',
        baseImage: 'golang:1.23-alpine',
        installCommand: 'go mod download',
        buildCommand: 'go build -o /out/app .',
        startCommand: '/app',
        multiStage: true,
      }),
    )
    expect(dockerfile).toContain('COPY --from=builder /out/ .')
    expect(dockerfile).toContain('FROM alpine:3.20')
  })

  it('writes environment variables', () => {
    const dockerfile = buildDockerfile(nodeOptions({ envVars: ['NODE_ENV=production', 'DEBUG'] }))
    expect(dockerfile).toContain('ENV NODE_ENV=production')
    expect(dockerfile).toContain('ENV DEBUG')
  })

  it('writes a non-root user', () => {
    const dockerfile = buildDockerfile(nodeOptions({ user: 'app' }))
    expect(dockerfile).toContain('USER app')
  })

  it('has a preset for every language', () => {
    expect(DOCKERFILE_PRESETS.node.baseImage).toContain('node')
    expect(DOCKERFILE_PRESETS.go.baseImage).toContain('golang')
    expect(DOCKERFILE_PRESETS.python.baseImage).toContain('python')
  })

  it('ignores a blank install or build command', () => {
    const dockerfile = buildDockerfile(
      nodeOptions({ installCommand: '', buildCommand: '', startCommand: '' }),
    )
    expect(dockerfile).not.toContain('RUN')
    expect(dockerfile).not.toContain('CMD')
  })

  it('writes a .dockerignore', () => {
    expect(buildDockerignore()).toContain('node_modules')
    expect(buildDockerignore()).toContain('.env')
  })

  it('reads environment lines', () => {
    expect(parseEnvLines('A=1\n\n# comment\nB=2')).toEqual(['A=1', 'B=2'])
  })

  it('notes when the container still runs as root', () => {
    expect(dockerfileNotes(nodeOptions()).join(' ')).toContain('non-root')
  })
})
