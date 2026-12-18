import { describe, expect, it } from 'vitest'

import { formatBytes, formatDuration, parseHar } from './har'

const HAR = {
  log: {
    version: '1.2',
    creator: { name: 'test', version: '1' },
    pages: [{ id: 'page_1', title: 'Home', pageTimings: { onContentLoad: 1200 } }],
    entries: [
      {
        startedDateTime: '2024-01-01T00:00:00.000Z',
        time: 250,
        pageref: 'page_1',
        request: {
          method: 'GET',
          url: 'https://api.example.com/users?page=1',
          httpVersion: 'HTTP/2',
          headers: [{ name: 'Accept', value: 'application/json' }],
        },
        response: {
          status: 200,
          statusText: 'OK',
          httpVersion: 'HTTP/2',
          headers: [{ name: 'Content-Type', value: 'application/json' }],
          content: { size: 1200, mimeType: 'application/json' },
          bodySize: 1200,
        },
        timings: { wait: 120 },
      },
      {
        startedDateTime: '2024-01-01T00:00:01.000Z',
        time: 900,
        request: {
          method: 'POST',
          url: 'https://api.example.com/users',
          headers: [],
        },
        response: {
          status: 500,
          statusText: 'Internal Server Error',
          headers: [],
          content: { size: 40, mimeType: 'text/plain' },
        },
        timings: { wait: 800 },
      },
    ],
  },
}

describe('HAR files', () => {
  it('reads the entries', () => {
    const result = parseHar(JSON.stringify(HAR))
    expect(result.error).toBeNull()
    expect(result.entries).toHaveLength(2)
    expect(result.entries[0].method).toBe('GET')
    expect(result.entries[0].status).toBe(200)
    expect(result.entries[0].host).toBe('api.example.com')
    expect(result.entries[0].path).toBe('/users')
    expect(result.entries[0].query).toBe('page=1')
  })

  it('counts the requests by method and status class', () => {
    const result = parseHar(JSON.stringify(HAR))
    expect(result.summary.entries).toBe(2)
    expect(result.summary.byMethod).toHaveLength(2)
    expect(result.summary.byStatus.find((row) => row.name === '2xx')?.count).toBe(1)
    expect(result.summary.byStatus.find((row) => row.name === '5xx')?.count).toBe(1)
  })

  it('sums the timings and sizes', () => {
    const result = parseHar(JSON.stringify(HAR))
    expect(result.summary.totalTime).toBe(1150)
    expect(result.summary.totalContentSize).toBe(1240)
  })

  it('lists the slowest entries', () => {
    const result = parseHar(JSON.stringify(HAR))
    expect(result.summary.slowest[0].method).toBe('POST')
  })

  it('groups by host', () => {
    const result = parseHar(JSON.stringify(HAR))
    expect(result.summary.hosts[0].name).toBe('api.example.com')
    expect(result.summary.hosts[0].count).toBe(2)
  })

  it('keeps the headers of the request and the response', () => {
    const result = parseHar(JSON.stringify(HAR))
    expect(result.entries[0].requestHeaders[0]).toEqual({ name: 'Accept', value: 'application/json' })
    expect(result.entries[0].responseHeaders[0].name).toBe('Content-Type')
  })

  it('reports a file that is not JSON', () => {
    expect(parseHar('not json').error).toBeTruthy()
  })

  it('reports a document with no log object', () => {
    expect(parseHar('{"entries":[]}').error).toContain('not a HAR file')
  })

  it('formats sizes and durations', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2 kB')
    expect(formatDuration(250)).toBe('250 ms')
    expect(formatDuration(1500)).toBe('1.50 s')
  })
})
