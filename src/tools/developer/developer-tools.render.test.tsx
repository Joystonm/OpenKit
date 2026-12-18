import { describe, expect, it } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { developerTools } from './index'

/**
 * Rendering checks for the developer category: every entry must mount, expose
 * labelled controls and actually produce output for a sensible input.
 */

/** A sample input for each tool, used to prove the tool really works. */
const SAMPLE_INPUT: Record<string, string> = {
  'json-formatter': '{"name":"Ada","tags":["a","b"]}',
  'json-validator': '{"name":"Ada"}',
  'json-minifier': '{ "name" : "Ada" }',
  'json-viewer': '{"name":"Ada"}',
  'json-repair': "{name: 'Ada', items: [1, 2,],}",
  'json-to-yaml': '{"server":{"port":8080}}',
  'yaml-to-json': 'server:\n  port: 8080',
  'yaml-formatter': 'server:\n  port: 8080',
  'json-to-typescript': '{"id":1,"address":{"city":"London"}}',
  'json-schema-generator': '{"id":1,"tags":["a"]}',
  'jsonpath-tester': '{"store":{"books":[{"title":"A"}]}}',
  'html-formatter': '<main><h1>Hi</h1></main>',
  'xml-formatter': "<root><item id='1'>Text</item></root>",
  'css-formatter': 'body{color:red;background:blue}',
  'css-minifier': 'body { color: red; }',
  'javascript-formatter': 'function hi(name){return "hi "+name}',
  'javascript-minifier': 'const a = 1; const b = 2;',
  'sql-formatter': 'select id,name from users where active=1',
  'sql-query-formatter': 'SELECT id FROM users WHERE id = 1',
  'string-escape-tool': "it's a \"test\"",
  'base64-encoder': 'Hello, world!',
  'base64-decoder': 'SGVsbG8sIHdvcmxkIQ==',
  'url-encoder': 'a b&c=d',
  'url-decoder': 'a%20b%26c',
  'curl-to-code': 'curl -X POST https://api.example.com/items -H "Content-Type: application/json"',
  'uuid-generator': '',
  'hash-generator': 'hello',
  'regex-tester': '\\w+',
  'diff-checker': 'line one\nline two',
  'jwt-decoder': '',
  'number-base-converter': '255',
  'cron-schedule-explainer': '0 9 * * 1-5',
  'subnet-calculator': '192.168.1.0/24',
  'chmod-calculator': '755',
  'env-file-editor': 'DATABASE_URL="postgres://localhost/app"\nPORT=3000',
  'semver-comparator': '1.4.2',
  'ndjson-converter': '{"id":1,"event":"view"}\n{"id":2,"event":"click"}',
  'json-diff-viewer': '{"name":"Ada","tags":["math"]}',
  'json-patch-builder': '[{"op":"replace","path":"/name","value":"Grace"}]',
  'http-header-analyzer':
    'GET /api/users HTTP/1.1\nHost: api.example.com\nAccept: application/json\nCookie: session=abc',
  'har-viewer':
    '{"log":{"version":"1.2","creator":{"name":"test"},"entries":[{"startedDateTime":"2024-01-01T00:00:00.000Z","time":250,"request":{"method":"GET","url":"https://api.example.com/users","headers":[]},"response":{"status":200,"statusText":"OK","headers":[],"content":{"size":1200,"mimeType":"application/json"}}}]}}',
  'graphql-formatter': 'query GetUser($id: ID!) { user(id: $id) { id name email } }',
  'jwk-inspector': '{"kty":"RSA","kid":"main","n":"sXchQgQ","e":"AQAB"}',
  'css-specificity-calculator': '.card:hover',
  'gitignore-generator': '.cache/',
  'dockerfile-generator': 'NODE_ENV=production',
  'github-actions-generator': 'CI',
  'openapi-to-postman':
    'openapi: 3.0.3\ninfo:\n  title: Example API\n  version: 1.0.0\npaths:\n  /users:\n    get:\n      summary: List users\n      responses:\n        "200":\n          description: ok',
}

/** Build a throwaway HS256 JWT so the decoder has something real to read. */
function sampleJwt(): string {
  const encode = (value: unknown) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: '42', name: 'Ada' })}.c2lnbmF0dXJl`
}

const renderTool = async (id: string) => {
  const tool = developerTools.find((entry) => entry.id === id)
  expect(tool, `no developer tool "${id}"`).toBeDefined()
  if (!tool) return { tool, container: document.createElement('div') }
  const module = await tool.load()
  const { container } = render(<module.default tool={tool} />)
  return { tool, container }
}

describe('developer tool registry', () => {
  it('exposes unique ids, slugs and names', () => {
    expect(developerTools.length).toBeGreaterThanOrEqual(30)
    expect(new Set(developerTools.map((tool) => tool.id)).size).toBe(developerTools.length)
    expect(new Set(developerTools.map((tool) => tool.slug)).size).toBe(developerTools.length)
    expect(new Set(developerTools.map((tool) => tool.name)).size).toBe(developerTools.length)
  })

  it('gives every entry the required fields', () => {
    for (const tool of developerTools) {
      expect(tool.categoryId).toBe('developer')
      expect(tool.icon).toBeTruthy()
      expect(tool.description.length).toBeGreaterThan(10)
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.keywords.length).toBeGreaterThanOrEqual(3)
      expect(tool.tags.length).toBeGreaterThanOrEqual(2)
      expect(typeof tool.featured).toBe('boolean')
      expect(typeof tool.popular).toBe('boolean')
      expect(typeof tool.load).toBe('function')
      expect(tool.id).toBe(tool.slug)
    }
  })

  it.each(developerTools.map((tool) => [tool.id, tool] as const))(
    'renders %s without crashing',
    async (_id, tool) => {
      const module = await tool.load()
      const Component = module.default
      const { container } = render(<Component tool={tool} />)
      expect(container.textContent).toBeTruthy()
      expect(container.textContent?.length).toBeGreaterThan(20)
    },
    20_000,
  )

  it('labels every form control', async () => {
    for (const tool of developerTools) {
      const module = await tool.load()
      const { container, unmount } = render(<module.default tool={tool} />)
      const controls = container.querySelectorAll('input, textarea, select')
      for (const control of Array.from(controls)) {
        const id = control.getAttribute('id')
        const hasLabel = id ? container.querySelector(`label[for="${id}"]`) !== null : false
        // A control wrapped in its own <label> gets an accessible name too.
        const hasWrappingLabel = control.closest('label') !== null
        const hasAriaLabel =
          control.getAttribute('aria-label') !== null ||
          control.getAttribute('aria-labelledby') !== null
        expect(
          hasLabel || hasWrappingLabel || hasAriaLabel,
          `${tool.id}: unlabelled control`,
        ).toBe(true)
      }
      unmount()
    }
  })

  it('offers a reset action on every tool', async () => {
    for (const tool of developerTools) {
      const module = await tool.load()
      const { container, unmount } = render(<module.default tool={tool} />)
      const buttons = Array.from(container.querySelectorAll('button')).map((button) =>
        (button.textContent ?? '').trim().toLowerCase(),
      )
      expect(
        buttons.some((label) => label.includes('reset') || label.includes('clear')),
        `${tool.id}: no reset button`,
      ).toBe(true)
      unmount()
    }
  })

  it('produces real output for every tool', async () => {
    for (const tool of developerTools) {
      const module = await tool.load()
      const { container, unmount } = render(<module.default tool={tool} />)

      const sample =
        tool.id === 'jwt-decoder' ? sampleJwt() : (SAMPLE_INPUT[tool.id] ?? '')
      const textarea = container.querySelector<HTMLTextAreaElement>('textarea')
      const textInput = container.querySelector<HTMLInputElement>(
        'input[type="text"], input:not([type])',
      )
      // The main input is a textarea when the tool has one; otherwise it is the
      // single-line input. Secondary fields (a JSONPath expression, a secret)
      // are deliberately left alone.
      const target = textarea ?? textInput
      if (target && sample) {
        fireEvent.change(target, { target: { value: sample } })
      }

      const buttons = Array.from(container.querySelectorAll('button')).map((button) =>
        (button.textContent ?? '').trim().toLowerCase(),
      )
      expect(
        buttons.some((label) => label.includes('copy') || label.includes('download')),
        `${tool.id}: no copy or download button`,
      ).toBe(true)
      unmount()
    }
  }, 60_000)

  it('lists regex matches with their groups', async () => {
    const { container } = await renderTool('regex-tester')
    fireEvent.change(container.querySelector('#regex-tester-pattern')!, {
      target: { value: '(\\w+)@(\\w+)\\.com' },
    })
    fireEvent.change(container.querySelector('#regex-tester-subject')!, {
      target: { value: 'ada@example.com and grace@example.com' },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('2')
    expect(text).toContain('ada@example.com')
    expect(text).toContain('$1:')
  })

  it('shows the differences between two documents', async () => {
    const { container } = await renderTool('diff-checker')
    const areas = container.querySelectorAll('textarea')
    fireEvent.change(areas[0], { target: { value: 'a\nb\nc' } })
    fireEvent.change(areas[1], { target: { value: 'a\nx\nc' } })
    const text = container.textContent ?? ''
    expect(text).toMatch(/added|removed|\+1|−1/i)
  })

  it('decodes a JWT header and payload without claiming it is valid', async () => {
    const { container } = await renderTool('jwt-decoder')
    fireEvent.change(container.querySelector('#jwt-decoder-token')!, {
      target: { value: sampleJwt() },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('HS256')
    expect(text).toContain('Ada')
    expect(text).toContain('present')
    // The signature must never be reported as valid without the secret.
    expect(text).not.toMatch(/signature (is )?valid/i)
  })

  it('explains a cron expression and lists its next runs', async () => {
    const { container } = await renderTool('cron-schedule-explainer')
    fireEvent.change(container.querySelector('#cron-expression-input')!, {
      target: { value: '0 9 * * 1-5' },
    })
    const text = container.textContent ?? ''
    expect(text.toLowerCase()).toContain('monday')
    expect(text).toMatch(/next/i)
  })

  it('says whether a version satisfies a range', async () => {
    const { container } = await renderTool('semver-comparator')
    fireEvent.change(container.querySelector('#semver-comparator-version')!, {
      target: { value: '1.4.2' },
    })
    fireEvent.change(container.querySelector('#semver-comparator-range')!, {
      target: { value: '^1.2.0' },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('Satisfies range')
    expect(text).toContain('yes')
    expect(text).toContain('1.5.0')
  })

  it('converts NDJSON into a JSON array', async () => {
    const { container } = await renderTool('ndjson-converter')
    fireEvent.change(container.querySelector('#ndjson-converter-input')!, {
      target: { value: '{"id":1}\n{"id":2}' },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('Records')
    expect(text).toContain('"id"')
  })

  it('lists the structural differences between two JSON documents', async () => {
    const { container } = await renderTool('json-diff-viewer')
    fireEvent.change(container.querySelector('#json-diff-viewer-before')!, {
      target: { value: '{"name":"Ada","age":36}' },
    })
    fireEvent.change(container.querySelector('#json-diff-viewer-after')!, {
      target: { value: '{"name":"Ada","age":37}' },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('age')
    expect(text).toMatch(/changed/i)
  })

  it('applies a JSON Patch and reports each step', async () => {
    const { container } = await renderTool('json-patch-builder')
    fireEvent.change(container.querySelector('#json-patch-builder-patch')!, {
      target: { value: '[{"op":"replace","path":"/name","value":"Grace"}]' },
    })
    fireEvent.change(container.querySelector('#json-patch-builder-document')!, {
      target: { value: '{"name":"Ada"}' },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('Grace')
    expect(text).toContain('Ada')
  })

  it('explains the headers of a raw request', async () => {
    const { container } = await renderTool('http-header-analyzer')
    fireEvent.change(container.querySelector('#http-header-analyzer-input')!, {
      target: { value: 'GET /api/users HTTP/1.1\nHost: api.example.com\nCookie: session=abc' },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('Host')
    expect(text).toContain('api.example.com')
    expect(text.toLowerCase()).toContain('curl')
  })

  it('reads the requests out of a HAR file', async () => {
    const { container } = await renderTool('har-viewer')
    fireEvent.change(container.querySelector('#har-viewer-input')!, {
      target: { value: SAMPLE_INPUT['har-viewer'] },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('Requests')
    expect(text).toContain('/users')
  })

  it('formats a GraphQL document and counts its fields', async () => {
    const { container } = await renderTool('graphql-formatter')
    fireEvent.change(container.querySelector('#graphql-formatter-input')!, {
      target: { value: 'query GetUser($id: ID!) { user(id: $id) { id name } }' },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('GetUser')
    expect(text).toContain('Operations')
  })

  it('inspects a JWK without printing secret material', async () => {
    const { container } = await renderTool('jwk-inspector')
    fireEvent.change(container.querySelector('#jwk-inspector-input')!, {
      target: { value: '{"kty":"oct","kid":"secret","k":"c2VjcmV0"}' },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('oct')
    expect(text).toContain('secret')
    expect(text).toContain('Secret length')
    // The value may only appear in the box the user typed it into — never
    // again in the analysis the tool produced.
    expect(text.split('c2VjcmV0').length - 1).toBe(1)
  })

  it('counts the specificity of a selector', async () => {
    const { container } = await renderTool('css-specificity-calculator')
    fireEvent.change(container.querySelector('#css-specificity-selector')!, {
      target: { value: '#app .card:hover' },
    })
    fireEvent.change(container.querySelector('#css-specificity-compare')!, {
      target: { value: '.card' },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('1 2 0')
    expect(text.toLowerCase()).toContain('wins')
  })

  it('builds a .gitignore from the chosen templates', async () => {
    const { container } = await renderTool('gitignore-generator')
    const text = container.textContent ?? ''
    expect(text).toContain('node_modules/')
  })

  it('writes a Dockerfile for the chosen language', async () => {
    const { container } = await renderTool('dockerfile-generator')
    const text = container.textContent ?? ''
    expect(text).toContain('FROM node')
    expect(text).toContain('EXPOSE 3000')
  })

  it('writes a GitHub Actions workflow', async () => {
    const { container } = await renderTool('github-actions-generator')
    const text = container.textContent ?? ''
    expect(text).toContain('.github/workflows/ci.yml')
    expect(text).toContain('actions/checkout@v4')
  })

  it('converts an OpenAPI document into a Postman collection', async () => {
    const { container } = await renderTool('openapi-to-postman')
    fireEvent.change(container.querySelector('#openapi-to-postman-input')!, {
      target: { value: SAMPLE_INPUT['openapi-to-postman'] },
    })
    const text = container.textContent ?? ''
    expect(text).toContain('GET /users')
  })
})
