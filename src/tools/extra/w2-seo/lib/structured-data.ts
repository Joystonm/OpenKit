/**
 * JSON-LD structured data validation.
 *
 * The property tables below follow the structured data guidelines Google
 * publishes for each type: the properties Google lists as required for a
 * rich result, and the ones it lists as recommended. A missing recommended
 * property does not break the rich result, so it is reported separately from
 * a missing required one.
 */

export type SchemaValueType = 'string' | 'number' | 'object' | 'array' | 'any'

export interface PropertySpec {
  /** The path to the property, such as `author.name` or `mainEntity[].name`. */
  path: string
  /** The kind of value Google expects. */
  type: SchemaValueType
  /** Why the property matters. */
  note: string
}

export interface SchemaSpec {
  type: string
  label: string
  description: string
  required: PropertySpec[]
  recommended: PropertySpec[]
}

const p = (path: string, type: SchemaValueType, note: string): PropertySpec => ({
  path,
  type,
  note,
})

/** The schema types this validator knows the real requirements for. */
export const SCHEMA_SPECS: SchemaSpec[] = [
  {
    type: 'Article',
    label: 'Article',
    description: 'A news article, blog post or opinion piece.',
    required: [
      p('headline', 'string', 'The headline of the article, 110 characters or fewer.'),
      p('image', 'any', 'At least one representative image of the article.'),
      p('datePublished', 'string', 'The publication date in ISO 8601 format.'),
      p('author', 'any', 'The author, as an object with a name.'),
    ],
    recommended: [
      p('dateModified', 'string', 'The date the article was last changed.'),
      p('author.name', 'string', 'The name of the author.'),
      p('author.url', 'string', 'A link to a page about the author.'),
      p('description', 'string', 'A short summary of the article.'),
      p('publisher', 'any', 'The publisher, as an Organization object.'),
      p('publisher.logo', 'any', 'The publisher logo image.'),
      p('mainEntityOfPage', 'any', 'The canonical page for the article.'),
    ],
  },
  {
    type: 'Product',
    label: 'Product',
    description: 'A product sold in an online shop.',
    required: [p('name', 'string', 'The name of the product.')],
    recommended: [
      p('image', 'any', 'One or more images of the product.'),
      p('description', 'string', 'A description of the product.'),
      p('sku', 'string', 'The stock keeping unit.'),
      p('brand', 'any', 'The brand, as an object or a string.'),
      p('gtin', 'string', 'A global trade item number.'),
      p('offers', 'any', 'The offer, including its price and availability.'),
      p('offers.price', 'string', 'The price of the offer.'),
      p('offers.priceCurrency', 'string', 'The currency of the price, such as GBP.'),
      p('offers.availability', 'string', 'The availability, such as https://schema.org/InStock.'),
      p('offers.url', 'string', 'The URL of the offer.'),
      p('aggregateRating', 'any', 'The average rating shown as a star rating.'),
      p('aggregateRating.ratingValue', 'string', 'The rating value on its rating scale.'),
      p('review', 'any', 'A review of the product.'),
    ],
  },
  {
    type: 'Organization',
    label: 'Organization',
    description: 'An organisation such as a company, school or charity.',
    required: [
      p('name', 'string', 'The name of the organisation.'),
      p('url', 'string', 'The home page of the organisation.'),
    ],
    recommended: [
      p('logo', 'any', 'The logo of the organisation.'),
      p('sameAs', 'any', 'Links to the organisation’s profiles on other sites.'),
      p('contactPoint', 'any', 'A contact point, usually with a phone number.'),
      p('address', 'any', 'The postal address of the organisation.'),
      p('foundingDate', 'string', 'The date the organisation was founded.'),
      p('description', 'string', 'A description of the organisation.'),
      p('telephone', 'string', 'The contact telephone number.'),
    ],
  },
  {
    type: 'FAQPage',
    label: 'FAQ Page',
    description: 'A page of frequently asked questions.',
    required: [
      p('mainEntity', 'array', 'The list of questions on the page.'),
      p('mainEntity[].name', 'string', 'The question itself.'),
      p('mainEntity[].acceptedAnswer', 'any', 'The answer to the question.'),
      p('mainEntity[].acceptedAnswer.text', 'string', 'The text of the answer.'),
    ],
    recommended: [
      p('datePublished', 'string', 'The date the page was first published.'),
      p('description', 'string', 'A description of the page.'),
    ],
  },
  {
    type: 'BreadcrumbList',
    label: 'Breadcrumb List',
    description: 'The trail of links from the home page to the current page.',
    required: [
      p('itemListElement', 'array', 'The list of breadcrumb steps.'),
      p('itemListElement[].position', 'number', 'The position of the step, starting at 1.'),
      p('itemListElement[].name', 'string', 'The name of the step.'),
      p('itemListElement[].item', 'string', 'The URL of the step.'),
    ],
    recommended: [
      p('numberOfItems', 'number', 'The number of steps in the trail.'),
    ],
  },
  {
    type: 'LocalBusiness',
    label: 'Local Business',
    description: 'A business with a physical location, such as a shop or restaurant.',
    required: [
      p('name', 'string', 'The name of the business.'),
      p('address', 'any', 'The postal address of the business.'),
    ],
    recommended: [
      p('telephone', 'string', 'The telephone number of the business.'),
      p('openingHoursSpecification', 'any', 'The opening hours, as day and time ranges.'),
      p('geo', 'any', 'The latitude and longitude of the business.'),
      p('priceRange', 'string', 'The price range, such as ££.'),
      p('image', 'any', 'A photo of the business.'),
      p('url', 'string', 'The home page of the business.'),
      p('aggregateRating', 'any', 'The average rating of the business.'),
      p('sameAs', 'any', 'Links to the business’s profiles on other sites.'),
    ],
  },
]

/** Find the specification for a schema type name. */
export function findSpec(type: string): SchemaSpec | undefined {
  return SCHEMA_SPECS.find((spec) => spec.type.toLowerCase() === type.trim().toLowerCase())
}

export interface PropertyResult {
  spec: PropertySpec
  present: boolean
  /** The value that was found, when there is one. */
  value: unknown
  /** True when the value is not the kind Google expects. */
  wrongType: boolean
  /** True when the value is present but empty. */
  empty: boolean
}

export interface SchemaValidation {
  /** True when the JSON parsed and a known type was found. */
  ok: boolean
  /** The type names found in the document. */
  types: string[]
  /** True when every type is one this validator has a specification for. */
  knownTypes: boolean
  /** The specification used, when the type is known. */
  spec: SchemaSpec | null
  required: PropertyResult[]
  recommended: PropertyResult[]
  /** Properties present in the document that are not in the specification. */
  extra: string[]
  /** Problems with the document itself, such as a missing context. */
  issues: { level: 'error' | 'warn' | 'info'; message: string }[]
  /** A JSON string with the properties grouped the way the results are. */
  summary: string
}

/** Read the value at a property path, walking into arrays of objects. */
export function resolvePath(root: unknown, path: string): unknown[] {
  const segments = path.split('.')
  let current: unknown[] = [root]

  for (const segment of segments) {
    const wantsArray = segment.endsWith('[]')
    const key = wantsArray ? segment.slice(0, -2) : segment
    const next: unknown[] = []

    for (const node of current) {
      if (Array.isArray(node)) {
        if (wantsArray) {
          next.push(...node)
          continue
        }
        for (const element of node) {
          if (element && typeof element === 'object' && !Array.isArray(element)) {
            const value = (element as Record<string, unknown>)[key]
            if (value !== undefined && value !== null) next.push(value)
          }
        }
        continue
      }

      if (node && typeof node === 'object') {
        const value = (node as Record<string, unknown>)[key]
        if (value === undefined || value === null) continue
        if (Array.isArray(value)) {
          if (wantsArray) next.push(...value)
          else next.push(value)
        } else {
          next.push(value)
        }
      }
    }

    current = next
    if (current.length === 0) break
  }

  return current
}

/** True when the value matches the expected kind. */
export function matchesType(value: unknown, type: SchemaValueType): boolean {
  switch (type) {
    case 'any':
      return true
    case 'string':
      return typeof value === 'string'
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value)
    case 'array':
      return Array.isArray(value)
    default:
      return false
  }
}

/** True when a value counts as "not filled in". */
export function isEmptyValue(value: unknown): boolean {
  if (value === undefined || value === null) return true
  if (typeof value === 'string') return value.trim().length === 0
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'object') return Object.keys(value as object).length === 0
  return false
}

/** Collect every top-level property name found in the document. */
function collectKeys(node: unknown, into: Set<string>): void {
  if (Array.isArray(node)) {
    for (const element of node) collectKeys(element, into)
    return
  }
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      into.add(key)
      collectKeys(value, into)
    }
  }
}

/**
 * Validate a JSON-LD document.
 *
 * The document may be a single entity, an array of entities, or an object
 * with an `@graph` array.
 */
export function validateStructuredData(text: string): SchemaValidation {
  const issues: SchemaValidation['issues'] = []
  const trimmed = text.trim()

  if (!trimmed) {
    return {
      ok: false,
      types: [],
      knownTypes: false,
      spec: null,
      required: [],
      recommended: [],
      extra: [],
      issues: [{ level: 'info', message: 'Paste a JSON-LD block to validate it.' }],
      summary: 'Nothing to validate yet.',
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The text is not valid JSON.'
    return {
      ok: false,
      types: [],
      knownTypes: false,
      spec: null,
      required: [],
      recommended: [],
      extra: [],
      issues: [{ level: 'error', message: `The JSON could not be parsed: ${message}` }],
      summary: 'The JSON could not be parsed.',
    }
  }

  // Work out which entities to check.
  const entities: unknown[] = []
  if (Array.isArray(parsed)) {
    entities.push(...parsed)
  } else if (parsed && typeof parsed === 'object') {
    const graph = (parsed as Record<string, unknown>)['@graph']
    if (Array.isArray(graph)) entities.push(...graph)
    else entities.push(parsed)
  } else {
    entities.push(parsed)
  }

  const typeNames: string[] = []
  for (const entity of entities) {
    const type = (entity as Record<string, unknown> | null)?.['@type']
    if (typeof type === 'string') typeNames.push(type)
    else if (Array.isArray(type)) {
      for (const entry of type) if (typeof entry === 'string') typeNames.push(entry)
    }
  }

  const context = (entities[0] as Record<string, unknown> | undefined)?.['@context']
  if (context === undefined) {
    issues.push({
      level: 'error',
      message: 'The block has no @context. It should be "https://schema.org".',
    })
  } else if (
    typeof context === 'string' &&
    !context.toLowerCase().includes('schema.org')
  ) {
    issues.push({
      level: 'warn',
      message: `The @context is "${context}". Google expects "https://schema.org".`,
    })
  }

  if (typeNames.length === 0) {
    issues.push({
      level: 'error',
      message: 'The block has no @type, so Google cannot tell what it describes.',
    })
  }

  const spec = typeNames.map(findSpec).find((entry): entry is SchemaSpec => entry !== undefined) ?? null
  const knownTypes = typeNames.length > 0 && typeNames.every((name) => findSpec(name) !== undefined)

  if (typeNames.length > 0 && !knownTypes) {
    const unknown = typeNames.filter((name) => findSpec(name) === undefined)
    issues.push({
      level: 'info',
      message: `This validator has no property rules for ${unknown.join(', ')}. Only the document-level checks above were applied.`,
    })
  }

  // Check the properties against the specification on the primary entity.
  const primary = entities[0]
  const checkProperty = (specs: PropertySpec[]): PropertyResult[] =>
    specs.map((property) => {
      const values = resolvePath(primary, property.path)
      const present = values.length > 0
      const empty = present && values.every((value) => isEmptyValue(value))
      const value = values[0]
      const wrongType =
        present && !empty && !values.every((entry) => matchesType(entry, property.type))
      return { spec: property, present, value, wrongType, empty }
    })

  const required = spec ? checkProperty(spec.required) : []
  const recommended = spec ? checkProperty(spec.recommended) : []

  const keys = new Set<string>()
  collectKeys(primary, keys)
  const knownKeys = new Set<string>()
  if (spec) {
    for (const property of [...spec.required, ...spec.recommended]) {
      knownKeys.add(property.path.split('.')[0].replace('[]', ''))
    }
  }
  const extra = spec
    ? [...keys].filter((key) => !key.startsWith('@') && !knownKeys.has(key))
    : []

  const missingRequired = required.filter((entry) => !entry.present || entry.empty)
  const missingRecommended = recommended.filter((entry) => !entry.present || entry.empty)

  const lines: string[] = []
  lines.push(`Type: ${typeNames.length ? typeNames.join(', ') : 'unknown'}`)
  if (spec) {
    lines.push('')
    lines.push(`Required for ${spec.label} — ${spec.required.length - missingRequired.length}/${spec.required.length} present`)
    for (const entry of required) {
      const state = !entry.present || entry.empty ? 'MISSING' : entry.wrongType ? 'WRONG TYPE' : 'ok'
      lines.push(`  [${state}] ${entry.spec.path} — ${entry.spec.note}`)
    }
    lines.push('')
    lines.push(`Recommended for ${spec.label} — ${spec.recommended.length - missingRecommended.length}/${spec.recommended.length} present`)
    for (const entry of recommended) {
      const state = !entry.present || entry.empty ? 'missing' : entry.wrongType ? 'wrong type' : 'ok'
      lines.push(`  [${state}] ${entry.spec.path} — ${entry.spec.note}`)
    }
  }
  if (issues.length > 0) {
    lines.push('')
    lines.push('Document checks')
    for (const issue of issues) lines.push(`  [${issue.level}] ${issue.message}`)
  }

  return {
    ok: true,
    types: typeNames,
    knownTypes,
    spec,
    required,
    recommended,
    extra,
    issues,
    summary: lines.join('\n'),
  }
}
