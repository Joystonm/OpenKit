/**
 * The data behind a link preview card.
 *
 * Nothing is fetched — the tool never contacts the site being previewed. The
 * visitor fills in the title, description and picture themselves, and the
 * URL is only used for the host name and the link that appears on the card.
 */

export interface PreviewUrl {
  /** The normalised URL, with a scheme. */
  href: string
  /** The host name, without `www.`. */
  host: string
  /** The site name shown on the card. */
  siteName: string
}

export interface PreviewUrlError {
  ok: false
  message: string
}

export type PreviewUrlResult = { ok: true; value: PreviewUrl } | PreviewUrlError

/**
 * The scheme at the start of a link, if it has one.
 *
 * A name with a dot in it is a host rather than a scheme, and a colon
 * followed by digits is a port — so `example.com:8080` and `localhost:3000`
 * are both read as host names, not as schemes.
 */
function readScheme(input: string): string | null {
  const match = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(input)
  if (!match) return null
  const scheme = match[1].toLowerCase()
  if (scheme.includes('.')) return null
  if (/^\d/.test(input.slice(match[1].length + 1))) return null
  return scheme
}

/**
 * Read a URL the visitor typed.
 *
 * A missing scheme is assumed to be `https://`. A scheme that is not http is
 * rejected rather than being treated as a host name, so `mailto:` and
 * `javascript:` links cannot be previewed by accident.
 */
export function parsePreviewUrl(input: string): PreviewUrlResult {
  const trimmed = input.trim()
  if (!trimmed) {
    return { ok: false, message: 'Enter the link you want to preview.' }
  }

  const scheme = readScheme(trimmed)
  const withScheme = scheme ? trimmed : `https://${trimmed}`

  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    return { ok: false, message: 'That does not look like a valid link.' }
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, message: 'Only http and https links can be previewed.' }
  }

  const host = url.hostname.replace(/^www\./i, '')
  if (!host) {
    return { ok: false, message: 'That link has no domain name.' }
  }

  const name = host.split('.')[0] ?? host

  return {
    ok: true,
    value: {
      href: url.toString(),
      host,
      siteName: name.charAt(0).toUpperCase() + name.slice(1),
    },
  }
}

/** A sensible starting title for a link. */
export function defaultTitle(host: string): string {
  const name = host.split('.')[0] ?? host
  const capitalised = name.charAt(0).toUpperCase() + name.slice(1)
  return `${capitalised} — the page title`
}

/**
 * The lines under the title on a link card.
 *
 * The rules follow what Slack and Discord show: the host, then the path, then
 * the description.
 */
export function previewLines(preview: {
  host: string
  path: string
  title: string
  description: string
}): string[] {
  const lines: string[] = []
  if (preview.host) lines.push(preview.host)
  if (preview.path && preview.path !== '/') lines.push(preview.path)
  if (preview.description.trim()) lines.push(preview.description.trim())
  return lines
}

/** Truncate a string on a word boundary, adding an ellipsis. */
export function truncate(text: string, limit: number): string {
  if (text.length <= limit) return text
  const cut = text.slice(0, limit)
  const lastSpace = cut.lastIndexOf(' ')
  const base = lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut
  return `${base.trimEnd()}…`
}

/** The platforms the mockup can show. */
export const PREVIEW_PLATFORMS = [
  { value: 'x', label: 'X' },
  { value: 'slack', label: 'Slack' },
  { value: 'discord', label: 'Discord' },
] as const

export type PreviewPlatform = (typeof PREVIEW_PLATFORMS)[number]['value']
