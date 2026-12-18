import { describe, expect, it } from 'vitest'

import { analyseHeaders, countHeaders, describeHeader, parseHttpMessage, toCurl } from './http-headers'

describe('HTTP headers', () => {
  it('reads a request', () => {
    const parsed = parseHttpMessage(
      'GET /users?page=2 HTTP/1.1\nHost: api.example.com\nAccept: application/json\n',
    )
    expect(parsed.method).toBe('GET')
    expect(parsed.url).toBe('/users?page=2')
    expect(parsed.httpVersion).toBe('1.1')
    expect(parsed.headers).toHaveLength(2)
  })

  it('reads a response and its status text', () => {
    const parsed = parseHttpMessage(
      'HTTP/1.1 404 Not Found\nContent-Type: text/html\nContent-Length: 0\n',
    )
    expect(parsed.status).toBe(404)
    expect(parsed.statusText).toBe('Not Found')
  })

  it('reads a status without a reason phrase', () => {
    const parsed = parseHttpMessage('HTTP/2 200\nServer: nginx\n')
    expect(parsed.status).toBe(200)
    expect(parsed.statusText).toBe('OK')
  })

  it('ignores the body after the blank line', () => {
    const parsed = parseHttpMessage('HTTP/1.1 200 OK\nX-A: 1\n\n{"body":true}')
    expect(parsed.headers).toHaveLength(1)
  })

  it('joins a folded header value', () => {
    const parsed = parseHttpMessage('HTTP/1.1 200 OK\nX-Long: first\n  second\n')
    expect(parsed.headers[0].value).toBe('first second')
  })

  it('collects lines that are not headers', () => {
    const parsed = parseHttpMessage('HTTP/1.1 200 OK\nbroken line\nX-A: 1\n')
    expect(parsed.malformed).toEqual(['broken line'])
  })

  it('counts repeated headers', () => {
    const parsed = parseHttpMessage('HTTP/1.1 200 OK\nSet-Cookie: a\nSet-Cookie: b\nX-A: 1\n')
    const counts = countHeaders(parsed.headers)
    expect(counts[0]).toEqual({ name: 'Set-Cookie', count: 2 })
  })

  it('flags a body length described twice', () => {
    const parsed = parseHttpMessage(
      'HTTP/1.1 200 OK\nContent-Length: 10\nTransfer-Encoding: chunked\n',
    )
    const findings = analyseHeaders(parsed)
    expect(findings.some((finding) => finding.severity === 'error')).toBe(true)
  })

  it('flags a cookie that can be read by scripts', () => {
    const parsed = parseHttpMessage('HTTP/1.1 200 OK\nSet-Cookie: session=abc\n')
    const findings = analyseHeaders(parsed)
    expect(findings.some((finding) => finding.title === 'Cookie without Secure')).toBe(true)
    expect(findings.some((finding) => finding.title === 'Cookie without HttpOnly')).toBe(true)
  })

  it('accepts a fully hardened cookie', () => {
    const parsed = parseHttpMessage(
      'HTTP/1.1 200 OK\nSet-Cookie: session=abc; Secure; HttpOnly; SameSite=Strict\n',
    )
    const findings = analyseHeaders(parsed)
    expect(findings.some((finding) => finding.title.startsWith('Cookie without'))).toBe(false)
  })

  it('flags a body length on a 204', () => {
    const parsed = parseHttpMessage('HTTP/1.1 204 No Content\nContent-Length: 12\n')
    const findings = analyseHeaders(parsed)
    expect(findings.some((finding) => finding.title === 'Content-Length on a 204')).toBe(true)
  })

  it('describes the standard headers', () => {
    expect(describeHeader('content-type')).toContain('media type')
    expect(describeHeader('x-anything')).toContain('custom header')
  })

  it('builds a cURL command from a request', () => {
    const parsed = parseHttpMessage('GET /a HTTP/1.1\nAccept: application/json\n')
    const curl = toCurl(parsed)
    expect(curl).toContain("curl -X GET '/a'")
    expect(curl).toContain("-H 'Accept: application/json'")
  })
})
