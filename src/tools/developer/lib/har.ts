/**
 * HAR — the HTTP Archive format that browsers record network traffic in.
 *
 * A HAR file is JSON, so it can be read here without any tooling. This module
 * extracts the request list, the timings and the transfer sizes, and points
 * out the slowest and heaviest exchanges.
 */

export interface HarHeader {
  name: string
  value: string
}

export interface HarEntry {
  index: number
  startedDateTime: string
  method: string
  url: string
  host: string
  path: string
  status: number
  statusText: string
  mimeType: string
  /** Total time in milliseconds, as recorded by the browser. */
  time: number
  /** Milliseconds spent waiting for the server. */
  wait: number
  /** Bytes received. */
  transferSize: number
  /** Bytes of the decoded body. */
  contentSize: number
  requestHeaders: HarHeader[]
  responseHeaders: HarHeader[]
  query: string
  page: string | null
}

export interface HarSummary {
  entries: number
  totalTime: number
  totalTransferSize: number
  totalContentSize: number
  byMethod: { name: string; count: number }[]
  byStatus: { name: string; count: number }[]
  hosts: { name: string; count: number; time: number; size: number }[]
  slowest: HarEntry[]
  heaviest: HarEntry[]
  pages: { name: string; time: number }[]
}

export interface HarResult {
  entries: HarEntry[]
  summary: HarSummary
  error: string | null
}

function headerList(value: unknown): HarHeader[] {
  if (!Array.isArray(value)) return []
  const headers: HarHeader[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue
    const record = entry as Record<string, unknown>
    if (typeof record.name === 'string') {
      headers.push({
        name: record.name,
        value: typeof record.value === 'string' ? record.value : String(record.value ?? ''),
      })
    }
  }
  return headers
}

function number(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** Read a HAR document, accepting the wrapper object or a bare entry array. */
export function parseHar(source: string): HarResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch (error) {
    return {
      entries: [],
      summary: emptySummary(),
      error: error instanceof Error ? error.message : 'The file is not valid JSON.',
    }
  }

  let log: Record<string, unknown>
  let rawEntries: unknown[]

  if (Array.isArray(parsed)) {
    rawEntries = parsed
    log = {}
  } else if (parsed && typeof parsed === 'object') {
    const record = parsed as Record<string, unknown>
    const inner = record.log
    if (!inner || typeof inner !== 'object') {
      return {
        entries: [],
        summary: emptySummary(),
        error: 'The file has no "log" object, so it is not a HAR file.',
      }
    }
    log = inner as Record<string, unknown>
    rawEntries = Array.isArray(log.entries) ? log.entries : []
  } else {
    return {
      entries: [],
      summary: emptySummary(),
      error: 'The file is not a HAR document.',
    }
  }

  const pageById = new Map<string, string>()
  if (Array.isArray(log.pages)) {
    for (const page of log.pages) {
      if (!page || typeof page !== 'object') continue
      const record = page as Record<string, unknown>
      if (typeof record.id === 'string' && typeof record.title === 'string') {
        pageById.set(record.id, record.title)
      }
    }
  }

  const entries: HarEntry[] = []
  rawEntries.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') return
    const record = raw as Record<string, unknown>
    const request = (record.request ?? {}) as Record<string, unknown>
    const response = (record.response ?? {}) as Record<string, unknown>
    const content = (response.content ?? {}) as Record<string, unknown>
    const timings = (record.timings ?? {}) as Record<string, unknown>

    const url = readString(request.url)
    let host = ''
    let path = url
    let query = ''
    try {
      const parsedUrl = new URL(url)
      host = parsedUrl.host
      path = parsedUrl.pathname
      query = parsedUrl.search.replace(/^\?/, '')
    } catch {
      // A relative or malformed URL still yields a usable entry.
    }

    const pageId = typeof record.pageref === 'string' ? record.pageref : null

    entries.push({
      index,
      startedDateTime: readString(record.startedDateTime),
      method: readString(request.method) || 'GET',
      url,
      host,
      path,
      status: number(response.status),
      statusText: readString(response.statusText),
      mimeType: readString(content.mimeType),
      time: number(record.time),
      wait: number(timings.wait),
      transferSize: number(response._transferSize) || number(response.bodySize),
      contentSize: number(content.size),
      requestHeaders: headerList(request.headers),
      responseHeaders: headerList(response.headers),
      query,
      page: pageId ? (pageById.get(pageId) ?? null) : null,
    })
  })

  return { entries, summary: summariseHar(entries, log), error: null }
}

function emptySummary(): HarSummary {
  return {
    entries: 0,
    totalTime: 0,
    totalTransferSize: 0,
    totalContentSize: 0,
    byMethod: [],
    byStatus: [],
    hosts: [],
    slowest: [],
    heaviest: [],
    pages: [],
  }
}

/** Roll the entries up into the figures the stats panel shows. */
export function summariseHar(entries: HarEntry[], log?: Record<string, unknown>): HarSummary {
  const methodCounts = new Map<string, number>()
  const statusCounts = new Map<string, number>()
  const hostStats = new Map<string, { count: number; time: number; size: number }>()
  const pageTimes = new Map<string, number>()

  let totalTime = 0
  let totalTransferSize = 0
  let totalContentSize = 0

  for (const entry of entries) {
    totalTime += entry.time
    totalTransferSize += entry.transferSize
    totalContentSize += entry.contentSize

    methodCounts.set(entry.method, (methodCounts.get(entry.method) ?? 0) + 1)

    const statusLabel = entry.status === 0 ? 'failed' : `${Math.floor(entry.status / 100)}xx`
    statusCounts.set(statusLabel, (statusCounts.get(statusLabel) ?? 0) + 1)

    const host = entry.host || '(unknown)'
    const current = hostStats.get(host) ?? { count: 0, time: 0, size: 0 }
    current.count++
    current.time += entry.time
    current.size += entry.transferSize
    hostStats.set(host, current)

    if (entry.page) {
      pageTimes.set(entry.page, (pageTimes.get(entry.page) ?? 0) + entry.time)
    }
  }

  const pages = Array.isArray(log?.pages) ? log.pages : []
  const pageRows = pages.map((page) => {
    const record = (page ?? {}) as Record<string, unknown>
    const timings =
      record.pageTimings && typeof record.pageTimings === 'object'
        ? (record.pageTimings as Record<string, unknown>)
        : {}
    return {
      name: readString(record.title) || readString(record.id) || '(untitled)',
      time: number(timings.onContentLoad) || number(timings.onLoad),
    }
  })

  return {
    entries: entries.length,
    totalTime: Math.round(totalTime),
    totalTransferSize,
    totalContentSize,
    byMethod: [...methodCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    byStatus: [...statusCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    hosts: [...hostStats.entries()]
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.size - a.size || a.name.localeCompare(b.name)),
    slowest: [...entries].sort((a, b) => b.time - a.time).slice(0, 5),
    heaviest: [...entries].sort((a, b) => b.transferSize - a.transferSize).slice(0, 5),
    pages: pageRows.length > 0 ? pageRows : [...pageTimes.entries()].map(([name, time]) => ({ name, time })),
  }
}

/** Format a byte count for display. */
export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B'
  const units = ['B', 'kB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${Math.round(value * 10) / 10} ${units[unit]}`
}

/** Format a duration in milliseconds for display. */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '—'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(2)} s`
}
