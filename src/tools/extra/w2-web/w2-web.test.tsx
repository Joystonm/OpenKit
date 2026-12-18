import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { w2WebTools } from './index'
import {
  buildUrl,
  decodeQueryComponent,
  encodeQueryPairs,
  parseQueryString,
  parseUrl,
  safePercentDecode,
} from './lib/urlkit'
import { buildAnchorHref, dedupeSlugs, headingWords, slugifyHeading } from './lib/anchor'
import { cssToXPath, splitSelectorList, xpathLiteral, xpathToCss } from './lib/selectors'
import { findHeader, formatHeaderBlock, isRequestLine, isStatusLine, parseHeaderBlock } from './lib/headers'
import { isIpv4, isIpv6, validateHostname } from './lib/domain'
import { analyzeCors, SAFE_METHODS } from './lib/cors'
import { buildIframe, escapeAttribute, SANDBOX_TOKENS } from './lib/iframe'

/* -------------------------------------------------------------------------- */
/*  The catalogue                                                             */
/* -------------------------------------------------------------------------- */

describe('the w2-web catalogue', () => {
  it('holds exactly ten tools, all in the web category with a web- slug', () => {
    expect(w2WebTools).toHaveLength(10)
    for (const tool of w2WebTools) {
      expect(tool.categoryId).toBe('web')
      expect(tool.slug.startsWith('web-')).toBe(true)
      expect(tool.featured).toBe(false)
    }
  })

  it('gives every tool a unique id, a unique slug and enough search terms', () => {
    const ids = w2WebTools.map((tool) => tool.id)
    const slugs = w2WebTools.map((tool) => tool.slug)
    expect(new Set(ids).size).toBe(10)
    expect(new Set(slugs).size).toBe(10)

    for (const tool of w2WebTools) {
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.description.length).toBeLessThanOrEqual(160)
      // The description has to start with a verb.
      expect(/^[A-Z][a-z]+/.test(tool.description)).toBe(true)
    }
  })

  it('marks at most two tools as popular', () => {
    expect(w2WebTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)
  })
})

/* -------------------------------------------------------------------------- */
/*  The components                                                            */
/* -------------------------------------------------------------------------- */

describe('the tool components', () => {
  it('mounts every tool with labelled controls and a live region', async () => {
    for (const tool of w2WebTools) {
      const module = await tool.load()
      const Component = module.default
      const { container, unmount } = render(<Component tool={tool} />)

      expect(container.querySelectorAll('input, select, textarea').length).toBeGreaterThan(0)
      expect(container.querySelector('[aria-live="polite"]')).not.toBeNull()

      // Every control has to be reachable by its label.
      for (const control of container.querySelectorAll('input, select, textarea')) {
        const id = control.getAttribute('id')
        if (!id) continue
        expect(container.querySelector(`label[for="${id}"]`)).not.toBeNull()
      }

      unmount()
    }
  })
})

/* -------------------------------------------------------------------------- */
/*  URL parsing and building                                                  */
/* -------------------------------------------------------------------------- */

describe('URL parsing', () => {
  it('splits a query string into decoded pairs', () => {
    expect(parseQueryString('?a=1&b=hello%20world&flag')).toEqual([
      { key: 'a', value: '1' },
      { key: 'b', value: 'hello world' },
      { key: 'flag', value: '' },
    ])
  })

  it('keeps a percent sign that cannot be decoded', () => {
    expect(decodeQueryComponent('100%')).toBe('100%')
    expect(safePercentDecode('%zz')).toBe('%zz')
  })

  it('breaks a URL into its parts', () => {
    const parsed = parseUrl('https://user:secret@example.com:8443/docs/a%20b?q=1&r=2#top')
    expect(parsed.ok).toBe(true)
    expect(parsed.scheme).toBe('https')
    expect(parsed.hostname).toBe('example.com')
    expect(parsed.port).toBe('8443')
    expect(parsed.pathname).toBe('/docs/a%20b')
    expect(parsed.params).toEqual([
      { key: 'q', value: '1' },
      { key: 'r', value: '2' },
    ])
    expect(parsed.hash).toBe('top')
  })

  it('assumes https and says so when no scheme was written', () => {
    const parsed = parseUrl('example.com/docs')
    expect(parsed.scheme).toBe('https')
    expect(parsed.warnings.some((warning) => warning.message.includes('https://'))).toBe(true)
  })

  it('refuses input that is not a URL at all', () => {
    const parsed = parseUrl('http://')
    expect(parsed.ok).toBe(false)
    expect(parsed.error).not.toBeNull()
  })
})

describe('URL building and query encoding', () => {
  it('assembles a URL from its parts', () => {
    const built = buildUrl({
      scheme: 'https',
      hostname: 'example.com',
      port: '8443',
      pathname: '/docs',
      search: 'a=1',
      hash: 'top',
      username: '',
      password: '',
    })
    expect(built.ok).toBe(true)
    expect(built.url).toBe('https://example.com:8443/docs?a=1#top')
  })

  it('refuses to build a URL with a broken host name', () => {
    const built = buildUrl({
      scheme: 'ftp',
      hostname: 'exa mple.com',
      port: '',
      pathname: '',
      search: '',
      hash: '',
      username: '',
      password: '',
    })
    expect(built.ok).toBe(false)
    expect(built.url).toBe('')
    expect(built.issues.some((issue) => issue.level === 'error')).toBe(true)
  })

  it('re-encodes pairs, optionally sorted', () => {
    const pairs = [
      { key: 'b', value: 'two' },
      { key: 'a', value: 'one two' },
    ]
    expect(encodeQueryPairs(pairs, { encode: false, sort: false, separator: '&' })).toBe(
      'b=two&a=one two',
    )
    expect(encodeQueryPairs(pairs, { encode: true, sort: true, separator: '&' })).toBe(
      'a=one%20two&b=two',
    )
  })
})

/* -------------------------------------------------------------------------- */
/*  Anchors                                                                    */
/* -------------------------------------------------------------------------- */

describe('anchor slugs', () => {
  it('ignores markup, punctuation and accents', () => {
    expect(headingWords('<em>Getting</em> Started!')).toEqual(['Getting', 'Started'])
    expect(headingWords('Café & Crème')).toEqual(['Cafe', 'Creme'])
  })

  it('turns a heading into a kebab-case slug', () => {
    expect(slugifyHeading('Getting Started: A Guide!')).toBe('getting-started-a-guide')
    expect(slugifyHeading('Getting Started', { case: 'snake', separator: '_', encoding: 'none', prefix: '' })).toBe(
      'getting_started',
    )
  })

  it('numbers repeated slugs the way GitHub does', () => {
    expect(dedupeSlugs(['intro', 'intro', 'intro'])).toEqual(['intro', 'intro-1', 'intro-2'])
  })

  it('builds a link to an anchor', () => {
    expect(buildAnchorHref('intro')).toBe('#intro')
    expect(buildAnchorHref('intro', 'https://example.com/page#old')).toBe(
      'https://example.com/page#intro',
    )
  })
})

/* -------------------------------------------------------------------------- */
/*  Selectors                                                                  */
/* -------------------------------------------------------------------------- */

describe('CSS and XPath selectors', () => {
  it('splits a selector list on commas', () => {
    expect(splitSelectorList('a, b > c')).toEqual(['a', 'b > c'])
  })

  it('quotes a value for use inside an XPath expression', () => {
    expect(xpathLiteral('plain')).toBe("'plain'")
    expect(xpathLiteral("it's")).toBe('"it\'s"')
  })

  it('converts a CSS selector into XPath', () => {
    const result = cssToXPath('div.card > a[href^="/docs"]')
    expect(result.ok).toBe(true)
    expect(result.value).toContain('//div[')
    expect(result.value).toContain("normalize-space(@class)")
    expect(result.value).toContain('/a[')
    expect(result.value).toContain('starts-with(@href')
  })

  it('converts an XPath expression back into CSS', () => {
    const result = xpathToCss("//div[@id='main']/span[@class='note']")
    expect(result.ok).toBe(true)
    expect(result.value).toBe('div#main > span.note')
  })

  it('reports a selector it cannot read instead of guessing', () => {
    const result = cssToXPath('div >')
    expect(result.ok).toBe(false)
    expect(result.error).not.toBeNull()
  })
})

/* -------------------------------------------------------------------------- */
/*  HTTP headers                                                               */
/* -------------------------------------------------------------------------- */

describe('HTTP header blocks', () => {
  const raw = [
    'GET /api/users?page=2 HTTP/1.1',
    'Host: api.example.com',
    'Accept: application/json',
    'X-Note: first part',
    '  second part',
    '',
    '{"ok":true}',
  ].join('\n')

  it('recognises the request line and folds continuation lines', () => {
    const parsed = parseHeaderBlock(raw)
    expect(parsed.startLine).toBe('GET /api/users?page=2 HTTP/1.1')
    expect(parsed.entries).toHaveLength(3)
    expect(findHeader(parsed.entries, 'accept')?.value).toBe('application/json')
    expect(findHeader(parsed.entries, 'X-NOTE')?.value).toBe('first part second part')
    expect(parsed.hasBody).toBe(true)
    expect(parsed.body).toBe('{"ok":true}')
  })

  it('reports lines that are not headers', () => {
    const parsed = parseHeaderBlock('Host: example.com\nnot a header\n')
    expect(parsed.entries).toHaveLength(1)
    expect(parsed.errors).toHaveLength(1)
  })

  it('formats a block with the chosen line ending', () => {
    const entries = [
      { name: 'Host', value: 'example.com' },
      { name: 'Accept', value: '*/*' },
    ]
    expect(formatHeaderBlock(entries, '\r\n')).toBe('Host: example.com\r\nAccept: */*')
    expect(formatHeaderBlock(entries, '\n')).toBe('Host: example.com\nAccept: */*')
  })

  it('tells a request line from a status line', () => {
    expect(isRequestLine('GET / HTTP/1.1')).toBe(true)
    expect(isRequestLine('HTTP/1.1 200 OK')).toBe(false)
    expect(isStatusLine('HTTP/1.1 204 No Content')).toBe(true)
  })
})

/* -------------------------------------------------------------------------- */
/*  Host names                                                                 */
/* -------------------------------------------------------------------------- */

describe('host name rules', () => {
  it('accepts a normal host name and names its top-level domain', () => {
    const result = validateHostname('www.example.com')
    expect(result.valid).toBe(true)
    expect(result.labels).toHaveLength(3)
    expect(result.tld).toBe('com')
    expect(result.tldKnown).toBe(true)
    expect(result.totalLength).toBe(15)
  })

  it('rejects an underscore in a label', () => {
    const result = validateHostname('my_site.example.com')
    expect(result.valid).toBe(false)
    expect(result.errors.length).toBeGreaterThan(0)
  })

  it('rejects a label that is longer than 63 characters', () => {
    const result = validateHostname(`${'a'.repeat(64)}.com`)
    expect(result.valid).toBe(false)
    expect(result.labels[0].length).toBe(64)
  })

  it('tells IP addresses from host names', () => {
    expect(isIpv4('192.168.1.1')).toBe(true)
    expect(isIpv4('999.168.1.1')).toBe(false)
    expect(isIpv6('2001:db8::1')).toBe(true)
    expect(validateHostname('192.168.1.1').isIpAddress).toBe(true)
  })
})

/* -------------------------------------------------------------------------- */
/*  CORS                                                                       */
/* -------------------------------------------------------------------------- */

describe('CORS analysis', () => {
  it('sends no preflight for a simple GET', () => {
    const analysis = analyzeCors({
      origin: 'https://app.example.com',
      method: 'GET',
      headers: 'accept, content-type',
      credentials: false,
      requestUrl: 'https://api.example.com/v1/orders',
    })
    expect(analysis.preflightRequired).toBe(false)
    expect(analysis.allowOrigin).toBe('*')
    expect(SAFE_METHODS).toContain('GET')
  })

  it('sends a preflight for a method that is not safe', () => {
    const analysis = analyzeCors({
      origin: 'https://app.example.com',
      method: 'PUT',
      headers: '',
      credentials: false,
      requestUrl: 'https://api.example.com/v1/orders',
    })
    expect(analysis.preflightRequired).toBe(true)
    expect(analysis.preflightRequest).toContain('OPTIONS /v1/orders HTTP/1.1')
    expect(analysis.preflightRequest).toContain('Access-Control-Request-Method: PUT')
  })

  it('echoes the exact origin when credentials are sent', () => {
    const analysis = analyzeCors({
      origin: 'https://app.example.com',
      method: 'POST',
      headers: 'authorization',
      credentials: true,
      requestUrl: 'https://api.example.com/v1/orders',
    })
    expect(analysis.allowOrigin).toBe('https://app.example.com')
    expect(analysis.actualResponse).toContain('Access-Control-Allow-Credentials: true')
    expect(analysis.nonSafelistedHeaders).toEqual(['authorization'])
  })

  it('drops header names a page is not allowed to set', () => {
    const analysis = analyzeCors({
      origin: 'https://app.example.com',
      method: 'GET',
      headers: 'cookie, x-custom',
      credentials: false,
      requestUrl: 'https://api.example.com/v1/orders',
    })
    expect(analysis.forbiddenHeaders).toEqual(['cookie'])
    expect(analysis.nonSafelistedHeaders).toEqual(['x-custom'])
  })
})

/* -------------------------------------------------------------------------- */
/*  Iframes                                                                    */
/* -------------------------------------------------------------------------- */

describe('iframe snippets', () => {
  it('escapes a value that goes into an attribute', () => {
    expect(escapeAttribute('a"b&c')).toBe('a&quot;b&amp;c')
  })

  it('builds a snippet with the sandbox tokens it was given', () => {
    const result = buildIframe({
      src: 'https://example.com/embed',
      width: '640',
      height: '360',
      title: 'Embedded content',
      allow: '',
      sandbox: ['allow-scripts', 'allow-same-origin'],
      loading: 'lazy',
      referrerPolicy: 'strict-origin-when-cross-origin',
      allowFullscreen: false,
      name: '',
      className: '',
    })
    expect(result.snippet).toContain('<iframe')
    expect(result.snippet).toContain('src="https://example.com/embed"')
    expect(result.snippet).toContain('sandbox="allow-scripts allow-same-origin"')
    expect(result.errors).toHaveLength(0)
    expect(result.warnings.some((warning) => warning.includes('remove its own sandbox'))).toBe(true)
  })

  it('refuses a javascript: source and names tokens it does not know', () => {
    const result = buildIframe({
      src: 'javascript:alert(1)',
      width: '',
      height: '',
      title: '',
      allow: '',
      sandbox: ['allow-nonsense'],
      loading: 'eager',
      referrerPolicy: '',
      allowFullscreen: false,
      name: '',
      className: '',
    })
    expect(result.errors).toHaveLength(1)
    expect(result.warnings.some((warning) => warning.includes('allow-nonsense'))).toBe(true)
    expect(result.warnings.some((warning) => warning.includes('full privileges'))).toBe(true)
  })

  it('knows the sandbox tokens the attribute supports', () => {
    expect(SANDBOX_TOKENS).toContain('allow-forms')
    expect(SANDBOX_TOKENS).toContain('allow-top-navigation-by-user-activation')
    expect(SANDBOX_TOKENS).not.toContain('allow-everything')
  })
})
