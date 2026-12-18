import { describe, expect, it } from 'vitest'
import { maskSecret, redactFindings, scanText } from './secret-scan'

describe('maskSecret', () => {
  it('keeps the first three and last two characters', () => {
    expect(maskSecret('AKIAIOSFODNN7EXAMPLE')).toBe('AKI…LE')
  })

  it('hides a short value completely', () => {
    expect(maskSecret('abc')).toBe('••••••')
    expect(maskSecret('abcdefg')).toBe('••••••')
    expect(maskSecret('abcdefghijk')).toBe('••••••')
  })
})

describe('scanText', () => {
  it('finds an AWS access key id', () => {
    const findings = scanText('AWS_KEY = AKIAIOSFODNN7EXAMPLE\n')

    expect(findings).toHaveLength(1)
    expect(findings[0].id).toBe('aws-access-key')
    expect(findings[0].line).toBe(1)
  })

  it('finds a GitHub token', () => {
    const token = `ghp_${'a'.repeat(36)}`
    const findings = scanText(`const token = "${token}"`)

    expect(findings.map((f) => f.id)).toContain('github-token')
  })

  it('finds a Slack token', () => {
    const findings = scanText('SLACK=xoxb-1234567890-abcdefghij')

    expect(findings.map((f) => f.id)).toContain('slack-token')
  })

  it('finds a Google API key', () => {
    const findings = scanText(`key: AIza${'b'.repeat(35)}`)

    expect(findings.map((f) => f.id)).toContain('google-api-key')
  })

  it('finds a private key header', () => {
    const findings = scanText('-----BEGIN RSA PRIVATE KEY-----\nabc\n')

    expect(findings.map((f) => f.id)).toContain('private-key')
  })

  it('finds a named secret assignment', () => {
    const findings = scanText('const apiKey = "s3cret-value-here"')

    expect(findings.map((f) => f.id)).toContain('generic-secret')
  })

  it('finds a connection string with a password', () => {
    const findings = scanText('postgres://admin:letmein@db.example.com:5432/app')

    expect(findings.map((f) => f.id)).toContain('connection-string')
  })

  it('reports the line the match is on', () => {
    const text = 'line one\nline two\nAKIAIOSFODNN7EXAMPLE\n'
    const findings = scanText(text)

    expect(findings[0].line).toBe(3)
  })

  it('never returns the whole secret in the preview', () => {
    const secret = 'AKIAIOSFODNN7EXAMPLE'
    const findings = scanText(secret)

    expect(findings[0].preview).not.toContain(secret)
    expect(findings[0].preview.length).toBeLessThan(secret.length)
  })

  it('finds nothing in ordinary text', () => {
    const text = 'const total = 42\nfunction greet(name) {\n  return `Hello ${name}`\n}\n'
    expect(scanText(text)).toHaveLength(0)
  })

  it('does not report the same secret twice', () => {
    const findings = scanText('AKIAIOSFODNN7EXAMPLE')
    const ids = findings.map((f) => f.id)

    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('redactFindings', () => {
  it('replaces the secret with a marker', () => {
    const text = 'AWS_KEY = AKIAIOSFODNN7EXAMPLE'
    const findings = scanText(text)
    const redacted = redactFindings(text, findings)

    expect(redacted).toContain('[REDACTED]')
    expect(redacted).not.toContain('AKIAIOSFODNN7EXAMPLE')
  })

  it('leaves text with no findings alone', () => {
    expect(redactFindings('nothing here', [])).toBe('nothing here')
  })
})
