import { describe, expect, it } from 'vitest'
import {
  formatCss,
  minifyCss,
  formatJs,
  minifyJs,
  formatSql,
  formatSqlQuery,
  formatHtml,
  formatXml,
} from './lib/formatters'
import { parseYaml, stringifyYaml } from './lib/yaml'
import { repairJson, flattenToRows, inferTypeScript, inferJsonSchema } from './lib/json'
import { queryJsonPath } from './lib/jsonpath'
import { decodeJwt, verifyHsJwt } from './lib/jwt'
import { md5, crc32, shaHex, toHex } from './lib/hashes'
import {
  encodeBase64,
  decodeBase64,
  encodeUrl,
  decodeUrl,
  parseUrl,
  parseCurl,
  curlToJavaScript,
  curlToPython,
  curlToPhp,
  escapeText,
  unescapeText,
  encodeHtmlEntities,
  decodeHtmlEntities,
} from './lib/encoding'
import { diffLines, diffStats, toLines } from './lib/diff'
import {
  convertBases,
  parseCron,
  explainCron,
  nextRuns,
  calculateSubnet,
  chmodFromNumeric,
  chmodFromSymbolic,
} from './lib/reference'
import { parseEnv, formatEnv } from './lib/env'

/** Encode bytes as unpadded Base64URL, the way JWT segments are written. */
function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

describe('developer engines', () => {
  it('formats CSS', () => {
    const out = formatCss('body{color:red;background:blue}')
    expect(out).toContain('color: red;')
    expect(out).toContain('background: blue;')
    expect(out.split('\n')[1].startsWith('  ')).toBe(true)
    expect(minifyCss('body { color: red; /* hi */ }')).toBe('body{color:red}')
  })

  it('formats JavaScript', () => {
    const out = formatJs('function hi(name){if(name){return `hi ${name}`}return "hello"}')
    expect(out).toContain('function hi(name) {')
    expect(out).toContain('return `hi ${name}`')
    expect(out).not.toContain('  return `hi ${name}`\n}return')
    expect(minifyJs('const a = 1; // note\nconst b = 2;')).toContain('const a=1;')
    expect(minifyJs('const a = 1; // note\nconst b = 2;')).toContain('const b=2;')
    expect(minifyJs('const a = 1; const b = 2;')).toBe('const a=1;const b=2;')
  })

  it('formats SQL', () => {
    const out = formatSql('select id,name from users where active=1 order by name')
    expect(out).toContain('SELECT')
    expect(out).toContain('FROM')
    expect(out).toContain('ORDER BY')
    const breakdown = formatSqlQuery('SELECT id FROM users WHERE id = 1')
    expect(breakdown.breakdown.some((b) => b.clause === 'SELECT')).toBe(true)
    expect(breakdown.breakdown.some((b) => b.clause === 'WHERE')).toBe(true)
  })

  it('formats HTML and XML', () => {
    const html = formatHtml('<main><h1>Hi</h1><p>There</p></main>')
    expect(html).toContain('<h1>Hi</h1>')
    expect(html).toContain('  <p>There</p>')
    const xml = formatXml("<root><item id='1'>Text</item></root>")
    expect(xml).toContain('<item id="1">Text</item>')
    expect(() => formatXml('<root><unclosed></root>')).toThrow()
  })

  it('round-trips YAML', () => {
    const value = parseYaml('server:\n  port: 8080\n  hosts:\n    - a.example.com\n    - b.example.com\n')
    expect(value).toEqual({ server: { port: 8080, hosts: ['a.example.com', 'b.example.com'] } })
    const text = stringifyYaml(value)
    expect(text).toContain('port: 8080')
    expect(text).toContain('- a.example.com')
    expect(parseYaml(text)).toEqual(value)
  })

  it('reports YAML errors with a line and column', () => {
    expect(() => parseYaml('a: 1\nb\n')).toThrow(/Line 2, column/)
  })

  it('repairs broken JSON', () => {
    const result = repairJson("{name: 'Ada', items: [1, 2,],}")
    expect(result.failed).toBe(false)
    expect(JSON.parse(result.output)).toEqual({ name: 'Ada', items: [1, 2] })
    expect(result.changes.length).toBeGreaterThan(0)
  })

  it('flattens JSON and infers types', () => {
    const rows = flattenToRows([{ id: 1, user: { name: 'Ada' } }])
    expect(rows[0]['user.name']).toBe('Ada')
    const ts = inferTypeScript({ id: 1, name: 'Ada', address: { city: 'London' } })
    expect(ts).toContain('export interface RootAddress')
    expect(ts).toContain('export interface Root {')
    expect(ts).not.toContain('export type Root = Root')
    const tsArray = inferTypeScript([{ id: 1 }], 'Item')
    expect(tsArray).toContain('export type Item = ItemItem[]')
    expect(tsArray).not.toMatch(/export type Item = Item\s*$/)
    const schema = inferJsonSchema({ id: 1, name: 'Ada', tags: ['a'] })
    expect(schema).toMatchObject({ type: 'object' })
  })

  it('queries JSONPath', () => {
    const doc = { store: { books: [{ title: 'A', price: 9 }, { title: 'B', price: 12 }] } }
    expect(queryJsonPath(doc, '$.store.books[0].title')[0].value).toBe('A')
    expect(queryJsonPath(doc, '$.store.books[*].price').map((m) => m.value)).toEqual([9, 12])
    expect(queryJsonPath(doc, "$['store']['books'][0]['title']")[0].value).toBe('A')
    expect(queryJsonPath(doc, '$..price').map((m) => m.value)).toEqual([9, 12])
    // The bare root and a trailing dot both address the whole document.
    expect(queryJsonPath(doc, '$')).toHaveLength(1)
    expect(queryJsonPath(doc, '$.')).toHaveLength(1)
    expect(queryJsonPath(doc, '$.').at(0)?.value).toBe(doc)
    expect(queryJsonPath(doc, '$..*').length).toBeGreaterThan(5)
    expect(() => queryJsonPath(doc, '$..')).toThrow()
  })

  it('decodes and verifies JWTs', async () => {
    const encode = (obj: unknown) =>
      Buffer.from(JSON.stringify(obj))
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')
    const h = encode({ alg: 'HS256', typ: 'JWT' })
    const p = encode({ sub: '42', exp: 2000000000 })
    const signingInput = `${h}.${p}`
    const token = `${signingInput}.c2lnbmF0dXJl`
    const decoded = decodeJwt(token)
    expect(decoded.header.alg).toBe('HS256')
    expect(decoded.payload.sub).toBe('42')
    expect(decoded.signatureReadable).toBe(true)
    expect(() => decodeJwt('not.a.token')).toThrow()
    const bad = decodeJwt(`${h}.${p}.!!!`)
    expect(bad.signatureReadable).toBe(false)

    // A token the tool signs itself has to come back as valid, and the same
    // token under the wrong secret has to come back as invalid.
    const secret = 'a-shared-secret'
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    )
    const signature = await crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(signingInput),
    )
    const signed = `${signingInput}.${toBase64Url(new Uint8Array(signature))}`

    const verified = await verifyHsJwt(signed, secret, 'HS256')
    expect(verified.status).toBe('valid')

    const wrongSecret = await verifyHsJwt(signed, 'a-different-secret', 'HS256')
    expect(wrongSecret.status).toBe('invalid')

    // RSA cannot be checked with a shared secret, and the tool says so rather
    // than guessing.
    const unsupported = await verifyHsJwt(signed, secret, 'RS256')
    expect(unsupported.status).toBe('unsupported')
  })

  it('hashes with MD5, CRC-32 and WebCrypto SHA', async () => {
    const bytes = new TextEncoder().encode('hello')
    expect(toHex(md5(bytes))).toBe('5d41402abc4b2a76b9719d911017c592')
    expect(crc32(bytes)).toBe(0x3610a686)
    expect(await shaHex('SHA-256', bytes)).toBe(
      '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
    )
  })

  it('encodes and decodes base64 and URLs', () => {
    expect(encodeBase64('Hello, world!')).toBe('SGVsbG8sIHdvcmxkIQ==')
    expect(decodeBase64('SGVsbG8sIHdvcmxkIQ==')).toBe('Hello, world!')
    expect(decodeBase64(encodeBase64('héllo — ok'))).toBe('héllo — ok')
    expect(() => decodeBase64('!!!!')).toThrow()
    expect(encodeUrl('a b&c', 'component')).toBe('a%20b%26c')
    expect(decodeUrl('a%20b%26c')).toBe('a b&c')
    expect(() => decodeUrl('%2')).toThrow()
  })

  it('parses URLs and cURL commands', () => {
    const url = parseUrl('https://user:pass@example.com:8443/path?a=1&b=2#frag')
    expect(url.hostname).toBe('example.com')
    expect(url.port).toBe('8443')
    expect(url.query.length).toBe(2)
    expect(url.hash).toBe('#frag')

    const curl = parseCurl(
      'curl -X POST https://api.example.com/items -H "Content-Type: application/json" -d \'{"a":1}\'',
    )
    expect(curl.method).toBe('POST')
    expect(curl.headers[0].name).toBe('Content-Type')
    expect(curl.data).toBe('{"a":1}')
    expect(curlToJavaScript(curl)).toContain('await fetch')
    expect(curlToPython(curl)).toContain('requests.post')
    expect(curlToPhp(curl)).toContain('curl_setopt_array')
  })

  it('escapes strings', () => {
    expect(escapeText("it's", 'sql')).toBe("it''s")
    expect(unescapeText("it''s", 'sql')).toBe("it's")
    expect(escapeText('a\nb', 'json')).toBe('a\\nb')
    expect(unescapeText('a\\nb', 'json')).toBe('a\nb')
    expect(decodeHtmlEntities('&amp;lt;')).toBe('&lt;')
    expect(encodeHtmlEntities('<a>')).toBe('&lt;a&gt;')
    expect(encodeHtmlEntities('<a>', false)).toBe('&#60;a&#62;')
  })

  it('diffs documents', () => {
    const lines = diffLines(toLines('a\nb\nc'), toLines('a\nx\nc'))
    const stats = diffStats(lines)
    expect(stats.added).toBe(1)
    expect(stats.removed).toBe(1)
    expect(stats.unchanged).toBe(2)
  })

  it('converts number bases', () => {
    const result = convertBases('255', 10)
    expect(result.error).toBeUndefined()
    const hex = result.results.find((r) => r.base === 16)
    expect(hex?.value).toBe('ff')
    const binary = result.results.find((r) => r.base === 2)
    expect(binary?.value).toBe('11111111')
    expect(convertBases('zz', 10).error).toBeDefined()
  })

  it('explains cron expressions', () => {
    const schedule = parseCron('0 9 * * 1-5')
    expect(explainCron(schedule)).toContain('minute 0')
    expect(explainCron(schedule)).toContain('Monday to Friday')
    expect(explainCron(schedule)).toContain('every day')
    expect(explainCron(parseCron('*/5 * * * *'))).toContain('every 5 minutes')
    expect(explainCron(parseCron('0 9 * * *'))).toContain('every day')
    expect(explainCron(parseCron('0 9 * * *'))).toContain('every month')
    const runs = nextRuns(schedule, new Date('2026-12-06T00:00:00Z'), 3)
    expect(runs.length).toBe(3)
    // Schedules are evaluated in the reader's own timezone, the way cron runs
    // on the machine that owns it, so the assertions use local getters. The
    // UTC wall clock therefore shifts with the host timezone.
    for (const run of runs) {
      expect(run.getDay()).toBeGreaterThanOrEqual(1)
      expect(run.getDay()).toBeLessThanOrEqual(5)
      expect(run.getHours()).toBe(9)
      expect(run.getMinutes()).toBe(0)
      expect(run.getSeconds()).toBe(0)
    }
    // The first run is the next weekday morning, never the Sunday the search
    // started on.
    expect(runs[0].getTime()).toBeGreaterThan(new Date('2026-12-06T00:00:00Z').getTime())
    expect(() => parseCron('99 * * * *')).toThrow()
    expect(() => parseCron('* * *')).toThrow()
  })

  it('calculates subnets', () => {
    const info = calculateSubnet('192.168.1.0/24')
    expect(info.network).toBe('192.168.1.0')
    expect(info.broadcast).toBe('192.168.1.255')
    expect(info.firstHost).toBe('192.168.1.1')
    expect(info.lastHost).toBe('192.168.1.254')
    expect(info.usableHosts).toBe(254)
    expect(info.netmask).toBe('255.255.255.0')
    expect(calculateSubnet('10.0.0.5/8').isPrivate).toBe(true)
    expect(() => calculateSubnet('999.0.0.1/24')).toThrow()
  })

  it('calculates chmod modes', () => {
    const info = chmodFromNumeric('755')
    expect(info.symbolic).toBe('rwxr-xr-x')
    expect(info.userLetters).toBe('rwx')
    expect(info.groupLetters).toBe('r-x')
    const setuid = chmodFromNumeric('4755')
    expect(setuid.symbolic).toBe('rwsr-xr-x')
    expect(setuid.userLetters).toBe('rwx')
    const back = chmodFromSymbolic('rwxr-xr-x')
    expect(back.numeric).toBe('755')
    expect(chmodFromSymbolic('rwsr-xr-x').numeric).toBe('4755')
    expect(() => chmodFromNumeric('899')).toThrow()
  })

  it('parses env files', () => {
    const result = parseEnv('# comment\nA=1\nexport B="two words"\nA=2\nbroken\n')
    expect(result.entries.length).toBe(3)
    expect(result.entries[1].value).toBe('two words')
    expect(result.issues.some((i) => i.severity === 'error')).toBe(true)
    expect(result.issues.some((i) => i.message.includes('already set'))).toBe(true)
    expect(formatEnv(result.entries)).toContain('A=2')
  })
})
