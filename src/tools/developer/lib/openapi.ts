/**
 * Read, check and document an OpenAPI 3.x description.
 *
 * Everything here works on plain JavaScript values, so it runs in the browser
 * with no service involved. The checker reports what it can see — it is a
 * linter for the parts of the specification that matter most, not a complete
 * conformance suite.
 */

/** A problem found in the document. */
export interface OpenApiIssue {
  severity: 'error' | 'warning'
  /** Where in the document the problem is, e.g. `paths./users.get`. */
  path: string
  message: string
}

/** One operation (a path plus a method). */
export interface OpenApiOperation {
  path: string
  method: string
  summary: string
  description: string
  tags: string[]
  parameters: Array<{
    name: string
    in: string
    required: boolean
    description: string
    type: string
  }>
  requestBody: { description: string; contentTypes: string[] } | null
  responses: Array<{ status: string; description: string }>
}

/** A schema from `components.schemas`. */
export interface OpenApiSchema {
  name: string
  type: string
  properties: Array<{ name: string; type: string; description: string }>
}

/** Everything the UI needs to show about a document. */
export interface OpenApiSummary {
  version: string
  title: string
  apiVersion: string
  description: string
  servers: string[]
  tags: string[]
  operations: OpenApiOperation[]
  schemas: OpenApiSchema[]
  issues: OpenApiIssue[]
  operationCount: number
}

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace']

const PATH_ITEM_KEYS = new Set([
  'summary',
  'description',
  'servers',
  'parameters',
  '$ref',
])

const PARAMETER_LOCATIONS = new Set(['query', 'header', 'path', 'cookie'])

/* ------------------------------------------------------------ helpers --- */

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** The `type` of a schema, taking `$ref` and arrays into account. */
function schemaType(schema: unknown): string {
  if (!isObject(schema)) return ''
  if (typeof schema.type === 'string') {
    if (schema.type === 'array') {
      const items = schema.items
      return `array of ${schemaType(items) || 'any'}`
    }
    return schema.type
  }
  if (typeof schema.$ref === 'string') return schema.$ref.split('/').pop() ?? '$ref'
  if (Array.isArray(schema.oneOf)) return 'oneOf'
  if (Array.isArray(schema.anyOf)) return 'anyOf'
  if (Array.isArray(schema.allOf)) return 'allOf'
  if (schema.properties) return 'object'
  return ''
}

/** Escape text for safe inclusion in HTML. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/* ---------------------------------------------------------- validation --- */

/**
 * Check a document against the parts of OpenAPI 3.x this tool understands.
 *
 * Errors mean the document is wrong. Warnings mean it is valid but probably
 * not what was intended.
 */
export function validateOpenApi(doc: unknown): OpenApiIssue[] {
  const issues: OpenApiIssue[] = []
  const add = (severity: OpenApiIssue['severity'], path: string, message: string) =>
    issues.push({ severity, path, message })

  if (!isObject(doc)) {
    add('error', '', 'The document is not an object, so it cannot be an OpenAPI description.')
    return issues
  }

  const version = doc.openapi
  if (version === undefined) {
    add('error', 'openapi', 'The document has no "openapi" version field.')
  } else if (typeof version !== 'string') {
    add('error', 'openapi', 'The "openapi" version field must be a string.')
  } else if (!/^3\.\d+(\.\d+)?/.test(version)) {
    add('error', 'openapi', `Only OpenAPI 3.x is supported — this document says "${version}".`)
  }

  const info = doc.info
  if (info === undefined) {
    add('error', 'info', 'The document has no "info" section.')
  } else if (!isObject(info)) {
    add('error', 'info', 'The "info" section must be an object.')
  } else {
    if (!asString(info.title).trim()) {
      add('error', 'info.title', 'The API has no title.')
    }
    if (!asString(info.version).trim()) {
      add('error', 'info.version', 'The API has no version.')
    }
  }

  const paths = doc.paths
  if (paths === undefined) {
    add('warning', 'paths', 'The document has no "paths" section, so it describes no endpoints.')
  } else if (!isObject(paths)) {
    add('error', 'paths', 'The "paths" section must be an object.')
  } else {
    const seenOperationIds = new Map<string, string>()
    const declaredTags = Array.isArray(doc.tags)
      ? doc.tags
          .map((tag) => (isObject(tag) ? asString(tag.name) : ''))
          .filter((name) => name !== '')
      : []

    for (const [path, item] of Object.entries(paths)) {
      const pathKey = `paths.${path}`
      if (!path.startsWith('/')) {
        add('warning', pathKey, 'A path should start with a slash.')
      }
      if (!isObject(item)) {
        add('error', pathKey, 'A path entry must be an object.')
        continue
      }

      const templated = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1])

      for (const [key, value] of Object.entries(item)) {
        if (!HTTP_METHODS.includes(key.toLowerCase())) {
          if (!PATH_ITEM_KEYS.has(key)) {
            add('error', `${pathKey}.${key}`, `"${key}" is not an HTTP method or a path-item field.`)
          }
          continue
        }
        const method = key.toLowerCase()
        const opKey = `${pathKey}.${method}`

        if (!isObject(value)) {
          add('error', opKey, 'An operation must be an object.')
          continue
        }
        const operation = value

        if (operation.responses === undefined) {
          add('error', `${opKey}.responses`, 'An operation must declare its responses.')
        } else if (!isObject(operation.responses)) {
          add('error', `${opKey}.responses`, 'The "responses" field must be an object.')
        } else {
          for (const status of Object.keys(operation.responses)) {
            if (!/^[1-5]\d{2}$/.test(status) && status !== 'default') {
              add('warning', `${opKey}.responses.${status}`, `"${status}" is not a status code.`)
            }
          }
          if (Object.keys(operation.responses).length === 0) {
            add('warning', `${opKey}.responses`, 'The operation lists no responses.')
          }
        }

        const operationId = asString(operation.operationId)
        if (!operationId) {
          add('warning', `${opKey}.operationId`, 'The operation has no operationId.')
        } else if (seenOperationIds.has(operationId)) {
          add(
            'error',
            `${opKey}.operationId`,
            `The operationId "${operationId}" is already used by ${seenOperationIds.get(operationId)}.`,
          )
        } else {
          seenOperationIds.set(operationId, opKey)
        }

        if (operation.tags !== undefined && !Array.isArray(operation.tags)) {
          add('error', `${opKey}.tags`, 'The "tags" field must be an array.')
        } else if (Array.isArray(operation.tags)) {
          for (const tag of operation.tags) {
            if (typeof tag !== 'string') {
              add('error', `${opKey}.tags`, 'Every tag must be a string.')
            } else if (declaredTags.length > 0 && !declaredTags.includes(tag)) {
              add('warning', `${opKey}.tags`, `The tag "${tag}" is not declared at the top level.`)
            }
          }
        }

        const parameters = Array.isArray(operation.parameters) ? operation.parameters : []
        const declaredPathParams = new Set<string>()
        for (const [index, parameter] of parameters.entries()) {
          const paramKey = `${opKey}.parameters[${index}]`
          if (!isObject(parameter)) {
            add('error', paramKey, 'A parameter must be an object.')
            continue
          }
          const name = asString(parameter.name)
          if (!name) {
            add('error', `${paramKey}.name`, 'A parameter must have a name.')
          }
          const location = asString(parameter.in)
          if (!location) {
            add('error', `${paramKey}.in`, 'A parameter must say where it goes ("in").')
          } else if (!PARAMETER_LOCATIONS.has(location)) {
            add('error', `${paramKey}.in`, `"${location}" is not a valid parameter location.`)
          }
          if (location === 'path') {
            if (!name) continue
            declaredPathParams.add(name)
            if (parameter.required !== true) {
              add('error', `${paramKey}.required`, 'A path parameter must be required.')
            }
          }
        }
        for (const name of templated) {
          if (!declaredPathParams.has(name)) {
            add('warning', opKey, `The path uses "{${name}}" but no such parameter is declared.`)
          }
        }

        if (operation.requestBody !== undefined && isObject(operation.requestBody)) {
          if (operation.requestBody.content === undefined) {
            add('warning', `${opKey}.requestBody`, 'The request body has no "content".')
          }
        }
      }
    }
  }

  const components = doc.components
  if (components !== undefined && isObject(components)) {
    const schemas = components.schemas
    if (schemas !== undefined && isObject(schemas)) {
      for (const [name, schema] of Object.entries(schemas)) {
        if (!isObject(schema)) {
          add('error', `components.schemas.${name}`, 'A schema must be an object.')
          continue
        }
        const hasContent =
          typeof schema.type === 'string' ||
          schema.properties !== undefined ||
          schema.$ref !== undefined ||
          schema.oneOf !== undefined ||
          schema.anyOf !== undefined ||
          schema.allOf !== undefined
        if (!hasContent) {
          add('warning', `components.schemas.${name}`, 'The schema says nothing about its shape.')
        }
      }
    }
  }

  return issues
}

/* ---------------------------------------------------------- summarising --- */

/** Read everything worth showing out of a document. */
export function summarizeOpenApi(doc: unknown): OpenApiSummary {
  const issues = validateOpenApi(doc)
  const source = isObject(doc) ? doc : {}

  const info = isObject(source.info) ? source.info : {}
  const paths = isObject(source.paths) ? source.paths : {}

  const operations: OpenApiOperation[] = []
  for (const [path, item] of Object.entries(paths)) {
    if (!isObject(item)) continue
    for (const [key, value] of Object.entries(item)) {
      if (!HTTP_METHODS.includes(key.toLowerCase())) continue
      if (!isObject(value)) continue
      const operation = value

      const parameters = (Array.isArray(operation.parameters) ? operation.parameters : [])
        .filter(isObject)
        .map((parameter) => ({
          name: asString(parameter.name),
          in: asString(parameter.in),
          required: parameter.required === true,
          description: asString(parameter.description),
          type:
            parameter.schema !== undefined
              ? schemaType(parameter.schema)
              : asString(parameter.type),
        }))

      const requestBody = isObject(operation.requestBody)
        ? {
            description: asString(operation.requestBody.description),
            contentTypes:
              isObject(operation.requestBody.content)
                ? Object.keys(operation.requestBody.content)
                : [],
          }
        : null

      const responses = isObject(operation.responses)
        ? Object.entries(operation.responses).map(([status, response]) => ({
            status,
            description: isObject(response) ? asString(response.description) : '',
          }))
        : []

      operations.push({
        path,
        method: key.toLowerCase(),
        summary: asString(operation.summary),
        description: asString(operation.description),
        tags: Array.isArray(operation.tags)
          ? operation.tags.filter((tag): tag is string => typeof tag === 'string')
          : [],
        parameters,
        requestBody,
        responses,
      })
    }
  }

  const schemas: OpenApiSchema[] = []
  const components = isObject(source.components) ? source.components : {}
  if (isObject(components.schemas)) {
    for (const [name, schema] of Object.entries(components.schemas)) {
      const properties = isObject(schema) && isObject(schema.properties)
        ? Object.entries(schema.properties).map(([property, definition]) => ({
            name: property,
            type: schemaType(definition),
            description: isObject(definition) ? asString(definition.description) : '',
          }))
        : []
      schemas.push({ name, type: schemaType(schema), properties })
    }
  }

  const servers = Array.isArray(source.servers)
    ? source.servers
        .filter(isObject)
        .map((server) => asString(server.url))
        .filter((url) => url !== '')
    : []

  const tags = Array.isArray(source.tags)
    ? source.tags
        .filter(isObject)
        .map((tag) => asString(tag.name))
        .filter((name) => name !== '')
    : []

  return {
    version: asString(source.openapi),
    title: asString(info.title) || 'Untitled API',
    apiVersion: asString(info.version),
    description: asString(info.description),
    servers,
    tags,
    operations,
    schemas,
    issues,
    operationCount: operations.length,
  }
}

/* ------------------------------------------------------------ building --- */

/** One endpoint the user wants to describe. */
export interface EndpointDraft {
  method: string
  path: string
  summary: string
  description: string
  tag: string
}

export interface OpenApiBuildOptions {
  title: string
  version: string
  description: string
  serverUrl: string
  endpoints: EndpointDraft[]
}

/**
 * Build an OpenAPI 3.1 document from a list of endpoints.
 *
 * Every operation gets a plausible skeleton so the result is a valid
 * document that a linter will accept, ready to be filled in with schemas.
 */
export function buildOpenApi(options: OpenApiBuildOptions): Record<string, unknown> {
  const paths: Record<string, Record<string, unknown>> = {}

  for (const endpoint of options.endpoints) {
    const method = endpoint.method.toLowerCase()
    if (!HTTP_METHODS.includes(method)) continue
    const path = endpoint.path.startsWith('/') ? endpoint.path : `/${endpoint.path}`
    if (!paths[path]) paths[path] = {}

    const parameters = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => ({
      name: match[1],
      in: 'path',
      required: true,
      description: `The ${match[1]} to use.`,
      schema: { type: 'string' },
    }))

    paths[path][method] = {
      operationId: `${method}${path.replace(/[^A-Za-z0-9]+/g, ' ').trim().replace(/\s+/g, '_')}`,
      summary: endpoint.summary || `${method.toUpperCase()} ${path}`,
      description: endpoint.description || undefined,
      tags: endpoint.tag ? [endpoint.tag] : undefined,
      parameters: parameters.length > 0 ? parameters : undefined,
      responses: {
        '200': {
          description: 'A successful response.',
          content: { 'application/json': { schema: { type: 'object' } } },
        },
        '400': { description: 'The request was not valid.' },
      },
    }
  }

  const document: Record<string, unknown> = {
    openapi: '3.1.0',
    info: {
      title: options.title || 'New API',
      version: options.version || '1.0.0',
    },
    paths,
  }
  if (options.description) {
    ;(document.info as Record<string, unknown>).description = options.description
  }
  if (options.serverUrl) {
    document.servers = [{ url: options.serverUrl }]
  }
  return document
}

/**
 * Parse the endpoint list format used by the builder:
 * one endpoint per line as `METHOD /path | summary | tag`.
 */
export function parseEndpointLines(text: string): EndpointDraft[] {
  const endpoints: EndpointDraft[] = []
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (line === '' || line.startsWith('#')) continue
    const [head, ...rest] = line.split('|')
    const method = (head ?? '').trim().split(/\s+/)[0] ?? ''
    const path = (head ?? '').trim().split(/\s+/).slice(1).join(' ')
    if (!method || !path) continue
    const summary = (rest[0] ?? '').trim()
    const tag = (rest[1] ?? '').trim()
    endpoints.push({ method: method.toUpperCase(), path, summary, description: '', tag })
  }
  return endpoints
}

/* -------------------------------------------------------------- output --- */

const METHOD_COLOURS: Record<string, string> = {
  get: '#78A9FF',
  post: '#9FE3BE',
  put: '#FFE45C',
  patch: '#FFE45C',
  delete: '#FF8066',
  head: '#E8E4D8',
  options: '#E8E4D8',
  trace: '#E8E4D8',
}

/**
 * Build a standalone HTML reference for an API.
 *
 * The page carries its own styles, so it opens and reads correctly with no
 * network access and no build step.
 */
export function renderOpenApiHtml(summary: OpenApiSummary): string {
  const badge = (method: string) =>
    `<span class="method" style="background:${METHOD_COLOURS[method] ?? '#E8E4D8'}">${escapeHtml(
      method.toUpperCase(),
    )}</span>`

  const groups = new Map<string, OpenApiOperation[]>()
  for (const operation of summary.operations) {
    const key = operation.tags[0] ?? 'Endpoints'
    const list = groups.get(key) ?? []
    list.push(operation)
    groups.set(key, list)
  }

  const toc = [...groups.entries()]
    .map(
      ([name, list]) =>
        `<li><a href="#${escapeHtml(name.replace(/\W+/g, '-').toLowerCase())}">${escapeHtml(
          name,
        )} <span class="count">${list.length}</span></a></li>`,
    )
    .join('')

  const sections = [...groups.entries()]
    .map(([name, list]) => {
      const id = name.replace(/\W+/g, '-').toLowerCase()
      const operations = list
        .map((operation) => {
          const parameters =
            operation.parameters.length > 0
              ? `<h4>Parameters</h4><table><thead><tr><th>Name</th><th>In</th><th>Required</th><th>Type</th><th>Description</th></tr></thead><tbody>${operation.parameters
                  .map(
                    (parameter) =>
                      `<tr><td><code>${escapeHtml(parameter.name)}</code></td><td>${escapeHtml(
                        parameter.in,
                      )}</td><td>${parameter.required ? 'yes' : 'no'}</td><td><code>${escapeHtml(
                        parameter.type || 'any',
                      )}</code></td><td>${escapeHtml(parameter.description)}</td></tr>`,
                  )
                  .join('')}</tbody></table>`
              : ''

          const requestBody = operation.requestBody
            ? `<h4>Request body</h4><p>${escapeHtml(
                operation.requestBody.description || 'A request body is expected.',
              )} <span class="count">${escapeHtml(
                operation.requestBody.contentTypes.join(', ') || 'no content type',
              )}</span></p>`
            : ''

          const responses =
            operation.responses.length > 0
              ? `<h4>Responses</h4><table><thead><tr><th>Status</th><th>Description</th></tr></thead><tbody>${operation.responses
                  .map(
                    (response) =>
                      `<tr><td><code>${escapeHtml(response.status)}</code></td><td>${escapeHtml(
                        response.description,
                      )}</td></tr>`,
                  )
                  .join('')}</tbody></table>`
              : ''

          return `<article class="op" id="${escapeHtml(
            `${operation.method}-${operation.path.replace(/\W+/g, '-')}`,
          )}">
  <div class="op-head">${badge(operation.method)}<code class="path">${escapeHtml(
    operation.path,
  )}</code></div>
  <h3>${escapeHtml(operation.summary || `${operation.method.toUpperCase()} ${operation.path}`)}</h3>
  ${operation.description ? `<p class="desc">${escapeHtml(operation.description)}</p>` : ''}
  ${parameters}
  ${requestBody}
  ${responses}
</article>`
        })
        .join('\n')

      return `<section id="${escapeHtml(id)}"><h2>${escapeHtml(name)}</h2>${operations}</section>`
    })
    .join('\n')

  const schemas =
    summary.schemas.length > 0
      ? `<section id="schemas"><h2>Schemas</h2>${summary.schemas
          .map(
            (schema) => `<article class="op">
  <h3><code>${escapeHtml(schema.name)}</code></h3>
  ${
    schema.properties.length > 0
      ? `<table><thead><tr><th>Property</th><th>Type</th><th>Description</th></tr></thead><tbody>${schema.properties
          .map(
            (property) =>
              `<tr><td><code>${escapeHtml(property.name)}</code></td><td><code>${escapeHtml(
                property.type || 'any',
              )}</code></td><td>${escapeHtml(property.description)}</td></tr>`,
          )
          .join('')}</tbody></table>`
      : `<p class="desc">${escapeHtml(schema.type || 'no details given')}</p>`
  }
</article>`
          )
          .join('\n')}</section>`
      : ''

  const servers =
    summary.servers.length > 0
      ? `<p class="servers"><strong>Servers</strong> ${summary.servers
          .map((url) => `<code>${escapeHtml(url)}</code>`)
          .join(' ')}</p>`
      : ''

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(summary.title)} — API reference</title>
<style>
  :root { --bg:#F7F5EF; --ink:#171717; --yellow:#FFE45C; --line:#171717; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink);
    font-family:'Inter','DM Sans',system-ui,-apple-system,sans-serif; line-height:1.55; }
  header { border-bottom:3px solid var(--ink); padding:2rem 1.25rem; background:var(--yellow); }
  h1 { font-family:'Space Grotesk',system-ui,sans-serif; margin:0 0 .25rem; font-size:2rem; }
  .version { display:inline-block; border:2px solid var(--ink); background:#fff; padding:.1rem .5rem;
    font-weight:700; font-size:.8rem; }
  .layout { display:grid; grid-template-columns:260px 1fr; gap:2rem; padding:1.5rem 1.25rem; align-items:start; }
  nav { position:sticky; top:1rem; border:2px solid var(--ink); background:#fff; padding:1rem; }
  nav h2 { font-size:.75rem; text-transform:uppercase; letter-spacing:.12em; margin:0 0 .5rem; }
  nav ul { list-style:none; margin:0; padding:0; }
  nav li { margin:.25rem 0; }
  nav a { color:var(--ink); text-decoration:none; font-weight:600; }
  nav a:hover { text-decoration:underline; }
  .count { border:1px solid var(--ink); background:var(--bg); padding:0 .35rem; font-size:.75rem; font-weight:700; }
  main { min-width:0; }
  section { margin-bottom:2.5rem; }
  h2 { font-family:'Space Grotesk',system-ui,sans-serif; font-size:1.5rem;
    border-bottom:3px solid var(--ink); padding-bottom:.25rem; }
  article.op { border:2px solid var(--ink); background:#fff; padding:1rem; margin:.75rem 0;
    box-shadow:5px 5px 0 var(--ink); }
  .op-head { display:flex; align-items:center; gap:.5rem; flex-wrap:wrap; }
  .method { border:2px solid var(--ink); padding:.1rem .45rem; font-weight:700;
    font-size:.75rem; letter-spacing:.04em; }
  code.path { font-family:'JetBrains Mono',ui-monospace,monospace; font-weight:700; }
  h3 { margin:.5rem 0 .25rem; font-family:'Space Grotesk',system-ui,sans-serif; }
  h4 { margin:.9rem 0 .3rem; font-size:.8rem; text-transform:uppercase; letter-spacing:.1em; }
  p.desc { margin:.25rem 0; }
  table { border-collapse:collapse; width:100%; margin:.35rem 0 .5rem; font-size:.9rem; }
  th, td { border:2px solid var(--ink); padding:.35rem .5rem; text-align:left; }
  th { background:var(--yellow); }
  code { font-family:'JetBrains Mono',ui-monospace,monospace; }
  .servers { margin:.5rem 0 0; }
  footer { border-top:3px solid var(--ink); padding:1.25rem; font-size:.85rem; }
  @media (max-width:820px) { .layout { grid-template-columns:1fr; } nav { position:static; } }
</style>
</head>
<body>
<header>
  <h1>${escapeHtml(summary.title)}</h1>
  <p class="version">OpenAPI ${escapeHtml(summary.version || '?')} · API ${escapeHtml(
    summary.apiVersion || '?',
  )}</p>
  ${summary.description ? `<p>${escapeHtml(summary.description)}</p>` : ''}
  ${servers}
</header>
<div class="layout">
  <nav>
    <h2>Contents</h2>
    <ul>${toc}</ul>
  </nav>
  <main>${sections}${schemas}</main>
</div>
<footer>Generated in the browser with OpenKit. This page is a static snapshot of the description.</footer>
</body>
</html>`
}
