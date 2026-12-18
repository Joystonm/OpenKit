import { describe, expect, it } from 'vitest'
import {
  buildOpenApi,
  escapeHtml,
  parseEndpointLines,
  renderOpenApiHtml,
  summarizeOpenApi,
  validateOpenApi,
} from './openapi'

const VALID = {
  openapi: '3.1.0',
  info: { title: 'Shop API', version: '2.0.0', description: 'Everything about the shop.' },
  servers: [{ url: 'https://api.example.com' }],
  tags: [{ name: 'orders' }],
  paths: {
    '/orders': {
      get: {
        operationId: 'listOrders',
        summary: 'List the orders',
        tags: ['orders'],
        parameters: [{ name: 'limit', in: 'query', schema: { type: 'integer' } }],
        responses: { '200': { description: 'A list of orders.' } },
      },
    },
    '/orders/{id}': {
      get: {
        operationId: 'getOrder',
        summary: 'Fetch one order',
        tags: ['orders'],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'One order.' }, '404': { description: 'Gone.' } },
      },
    },
  },
  components: {
    schemas: {
      Order: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'The order id.' },
          total: { type: 'number' },
        },
      },
    },
  },
}

describe('validateOpenApi', () => {
  it('accepts a well-formed document', () => {
    expect(validateOpenApi(VALID)).toEqual([])
  })

  it('rejects something that is not an object', () => {
    const issues = validateOpenApi('not a document')

    expect(issues.length).toBe(1)
    expect(issues[0].severity).toBe('error')
  })

  it('reports a missing openapi version', () => {
    const issues = validateOpenApi({ info: { title: 'x', version: '1' } })

    expect(issues.some((issue) => issue.path === 'openapi')).toBe(true)
  })

  it('reports an unsupported version', () => {
    const issues = validateOpenApi({ openapi: '2.0', info: { title: 'x', version: '1' } })

    expect(issues.some((issue) => issue.message.includes('3.x'))).toBe(true)
  })

  it('reports a missing title and version', () => {
    const issues = validateOpenApi({ openapi: '3.1.0', info: {} })
    const paths = issues.map((issue) => issue.path)

    expect(paths).toContain('info.title')
    expect(paths).toContain('info.version')
  })

  it('reports an operation with no responses', () => {
    const issues = validateOpenApi({
      openapi: '3.1.0',
      info: { title: 'x', version: '1' },
      paths: { '/a': { get: { operationId: 'a' } } },
    })

    expect(issues.some((issue) => issue.path === 'paths./a.get.responses')).toBe(true)
  })

  it('reports a duplicated operationId', () => {
    const issues = validateOpenApi({
      openapi: '3.1.0',
      info: { title: 'x', version: '1' },
      paths: {
        '/a': { get: { operationId: 'same', responses: { '200': { description: 'ok' } } } },
        '/b': { get: { operationId: 'same', responses: { '200': { description: 'ok' } } } },
      },
    })

    expect(issues.some((issue) => issue.message.includes('already used'))).toBe(true)
  })

  it('reports a path parameter that is not declared', () => {
    const issues = validateOpenApi({
      openapi: '3.1.0',
      info: { title: 'x', version: '1' },
      paths: { '/a/{id}': { get: { responses: { '200': { description: 'ok' } } } } },
    })

    expect(issues.some((issue) => issue.message.includes('{id}'))).toBe(true)
  })

  it('reports a path parameter that is not required', () => {
    const issues = validateOpenApi({
      openapi: '3.1.0',
      info: { title: 'x', version: '1' },
      paths: {
        '/a/{id}': {
          get: {
            responses: { '200': { description: 'ok' } },
            parameters: [{ name: 'id', in: 'path', schema: { type: 'string' } }],
          },
        },
      },
    })

    expect(issues.some((issue) => issue.path.includes('required'))).toBe(true)
  })

  it('reports an unknown field inside a path item', () => {
    const issues = validateOpenApi({
      openapi: '3.1.0',
      info: { title: 'x', version: '1' },
      paths: { '/a': { fetch: { responses: {} } } },
    })

    expect(issues.some((issue) => issue.message.includes('not an HTTP method'))).toBe(true)
  })
})

describe('summarizeOpenApi', () => {
  it('reads the title, version and servers', () => {
    const summary = summarizeOpenApi(VALID)

    expect(summary.title).toBe('Shop API')
    expect(summary.apiVersion).toBe('2.0.0')
    expect(summary.servers).toEqual(['https://api.example.com'])
  })

  it('lists every operation', () => {
    const summary = summarizeOpenApi(VALID)

    expect(summary.operationCount).toBe(2)
    expect(summary.operations.map((operation) => operation.path)).toEqual([
      '/orders',
      '/orders/{id}',
    ])
  })

  it('reads the parameters of an operation', () => {
    const summary = summarizeOpenApi(VALID)
    const operation = summary.operations[1]

    expect(operation.parameters).toHaveLength(1)
    expect(operation.parameters[0]).toMatchObject({ name: 'id', in: 'path', required: true })
  })

  it('reads the responses of an operation', () => {
    const summary = summarizeOpenApi(VALID)

    expect(summary.operations[1].responses).toHaveLength(2)
  })

  it('reads the schemas', () => {
    const summary = summarizeOpenApi(VALID)

    expect(summary.schemas).toHaveLength(1)
    expect(summary.schemas[0].name).toBe('Order')
    expect(summary.schemas[0].properties).toHaveLength(2)
  })
})

describe('buildOpenApi', () => {
  it('builds a document with one path per endpoint', () => {
    const document = buildOpenApi({
      title: 'Demo',
      version: '1.0.0',
      description: '',
      serverUrl: 'https://example.com',
      endpoints: [
        { method: 'GET', path: '/users', summary: 'List users', description: '', tag: 'users' },
        { method: 'POST', path: '/users', summary: 'Create a user', description: '', tag: 'users' },
      ],
    })

    expect(document.openapi).toBe('3.1.0')
    const paths = document.paths as Record<string, Record<string, unknown>>
    expect(Object.keys(paths)).toEqual(['/users'])
    expect(Object.keys(paths['/users'])).toEqual(['get', 'post'])
  })

  it('adds a path parameter for every placeholder', () => {
    const document = buildOpenApi({
      title: 'Demo',
      version: '1.0.0',
      description: '',
      serverUrl: '',
      endpoints: [
        { method: 'GET', path: '/users/{id}', summary: '', description: '', tag: '' },
      ],
    })
    const paths = document.paths as Record<string, Record<string, Record<string, unknown>>>
    const operation = paths['/users/{id}'].get

    expect(operation.parameters).toHaveLength(1)
  })

  it('adds a leading slash to a path that lacks one', () => {
    const document = buildOpenApi({
      title: 'Demo',
      version: '1.0.0',
      description: '',
      serverUrl: '',
      endpoints: [{ method: 'GET', path: 'health', summary: '', description: '', tag: '' }],
    })

    expect(Object.keys(document.paths as Record<string, unknown>)).toEqual(['/health'])
  })
})

describe('parseEndpointLines', () => {
  it('reads method, path, summary and tag', () => {
    const endpoints = parseEndpointLines('GET /users | List users | users')

    expect(endpoints).toEqual([
      { method: 'GET', path: '/users', summary: 'List users', description: '', tag: 'users' },
    ])
  })

  it('skips blank lines and comments', () => {
    expect(parseEndpointLines('\n# a note\n\n')).toEqual([])
  })

  it('skips a line with no path', () => {
    expect(parseEndpointLines('GET')).toEqual([])
  })
})

describe('renderOpenApiHtml', () => {
  it('produces a complete html document', () => {
    const html = renderOpenApiHtml(summarizeOpenApi(VALID))

    expect(html.startsWith('<!doctype html>')).toBe(true)
    expect(html).toContain('</html>')
    expect(html).toContain('Shop API')
    expect(html).toContain('/orders/{id}')
  })

  it('lists the schemas', () => {
    const html = renderOpenApiHtml(summarizeOpenApi(VALID))

    expect(html).toContain('Schemas')
    expect(html).toContain('Order')
  })

  it('escapes text that would break the markup', () => {
    const html = renderOpenApiHtml(
      summarizeOpenApi({
        openapi: '3.1.0',
        info: { title: '<script>alert(1)</script>', version: '1' },
        paths: {},
      }),
    )

    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;')
  })
})

describe('escapeHtml', () => {
  it('escapes the dangerous characters', () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;',
    )
  })
})
