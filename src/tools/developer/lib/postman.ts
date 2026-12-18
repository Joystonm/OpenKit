/**
 * OpenAPI to Postman Collection.
 *
 * A Postman collection is a JSON document; this module turns an OpenAPI 3
 * description into one, with a request for every operation, the path
 * parameters filled into the URL and a sample body where the schema allows
 * one to be derived.
 */

import { parseYaml } from './yaml'

export interface PostmanConversion {
  collection: unknown
  error: string | null
  /** A short note about what was and was not converted. */
  notes: string[]
}

interface OpenApiDocument {
  openapi?: string
  swagger?: string
  info?: { title?: string; version?: string; description?: string }
  servers?: { url?: string; description?: string }[]
  paths?: Record<string, Record<string, unknown>>
  components?: { schemas?: Record<string, unknown> }
}

const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']

/** Resolve a `$ref` pointer inside the document, one level deep at a time. */
function resolveRef(document: OpenApiDocument, ref: string): unknown {
  if (!ref.startsWith('#/')) return undefined
  const parts = ref.slice(2).split('/').map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'))
  let current: unknown = document
  for (const part of parts) {
    if (!current || typeof current !== 'object') return undefined
    current = (current as Record<string, unknown>)[part]
  }
  return current
}

/** Follow a chain of `$ref`s to the object it points at. */
function deref(document: OpenApiDocument, value: unknown, depth = 0): unknown {
  if (depth > 6 || !value || typeof value !== 'object') return value
  const record = value as Record<string, unknown>
  if (typeof record.$ref === 'string') {
    return deref(document, resolveRef(document, record.$ref), depth + 1)
  }
  return value
}

/**
 * Build a sample value from a JSON Schema.
 *
 * Only the parts that can be derived without guessing are used: explicit
 * examples first, then `default`, then the shape of the schema.
 */
export function exampleFromSchema(
  document: OpenApiDocument,
  schema: unknown,
  depth = 0,
): unknown {
  if (depth > 6) return null
  const resolved = deref(document, schema)
  if (!resolved || typeof resolved !== 'object') return null
  const record = resolved as Record<string, unknown>

  if (record.example !== undefined) return record.example
  if (record.default !== undefined) return record.default
  if (Array.isArray(record.enum) && record.enum.length > 0) return record.enum[0]

  const type = record.type
  if (type === 'object' || record.properties) {
    const properties = (record.properties ?? {}) as Record<string, unknown>
    const result: Record<string, unknown> = {}
    for (const [name, property] of Object.entries(properties)) {
      result[name] = exampleFromSchema(document, property, depth + 1)
    }
    return result
  }
  if (type === 'array') {
    const items = exampleFromSchema(document, record.items, depth + 1)
    return items === null ? [] : [items]
  }
  if (type === 'integer' || type === 'number') return 0
  if (type === 'boolean') return false
  if (type === 'string') {
    if (record.format === 'date-time') return '2024-01-01T00:00:00Z'
    if (record.format === 'date') return '2024-01-01'
    if (record.format === 'email') return 'user@example.com'
    if (record.format === 'uuid') return '00000000-0000-4000-8000-000000000000'
    return 'string'
  }
  return null
}

/** Split a URL into the pieces Postman stores separately. */
function splitUrl(rawUrl: string): Record<string, unknown> {
  const url: Record<string, unknown> = { raw: rawUrl }
  try {
    const parsed = new URL(rawUrl)
    url.protocol = parsed.protocol.replace(':', '')
    url.host = parsed.host.split('.')
    const segments = parsed.pathname.split('/').filter(Boolean)
    url.path = segments.length > 0 ? segments : undefined
    const query: { key: string; value: string }[] = []
    parsed.searchParams.forEach((value, key) => query.push({ key, value }))
    if (query.length > 0) url.query = query
  } catch {
    // Leave the raw URL alone when it is a template rather than a real URL.
  }
  return url
}

/** Convert an OpenAPI document into a Postman collection. */
export function openApiToPostman(source: string): PostmanConversion {
  const notes: string[] = []
  let parsed: unknown

  const trimmed = source.trim()
  if (trimmed === '') {
    return { collection: null, error: 'The document is empty.', notes }
  }

  if (trimmed.startsWith('{')) {
    try {
      parsed = JSON.parse(trimmed)
    } catch (error) {
      return {
        collection: null,
        error: error instanceof Error ? error.message : 'The document is not valid JSON.',
        notes,
      }
    }
  } else {
    try {
      parsed = parseYaml(trimmed)
    } catch (error) {
      return {
        collection: null,
        error: error instanceof Error ? error.message : 'The document is not valid YAML.',
        notes,
      }
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { collection: null, error: 'The document must be an object.', notes }
  }

  const document = parsed as OpenApiDocument
  if (!document.paths || typeof document.paths !== 'object') {
    return {
      collection: null,
      error: 'The document has no "paths" object, so it is not an OpenAPI description.',
      notes,
    }
  }
  if (!document.openapi && !document.swagger) {
    notes.push('The document does not declare an OpenAPI version.')
  }
  if (document.swagger) {
    notes.push('This looks like a Swagger 2.0 document; only OpenAPI 3 is converted faithfully.')
  }

  const serverUrl = document.servers?.[0]?.url ?? ''
  const baseUrl = serverUrl || '{{baseUrl}}'

  const items: unknown[] = []
  let operationCount = 0

  for (const [path, pathItem] of Object.entries(document.paths)) {
    if (!pathItem || typeof pathItem !== 'object') continue
    const resolvedPathItem = deref(document, pathItem) as Record<string, unknown>
    const sharedParameters = Array.isArray(resolvedPathItem.parameters)
      ? (resolvedPathItem.parameters as unknown[])
      : []

    for (const [method, operation] of Object.entries(resolvedPathItem)) {
      if (!HTTP_METHODS.includes(method.toLowerCase())) continue
      const resolvedOperation = deref(document, operation) as Record<string, unknown>
      if (!resolvedOperation || typeof resolvedOperation !== 'object') continue
      operationCount++

      const parameters = [
        ...sharedParameters,
        ...(Array.isArray(resolvedOperation.parameters) ? (resolvedOperation.parameters as unknown[]) : []),
      ]

      const variables: { key: string; value: string }[] = []
      const query: { key: string; value: string; disabled?: boolean }[] = []
      let finalPath = path

      for (const rawParameter of parameters) {
        const parameter = deref(document, rawParameter) as Record<string, unknown>
        if (!parameter || typeof parameter !== 'object') continue
        const name = typeof parameter.name === 'string' ? parameter.name : ''
        if (!name) continue
        const location = parameter.in
        const example = exampleFromSchema(document, parameter.schema)
        const value = typeof example === 'string' ? example : JSON.stringify(example ?? '')

        if (location === 'path') {
          finalPath = finalPath.replace(`{${name}}`, value)
          variables.push({ key: name, value })
        } else if (location === 'query') {
          query.push({ key: name, value })
        }
      }

      const url = `${baseUrl}${finalPath}`
      const header: { key: string; value: string }[] = []
      if (resolvedOperation.requestBody) {
        const requestBody = deref(document, resolvedOperation.requestBody) as Record<string, unknown>
        const content = (requestBody?.content ?? {}) as Record<string, unknown>
        const jsonSchema = content['application/json']
        if (jsonSchema) {
          header.push({ key: 'Content-Type', value: 'application/json' })
        }
      }
      header.push({ key: 'Accept', value: 'application/json' })

      const requestBody = deref(document, resolvedOperation.requestBody) as
        | Record<string, unknown>
        | undefined
      let body: Record<string, unknown> | undefined
      if (requestBody) {
        const content = (requestBody.content ?? {}) as Record<string, unknown>
        const media = content['application/json'] ?? Object.values(content)[0]
        if (media && typeof media === 'object') {
          const mediaRecord = media as Record<string, unknown>
          const example = mediaRecord.example ?? exampleFromSchema(document, mediaRecord.schema)
          if (example !== undefined && example !== null) {
            body = {
              mode: 'raw',
              raw: JSON.stringify(example, null, 2),
              options: { raw: { language: 'json' } },
            }
          }
        }
      }

      const descriptionParts: string[] = []
      if (typeof resolvedOperation.summary === 'string') {
        descriptionParts.push(resolvedOperation.summary)
      }
      if (typeof resolvedOperation.description === 'string') {
        descriptionParts.push(resolvedOperation.description)
      }

      const urlObject = splitUrl(url)
      if (query.length > 0) {
        urlObject.query = query
        urlObject.raw = `${url}?${query.map((q) => `${q.key}=${q.value}`).join('&')}`
      }
      if (variables.length > 0) {
        urlObject.variable = variables
      }

      items.push({
        name: `${method.toUpperCase()} ${path}`,
        request: {
          method: method.toUpperCase(),
          header,
          ...(body ? { body } : {}),
          url: urlObject,
          ...(descriptionParts.length > 0 ? { description: descriptionParts.join('\n\n') } : {}),
        },
        response: [],
      })
    }
  }

  if (operationCount === 0) {
    return {
      collection: null,
      error: 'The document declares no operations.',
      notes,
    }
  }

  const collection = {
    info: {
      name: document.info?.title ?? 'API collection',
      description:
        document.info?.description ??
        `Converted from an OpenAPI description with ${operationCount} operation(s).`,
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: items,
    variable: [
      {
        key: 'baseUrl',
        value: serverUrl || 'https://api.example.com',
        type: 'string',
      },
    ],
  }

  notes.push(`${operationCount} operation(s) converted into ${items.length} request(s).`)
  if (!serverUrl) {
    notes.push(
      'The document declares no server URL, so the requests use the {{baseUrl}} collection variable.',
    )
  }

  return { collection, error: null, notes }
}

/** Serialise a collection to the JSON Postman expects on import. */
export function collectionToJson(collection: unknown): string {
  return JSON.stringify(collection, null, 2)
}
