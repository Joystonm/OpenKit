import { describe, expect, it } from 'vitest'

import { openApiToPostman } from './postman'

const OPENAPI = {
  openapi: '3.0.3',
  info: { title: 'Example API', version: '1.0.0' },
  servers: [{ url: 'https://api.example.com' }],
  paths: {
    '/users': {
      get: {
        summary: 'List users',
        parameters: [
          { name: 'limit', in: 'query', schema: { type: 'integer', example: 10 } },
        ],
        responses: { '200': { description: 'ok' } },
      },
      post: {
        summary: 'Create a user',
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  age: { type: 'integer' },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'created' } },
      },
    },
    '/users/{id}': {
      get: {
        summary: 'Fetch a user',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'ok' } },
      },
    },
  },
}

describe('OpenAPI to Postman', () => {
  it('converts every operation', () => {
    const result = openApiToPostman(JSON.stringify(OPENAPI))
    expect(result.error).toBeNull()
    const collection = result.collection as { item: { name: string }[] }
    expect(collection.item).toHaveLength(3)
    expect(collection.item.map((item) => item.name)).toContain('GET /users')
  })

  it('uses the server URL as the base', () => {
    const result = openApiToPostman(JSON.stringify(OPENAPI))
    const collection = result.collection as { variable: { key: string; value: string }[] }
    expect(collection.variable[0]).toEqual({
      key: 'baseUrl',
      value: 'https://api.example.com',
      type: 'string',
    })
  })

  it('fills a path parameter into the URL', () => {
    const result = openApiToPostman(JSON.stringify(OPENAPI))
    const collection = result.collection as {
      item: { name: string; request: { url: { raw: string } } }[]
    }
    const item = collection.item.find((entry) => entry.name === 'GET /users/{id}')
    expect(item?.request.url.raw).toBe('https://api.example.com/users/string')
  })

  it('adds a query parameter', () => {
    const result = openApiToPostman(JSON.stringify(OPENAPI))
    const collection = result.collection as {
      item: { name: string; request: { url: { query?: { key: string; value: string }[] } } }[]
    }
    const item = collection.item.find((entry) => entry.name === 'GET /users')
    expect(item?.request.url.query?.[0]).toEqual({ key: 'limit', value: '10' })
  })

  it('builds a sample request body from the schema', () => {
    const result = openApiToPostman(JSON.stringify(OPENAPI))
    const collection = result.collection as {
      item: { name: string; request: { body?: { raw: string } } }[]
    }
    const item = collection.item.find((entry) => entry.name === 'POST /users')
    expect(JSON.parse(item!.request.body!.raw)).toEqual({ name: 'string', age: 0 })
  })

  it('reads a YAML document', () => {
    const yaml = [
      'openapi: 3.0.3',
      'info:',
      '  title: Example API',
      '  version: 1.0.0',
      'paths:',
      '  /ping:',
      '    get:',
      '      summary: Ping',
      '      responses:',
      "        '200':",
      '          description: ok',
    ].join('\n')
    const result = openApiToPostman(yaml)
    expect(result.error).toBeNull()
    const collection = result.collection as { item: { name: string }[] }
    expect(collection.item[0].name).toBe('GET /ping')
  })

  it('reports a document with no paths', () => {
    const result = openApiToPostman(JSON.stringify({ openapi: '3.0.0', info: {} }))
    expect(result.error).toContain('paths')
  })

  it('reports invalid JSON', () => {
    expect(openApiToPostman('{ not json').error).toBeTruthy()
  })

  it('reports an empty document', () => {
    expect(openApiToPostman('   ').error).toBe('The document is empty.')
  })
})
