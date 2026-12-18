/**
 * JSON type inference and JSON Schema inference.
 *
 * Both helpers look at a *sample* — one document, or an array of documents
 * that share a shape — and describe what they find. Nothing leaves the
 * browser.
 */
import { isPlainObject, jsonTypeName, type JsonTypeName } from './json-utils'

/** The kinds of field a sample can contain. */
export type FieldKind = JsonTypeName

/** What was observed about one field across the whole sample. */
export interface FieldTypeReport {
  /** The dotted path of the field, e.g. `user.address.city`. */
  path: string
  /** Every type seen for this field, sorted. */
  types: FieldKind[]
  /** The type seen most often. */
  dominant: FieldKind
  /** True when the field held more than one type. */
  mixed: boolean
  /** How many values were inspected for this field. */
  count: number
  /** How many of those values were null. */
  nulls: number
}

/** Accumulator for one field path. */
interface FieldAccumulator {
  types: Map<FieldKind, number>
  count: number
  nulls: number
}

/**
 * Walk a sample and record the type of every field it contains.
 *
 * When the sample is an array of objects the records are merged, so a field
 * that is a string in one record and a number in another is reported as
 * mixed.
 */
export function inferFieldTypes(sample: unknown): FieldTypeReport[] {
  const fields = new Map<string, FieldAccumulator>()

  const record = (path: string, kind: FieldKind): void => {
    let entry = fields.get(path)
    if (!entry) {
      entry = { types: new Map(), count: 0, nulls: 0 }
      fields.set(path, entry)
    }
    entry.count += 1
    entry.types.set(kind, (entry.types.get(kind) ?? 0) + 1)
    if (kind === 'null') entry.nulls += 1
  }

  const walk = (value: unknown, path: string): void => {
    if (Array.isArray(value)) {
      record(path, 'array')
      // Look inside arrays of objects so nested fields are reported too.
      value.forEach((child) => {
        if (isPlainObject(child)) {
          for (const [key, grandChild] of Object.entries(child)) {
            walk(grandChild, path === '' ? key : `${path}.${key}`)
          }
        }
      })
      return
    }
    if (isPlainObject(value)) {
      record(path, 'object')
      for (const [key, child] of Object.entries(value)) {
        walk(child, path === '' ? key : `${path}.${key}`)
      }
      return
    }
    record(path, jsonTypeName(value))
  }

  if (Array.isArray(sample)) {
    sample.forEach((record_) => walk(record_, ''))
  } else {
    walk(sample, '')
  }

  const reports: FieldTypeReport[] = []
  for (const [path, entry] of fields) {
    const types = [...entry.types.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    const dominant = types[0]?.[0] ?? 'null'
    reports.push({
      path: path === '' ? '(root)' : path,
      types: types.map(([kind]) => kind).sort(),
      dominant,
      mixed: types.length > 1,
      count: entry.count,
      nulls: entry.nulls,
    })
  }

  return reports.sort((a, b) => a.path.localeCompare(b.path))
}

/** A JSON Schema node — the subset this tool understands. */
export interface SchemaNode {
  type?: string | string[]
  format?: string
  items?: SchemaNode
  properties?: Record<string, SchemaNode>
  required?: string[]
  additionalProperties?: boolean
  enum?: unknown[]
  minimum?: number
  maximum?: number
  minLength?: number
  maxLength?: number
  description?: string
  [key: string]: unknown
}

/** A complete JSON Schema document. */
export interface JsonSchema {
  $schema: string
  title?: string
  type: string | string[]
  properties?: Record<string, SchemaNode>
  required?: string[]
  additionalProperties?: boolean
  items?: SchemaNode
  enum?: unknown[]
  minimum?: number
  maximum?: number
  minLength?: number
  maxLength?: number
  [key: string]: unknown
}

/** Accumulates the shape of one node across every sample value seen. */
interface NodeAccumulator {
  kinds: Set<string>
  count: number
  /** Property name → its accumulator, plus how often it was present. */
  properties: Map<string, NodeAccumulator>
  propertyPresence: Map<string, number>
  /** Values seen, used for enum/min/max hints. */
  values: unknown[]
  /** Accumulator for the elements of an array. */
  items: NodeAccumulator | null
}

/** The JSON Schema dialect this tool emits. */
export const SCHEMA_DIALECT = 'https://json-schema.org/draft/2020-12/schema'

function createAccumulator(): NodeAccumulator {
  return {
    kinds: new Set<string>(),
    count: 0,
    properties: new Map(),
    propertyPresence: new Map(),
    values: [],
    items: null,
  }
}

/** Merge one value into an accumulator. */
function accumulate(accumulator: NodeAccumulator, value: unknown): void {
  accumulator.count += 1

  if (value === null) {
    accumulator.kinds.add('null')
    accumulator.values.push(null)
    return
  }

  if (Array.isArray(value)) {
    accumulator.kinds.add('array')
    accumulator.values.push(value)
    // Elements are described by their own accumulator so the array node keeps
    // `type: "array"` instead of absorbing the type of its items.
    if (!accumulator.items) accumulator.items = createAccumulator()
    for (const child of value) accumulate(accumulator.items, child)
    return
  }

  if (isPlainObject(value)) {
    accumulator.kinds.add('object')
    accumulator.values.push(value)
    for (const [key, child] of Object.entries(value)) {
      accumulator.propertyPresence.set(
        key,
        (accumulator.propertyPresence.get(key) ?? 0) + 1,
      )
      let childAccumulator = accumulator.properties.get(key)
      if (!childAccumulator) {
        childAccumulator = createAccumulator()
        accumulator.properties.set(key, childAccumulator)
      }
      accumulate(childAccumulator, child)
    }
    return
  }

  if (typeof value === 'number') {
    accumulator.kinds.add('number')
    accumulator.values.push(value)
    return
  }

  if (typeof value === 'boolean') {
    accumulator.kinds.add('boolean')
    accumulator.values.push(value)
    return
  }

  accumulator.kinds.add('string')
  accumulator.values.push(value)
}

/** Turn an accumulator into a schema node. */
function toSchemaNode(accumulator: NodeAccumulator, depth: number): SchemaNode {
  const node: SchemaNode = {}
  const kinds = [...accumulator.kinds].sort()

  if (kinds.length === 1) {
    node.type = kinds[0]
  } else if (kinds.length > 1) {
    node.type = kinds
  }

  if (accumulator.properties.size > 0) {
    const properties: Record<string, SchemaNode> = {}
    const required: string[] = []
    for (const [name, child] of accumulator.properties) {
      properties[name] = toSchemaNode(child, depth + 1)
      // A property is required when it was present in every object we saw.
      const presence = accumulator.propertyPresence.get(name) ?? 0
      const objectCount = [...accumulator.values].filter((value) => isPlainObject(value)).length
      if (objectCount > 0 && presence === objectCount) required.push(name)
    }
    node.properties = properties
    if (required.length > 0) node.required = required.sort()
    node.additionalProperties = false
  }

  const numbers = accumulator.values.filter(
    (value): value is number => typeof value === 'number',
  )
  if (numbers.length > 0) {
    node.minimum = Math.min(...numbers)
    node.maximum = Math.max(...numbers)
  }

  const strings = accumulator.values.filter(
    (value): value is string => typeof value === 'string',
  )
  if (strings.length > 0) {
    const lengths = strings.map((value) => value.length)
    node.minLength = Math.min(...lengths)
    node.maxLength = Math.max(...lengths)
    // A small, fully-observed set of strings is worth an enum.
    const distinct = [...new Set(strings)]
    if (distinct.length <= 12 && distinct.length === strings.length) node.enum = distinct
  }

  // Arrays describe their items inline.
  if (node.type === 'array' || (Array.isArray(node.type) && node.type.includes('array'))) {
    if (accumulator.items && accumulator.items.count > 0) {
      node.items = toSchemaNode(accumulator.items, depth + 1)
    }
  }

  return node
}

/**
 * Infer a JSON Schema (draft 2020-12 subset) from a sample document.
 *
 * Pass an array of documents to describe the shape they share.
 */
export function inferJsonSchema(sample: unknown, title?: string): JsonSchema {
  const accumulator = createAccumulator()

  const documents = Array.isArray(sample) ? sample : [sample]
  for (const document of documents) accumulate(accumulator, document)

  const node = toSchemaNode(accumulator, 0)
  const schema: JsonSchema = {
    $schema: SCHEMA_DIALECT,
    type: (node.type as string | string[]) ?? 'object',
  }
  if (title) schema.title = title
  if (node.properties) schema.properties = node.properties
  if (node.required) schema.required = node.required
  if (node.additionalProperties !== undefined) schema.additionalProperties = node.additionalProperties
  if (node.items) schema.items = node.items
  if (node.enum) schema.enum = node.enum
  if (node.minimum !== undefined) schema.minimum = node.minimum
  if (node.maximum !== undefined) schema.maximum = node.maximum
  if (node.minLength !== undefined) schema.minLength = node.minLength
  if (node.maxLength !== undefined) schema.maxLength = node.maxLength

  return schema
}

/** Count how many fields in a report are mixed. */
export function countMixedFields(reports: FieldTypeReport[]): number {
  return reports.filter((report) => report.mixed).length
}
