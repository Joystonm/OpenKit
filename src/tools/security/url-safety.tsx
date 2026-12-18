import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Notice } from './ui'

type Severity = 'info' | 'warn' | 'danger'

interface Finding {
  severity: Severity
  title: string
  detail: string
}

const SEVERITY_STYLE: Record<Severity, string> = {
  info: 'bg-accent-blue/25',
  warn: 'bg-accent-yellow/40',
  danger: 'bg-accent-coral/30',
}

const SEVERITY_MARK: Record<Severity, string> = {
  info: 'i',
  warn: '!',
  danger: '×',
}

/** Schemes that can execute code or exfiltrate data straight from the address bar. */
const DANGEROUS_SCHEMES = ['javascript:', 'data:', 'vbscript:', 'file:', 'blob:']

/** Query parameters commonly abused to carry a second, hidden destination. */
const REDIRECT_PARAMS = [
  'url', 'redirect', 'redirect_uri', 'redirect_url', 'next', 'return',
  'returnurl', 'return_url', 'dest', 'destination', 'target', 'goto',
  'go', 'continue', 'redir', 'out', 'view', 'to', 'link', 'u',
]

/** Cyrillic and Greek letters that look identical to Latin ones. */
const HOMOGLYPHS: Record<string, string> = {
  а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p',
  с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's',
  А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P',
  С: 'C', Т: 'T', У: 'Y', Х: 'X', Ѕ: 'S', І: 'I', Ј: 'J',
  α: 'a', ο: 'o', ρ: 'p', ν: 'v', ε: 'e', ι: 'i', κ: 'k',
}

/**
 * Name the writing system a character belongs to.
 *
 * Only the scripts that are actually plausible in a host name are listed;
 * everything else is grouped as "Other". Getting this right matters — a host
 * written in one non-Latin script is a mild warning, while two scripts
 * mixed together is the classic spoofing pattern.
 */
export function scriptOf(char: string): string {
  const code = char.codePointAt(0) ?? 0

  if (code >= 0x0041 && code <= 0x005a) return 'Latin'
  if (code >= 0x0061 && code <= 0x007a) return 'Latin'
  if (code >= 0x00c0 && code <= 0x024f) return 'Latin' // Latin-1 and Latin Extended
  if (code >= 0x1e00 && code <= 0x1eff) return 'Latin' // Latin Extended Additional
  if (code >= 0x2c60 && code <= 0x2c7f) return 'Latin' // Latin Extended-C

  if (code >= 0x0370 && code <= 0x03ff) return 'Greek'
  if (code >= 0x1f00 && code <= 0x1fff) return 'Greek'

  if (code >= 0x0400 && code <= 0x052f) return 'Cyrillic'
  if (code >= 0x2de0 && code <= 0x2dff) return 'Cyrillic'
  if (code >= 0xa640 && code <= 0xa69f) return 'Cyrillic'

  if (code >= 0x0530 && code <= 0x058f) return 'Armenian'

  if (code >= 0x0590 && code <= 0x05ff) return 'Hebrew'

  if (code >= 0x0600 && code <= 0x06ff) return 'Arabic'
  if (code >= 0x0750 && code <= 0x077f) return 'Arabic'

  if (code >= 0x0900 && code <= 0x097f) return 'Devanagari'
  if (code >= 0x0980 && code <= 0x09ff) return 'Bengali'
  if (code >= 0x0e00 && code <= 0x0e7f) return 'Thai'

  if (code >= 0x3040 && code <= 0x30ff) return 'Japanese kana'
  if (code >= 0x3400 && code <= 0x4dbf) return 'Han'
  if (code >= 0x4e00 && code <= 0x9fff) return 'Han'
  if (code >= 0xf900 && code <= 0xfaff) return 'Han'

  if (code >= 0xac00 && code <= 0xd7af) return 'Hangul'
  if (code >= 0x1100 && code <= 0x11ff) return 'Hangul'

  if (code >= 0xff00 && code <= 0xffef) return 'Fullwidth'

  return 'Other'
}

/** True for a letter. Digits and separators are ignored when counting scripts. */
function isLetter(char: string): boolean {
  return /\p{L}/u.test(char)
}

/**
 * Pull the host out of the text of a URL, exactly as the user typed it.
 *
 * The URL parser rewrites a non-ASCII host name into punycode, which would
 * hide any look-alike character, so the checks below look at the raw text.
 */
export function rawHostOf(text: string): string {
  let rest = text

  const scheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.exec(rest)
  if (scheme) rest = rest.slice(scheme[0].length)

  // Drop the path, the query and the fragment.
  const cut = rest.search(/[/?#]/)
  let authority = cut === -1 ? rest : rest.slice(0, cut)

  // Drop any user info.
  const at = authority.lastIndexOf('@')
  if (at !== -1) authority = authority.slice(at + 1)

  // Drop the port, but leave an IPv6 host such as [::1] alone.
  const colon = authority.lastIndexOf(':')
  if (colon !== -1 && /^\d*$/.test(authority.slice(colon + 1))) {
    authority = authority.slice(0, colon)
  }

  return authority
}

/**
 * Statically inspect a URL.
 *
 * This is a pattern check over the text of the URL. The page is never
 * fetched, no DNS lookup happens, and no reputation service is consulted.
 */
export default function UrlSafetyCheckerTool(_props: ToolComponentProps) {
  const [text, setText] = useState('')
  const [parsed, setParsed] = useState<URL | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [findings, setFindings] = useState<Finding[]>([])
  const [addedScheme, setAddedScheme] = useState(false)

  const inspect = () => {
    const raw = text.trim()
    if (!raw) {
      setError('Paste a URL to inspect.')
      setParsed(null)
      setFindings([])
      return
    }

    let candidate = raw
    let schemeAdded = false
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
      candidate = `https://${candidate}`
      schemeAdded = true
    }

    let url: URL
    try {
      url = new URL(candidate)
    } catch {
      setError('That does not parse as a URL. Check for spaces, stray characters or a broken host name.')
      setParsed(null)
      setFindings([])
      return
    }

    setError(null)
    setParsed(url)
    setAddedScheme(schemeAdded)

    const found: Finding[] = []
    const scheme = url.protocol.toLowerCase()

    if (DANGEROUS_SCHEMES.includes(scheme)) {
      found.push({
        severity: 'danger',
        title: `Dangerous scheme: ${scheme}`,
        detail:
          'This scheme can run code or embed content directly in the address bar. Legitimate links almost always use http, https or mailto.',
      })
    } else if (scheme === 'http:') {
      found.push({
        severity: 'warn',
        title: 'Unencrypted http:// link',
        detail:
          'Traffic on this connection is not encrypted and the content can be changed in transit. Prefer https://.',
      })
    } else if (scheme === 'mailto:' || scheme === 'tel:') {
      found.push({
        severity: 'info',
        title: `Expected scheme: ${scheme}`,
        detail: 'This launches a local handler rather than opening a web page.',
      })
    } else if (scheme !== 'https:') {
      found.push({
        severity: 'info',
        title: `Unusual scheme: ${scheme}`,
        detail: 'This is not a standard web scheme. Check that you meant to open it.',
      })
    }

    if (url.username || url.password) {
      found.push({
        severity: 'danger',
        title: 'Embedded credentials',
        detail:
          'The URL contains a username or password before the "@" sign. Real services rarely need this, and it is a classic way to disguise the real destination.',
      })
    }

    const host = url.hostname
    // The raw host is the one the user typed, before the parser rewrote any
    // look-alike characters into punycode.
    const typedHost = rawHostOf(candidate)
    const homoglyphHits: string[] = []
    for (const char of typedHost) {
      if (HOMOGLYPHS[char]) {
        homoglyphHits.push(`${char} → ${HOMOGLYPHS[char]}`)
      }
    }

    if (homoglyphHits.length > 0) {
      found.push({
        severity: 'danger',
        title: 'Look-alike characters in the host name',
        detail: `The host name contains characters that imitate Latin letters: ${homoglyphHits.join(', ')}. This is how a fake host imitates a real one.`,
      })
    }

    // Scripts are judged per label. A host may legitimately use a different
    // script for its top-level domain, but two scripts inside a single label
    // is the classic way to smuggle a look-alike past a reader.
    const labels = typedHost.split('.')
    const mixedLabels: string[] = []
    const nonLatinLabels: string[] = []
    const hostScripts = new Set<string>()

    for (const label of labels) {
      const labelScripts = new Set<string>()
      for (const char of label) {
        if (!isLetter(char)) continue
        const script = scriptOf(char)
        labelScripts.add(script)
        hostScripts.add(script)
      }
      if (labelScripts.size > 1) {
        mixedLabels.push(`${label} (${[...labelScripts].join(' + ')})`)
      } else if (labelScripts.size === 1) {
        const script = [...labelScripts][0]
        if (script !== 'Latin') nonLatinLabels.push(`${label} (${script})`)
      }
    }

    if (mixedLabels.length > 0) {
      found.push({
        severity: 'danger',
        title: 'Mixed scripts inside a host name label',
        detail: `The label ${mixedLabels.join(', ')} mixes writing systems inside one part of the name. Genuine domains keep a single script per label.`,
      })
    }

    if (hostScripts.size === 1) {
      const script = [...hostScripts][0]
      if (script !== 'Latin') {
        found.push({
          severity: 'warn',
          title: `Non-Latin script in the host name (${script})`,
          detail:
            'The host name is written entirely in a non-Latin script. That can be legitimate for an international domain, but it also makes spoofing easy.',
        })
      }
    } else if (nonLatinLabels.length > 0) {
      found.push({
        severity: 'info',
        title: 'Host name uses a non-Latin script in one part',
        detail: `${nonLatinLabels.join(', ')} uses a non-Latin script while the rest of the name does not. That is normal for an internationalised domain, so it is worth checking rather than alarming about.`,
      })
    }

    if (host.startsWith('xn--') || host.includes('.xn--')) {
      found.push({
        severity: 'info',
        title: 'Punycode host name',
        detail:
          'The host uses punycode (xn--), the ASCII-safe form of an internationalised domain. It is legitimate, but it is worth checking which script it decodes to.',
      })
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      found.push({
        severity: 'warn',
        title: 'Raw IP address instead of a domain name',
        detail:
          'The link points at an IP address. Legitimate services usually use a domain name so they can move hosts without changing links.',
      })
    }

    if (labels.length > 5) {
      found.push({
        severity: 'warn',
        title: 'Very deep sub-domain chain',
        detail: `${labels.length} labels before the main domain. Long chains are sometimes used to push the real domain out of sight.`,
      })
    }

    if (url.protocol === 'http:' || url.protocol === 'https:') {
      if (url.port && url.port !== '80' && url.port !== '443') {
        found.push({
          severity: 'info',
          title: `Non-standard port: ${url.port}`,
          detail: 'Unusual ports sometimes point at admin panels or proxy services.',
        })
      }
    }

    if (raw.length > 300) {
      found.push({
        severity: 'warn',
        title: 'Very long URL',
        detail: `${raw.length} characters. Very long URLs are sometimes used to push a real destination out of view on mobile screens.`,
      })
    }

    const params = new URLSearchParams(url.search)
    const redirectHits: string[] = []
    for (const [key, value] of params.entries()) {
      const lowerKey = key.toLowerCase()
      if (!REDIRECT_PARAMS.includes(lowerKey)) continue
      const lowerValue = value.trim().toLowerCase()
      if (lowerValue.startsWith('javascript:') || lowerValue.startsWith('data:') || lowerValue.startsWith('vbscript:')) {
        redirectHits.push(`${key}="${value}" carries a code-bearing scheme`)
        continue
      }
      if (/^https?:\/\//i.test(value)) {
        try {
          const inner = new URL(value)
          if (inner.hostname.toLowerCase() !== url.hostname.toLowerCase()) {
            redirectHits.push(`${key} sends you to a different host (${inner.hostname})`)
          }
        } catch {
          redirectHits.push(`${key} contains a malformed URL`)
        }
      }
    }
    if (redirectHits.length > 0) {
      found.push({
        severity: 'warn',
        title: 'Redirect parameter points elsewhere',
        detail: `${redirectHits.join('; ')}. A link you did not choose is being carried in the query string.`,
      })
    }

    const pathAt = url.pathname.includes('@')
    if (pathAt) {
      found.push({
        severity: 'warn',
        title: '"@" inside the path',
        detail:
          'Some browsers show only the part after the "@" as the real host. A path containing "@" is a known way to hide the true destination.',
      })
    }

    if (/\.(exe|scr|bat|cmd|com|msi|apk|dmg|jar|vbs|ps1)$/i.test(url.pathname)) {
      found.push({
        severity: 'warn',
        title: 'Link points at an executable file',
        detail: 'The path ends in an executable extension. Only download such a file if you fully trust the source.',
      })
    }

    if (found.length === 0) {
      found.push({
        severity: 'info',
        title: 'No obvious pattern problems',
        detail:
          'The URL parses cleanly and shows none of the patterns this checker looks for. That is not the same as saying the destination is safe.',
      })
    }

    setFindings(found)
  }

  const reset = () => {
    setText('')
    setParsed(null)
    setError(null)
    setFindings([])
    setAddedScheme(false)
  }

  const dangerCount = findings.filter((f) => f.severity === 'danger').length
  const warnCount = findings.filter((f) => f.severity === 'warn').length

  const parts = useMemo(() => {
    if (!parsed) return null
    return {
      protocol: parsed.protocol,
      host: parsed.hostname,
      port: parsed.port || 'default',
      path: parsed.pathname,
      query: parsed.search ? parsed.search.slice(1) : '—',
      hash: parsed.hash ? parsed.hash.slice(1) : '—',
    }
  }, [parsed])

  return (
    <ToolShell
      inputTitle="URL"
      outputTitle="Findings"
      inputAccent="yellow"
      outputAccent="coral"
      input={
        <>
          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="usc-url">
              URL to inspect
            </label>
            <textarea
              id="usc-url"
              className="textarea font-mono text-[13px]"
              rows={4}
              value={text}
              spellCheck={false}
              autoComplete="off"
              placeholder="https://example.com/path?next=https://elsewhere.test"
              onChange={(e) => setText(e.target.value)}
            />
            <p className="hint mt-1">
              The URL is parsed as text. It is never opened, fetched or resolved.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={inspect}>
              Check URL
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Could not check that URL" message={error} onRetry={inspect} />}

          <Notice tone="yellow">
            This is a <strong>static pattern check</strong> of the text of the URL — scheme, host
            characters, embedded credentials, redirect parameters and so on. It is{' '}
            <strong>not</strong> a reputation, malware or phishing check, and OpenKit never fetches
            the URL. A clean result is not a guarantee that a site is safe.
          </Notice>
        </>
      }
      output={
        <>
          {!parts ? (
            <p className="text-sm text-ink-400">Paste a URL and press Check URL.</p>
          ) : (
            <>
              <div className="border-2 border-ink bg-card">
                <div className="flex flex-wrap gap-x-4 gap-y-1 border-b-2 border-ink px-3 py-2 font-mono text-[12px]">
                  <span>
                    <span className="text-ink-600">scheme </span>
                    {parts.protocol}
                  </span>
                  <span>
                    <span className="text-ink-600">host </span>
                    {parts.host}
                  </span>
                  <span>
                    <span className="text-ink-600">port </span>
                    {parts.port}
                  </span>
                </div>
                <div className="flex flex-col gap-1 px-3 py-2 font-mono text-[12px]">
                  <span className="break-all">
                    <span className="text-ink-600">path </span>
                    {parts.path}
                  </span>
                  <span className="break-all">
                    <span className="text-ink-600">query </span>
                    {parts.query}
                  </span>
                  <span className="break-all">
                    <span className="text-ink-600">hash </span>
                    {parts.hash}
                  </span>
                </div>
              </div>

              {addedScheme && (
                <p className="border-2 border-ink bg-accent-blue/25 px-3 py-2 text-[13px]">
                  No scheme was present, so <code className="font-mono">https://</code> was assumed
                  for parsing.
                </p>
              )}

              <StatRow>
                <StatBox
                  label="Findings"
                  value={findings.length}
                  tone="yellow"
                />
                <StatBox label="Warnings" value={warnCount} tone="coral" />
                <StatBox label="Serious" value={dangerCount} tone="coral" />
                <StatBox label="URL length" value={text.trim().length} tone="mint" />
              </StatRow>

              <ul className="flex flex-col gap-1.5">
                {findings.map((finding, index) => (
                  <li
                    key={`${finding.title}-${index}`}
                    className={`flex items-start gap-2 border-2 border-ink px-2 py-1.5 ${
                      SEVERITY_STYLE[finding.severity]
                    }`}
                  >
                    <span
                      aria-hidden
                      className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border-2 border-ink bg-card text-[10px] font-bold"
                    >
                      {SEVERITY_MARK[finding.severity]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-[13px] font-bold">
                        {finding.title}
                      </span>
                      <span className="block text-[12px] text-ink-700">{finding.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      }
    />
  )
}
