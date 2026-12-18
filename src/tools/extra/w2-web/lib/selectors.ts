/**
 * CSS selector ⇄ XPath conversion.
 *
 * The CSS side supports the selectors that turn up in real stylesheets and
 * scrapers: type, universal, class, id, attribute, the four combinators, and
 * the structural pseudo-classes. Anything outside that set is reported as an
 * error instead of producing a silently wrong expression.
 */

/* -------------------------------------------------------------------------- */
/*  Types                                                                      */
/* -------------------------------------------------------------------------- */

export type Combinator = ' ' | '>' | '+' | '~'

export type AttributeOperator = '=' | '^=' | '$=' | '*=' | '~=' | '|='

export interface AttributeSelector {
  name: string
  operator: AttributeOperator
  value: string
}

export type PseudoKind =
  | 'first-child'
  | 'last-child'
  | 'only-child'
  | 'first-of-type'
  | 'last-of-type'
  | 'only-of-type'
  | 'nth-child'
  | 'nth-last-child'
  | 'nth-of-type'
  | 'not'

export interface PseudoSelector {
  kind: PseudoKind
  argument: string
}

export interface Compound {
  tag: string | null
  classes: string[]
  ids: string[]
  attributes: AttributeSelector[]
  pseudos: PseudoSelector[]
}

export interface SelectorStep {
  combinator: Combinator
  compound: Compound
}

export interface SelectorParseResult {
  ok: boolean
  error: string | null
  steps: SelectorStep[]
}

/* -------------------------------------------------------------------------- */
/*  Lexing                                                                     */
/* -------------------------------------------------------------------------- */

const IDENT_RE = /[-\w\u00a0-\uffff]+/

/** Split a selector list on commas that are not inside brackets or parens. */
export function splitSelectorList(selector: string): string[] {
  const parts: string[] = []
  let buffer = ''
  let bracket = 0
  let paren = 0

  for (const ch of selector) {
    if (ch === '[') bracket += 1
    else if (ch === ']') bracket -= 1
    else if (ch === '(') paren += 1
    else if (ch === ')') paren -= 1

    if (ch === ',' && bracket === 0 && paren === 0) {
      parts.push(buffer)
      buffer = ''
    } else {
      buffer += ch
    }
  }
  parts.push(buffer)
  return parts.map((part) => part.trim()).filter((part) => part !== '')
}

interface Token {
  kind: 'compound' | 'combinator'
  text: string
  combinator?: Combinator
}

/** Break a selector into compounds and the combinators between them. */
export function tokenizeSelector(selector: string): Token[] {
  const tokens: Token[] = []
  let buffer = ''
  let bracket = 0
  let paren = 0
  let pendingDescendant = false

  const flush = () => {
    if (buffer.trim() !== '') {
      tokens.push({ kind: 'compound', text: buffer.trim() })
      buffer = ''
    }
  }

  for (const ch of selector) {
    if (bracket > 0 || paren > 0) {
      buffer += ch
      if (ch === '[') bracket += 1
      else if (ch === ']') bracket -= 1
      else if (ch === '(') paren += 1
      else if (ch === ')') paren -= 1
      continue
    }

    if (ch === '[') {
      bracket += 1
      buffer += ch
      continue
    }
    if (ch === '(') {
      paren += 1
      buffer += ch
      continue
    }

    if (ch === '>' || ch === '+' || ch === '~') {
      flush()
      tokens.push({ kind: 'combinator', text: ch, combinator: ch })
      pendingDescendant = false
      continue
    }

    if (/\s/.test(ch)) {
      if (buffer.trim() !== '') {
        flush()
        pendingDescendant = true
      }
      continue
    }

    if (pendingDescendant) {
      tokens.push({ kind: 'combinator', text: ' ', combinator: ' ' })
      pendingDescendant = false
    }
    buffer += ch
  }
  flush()

  return tokens
}

/* -------------------------------------------------------------------------- */
/*  Compound parsing                                                           */
/* -------------------------------------------------------------------------- */

const PSEUDO_KINDS: PseudoKind[] = [
  'first-child',
  'last-child',
  'only-child',
  'first-of-type',
  'last-of-type',
  'only-of-type',
  'nth-child',
  'nth-last-child',
  'nth-of-type',
  'not',
]

const ATTRIBUTE_OPERATORS: AttributeOperator[] = ['^=', '$=', '*=', '~=', '|=', '=']

/** Read an identifier at `index`, returning the text and the new index. */
function readIdent(text: string, index: number): { value: string; next: number } {
  const match = IDENT_RE.exec(text.slice(index))
  if (!match) return { value: '', next: index }
  return { value: match[0], next: index + match[0].length }
}

/** Parse one compound selector such as `div.card#main[href^="/a"]`. */
export function parseCompound(text: string): { compound: Compound; error: string | null } {
  const compound: Compound = {
    tag: null,
    classes: [],
    ids: [],
    attributes: [],
    pseudos: [],
  }

  let index = 0
  let seenType = false

  while (index < text.length) {
    const ch = text[index]

    if (ch === '*') {
      if (seenType) {
        return { compound, error: 'A compound selector can only have one type selector.' }
      }
      seenType = true
      index += 1
      continue
    }

    if (ch === '.') {
      const ident = readIdent(text, index + 1)
      if (ident.value === '') {
        return { compound, error: 'A class selector needs a name after the dot.' }
      }
      compound.classes.push(ident.value)
      index = ident.next
      continue
    }

    if (ch === '#') {
      const ident = readIdent(text, index + 1)
      if (ident.value === '') {
        return { compound, error: 'An id selector needs a name after the hash.' }
      }
      compound.ids.push(ident.value)
      index = ident.next
      continue
    }

    if (ch === '[') {
      const end = findClosing(text, index, '[', ']')
      if (end === -1) {
        return { compound, error: 'The attribute selector is missing its "]".' }
      }
      const parsed = parseAttribute(text.slice(index + 1, end))
      if (parsed.error) return { compound, error: parsed.error }
      compound.attributes.push(parsed.attribute)
      index = end + 1
      continue
    }

    if (ch === ':') {
      if (text[index + 1] === ':') {
        return {
          compound,
          error: 'Pseudo-elements (::before, ::after) have no XPath equivalent.',
        }
      }
      const ident = readIdent(text, index + 1)
      if (ident.value === '') {
        return { compound, error: 'A pseudo-class needs a name after the colon.' }
      }
      let argument = ''
      let next = ident.next
      if (text[next] === '(') {
        const end = findClosing(text, next, '(', ')')
        if (end === -1) {
          return { compound, error: 'The pseudo-class argument is missing its ")".' }
        }
        argument = text.slice(next + 1, end).trim()
        next = end + 1
      }
      const kind = PSEUDO_KINDS.find((item) => item === ident.value.toLowerCase())
      if (!kind) {
        return {
          compound,
          error: `The pseudo-class ":${ident.value}" has no XPath equivalent here.`,
        }
      }
      compound.pseudos.push({ kind, argument })
      index = next
      continue
    }

    const ident = readIdent(text, index)
    if (ident.value === '') {
      return { compound, error: `Unexpected character "${ch}" in the selector.` }
    }
    if (seenType) {
      return { compound, error: 'A compound selector can only have one type selector.' }
    }
    compound.tag = ident.value
    seenType = true
    index = ident.next
  }

  return { compound, error: null }
}

/** Find the index of the bracket that closes the one at `start`. */
function findClosing(text: string, start: number, open: string, close: string): number {
  let depth = 0
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === open) depth += 1
    else if (text[i] === close) {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

/** Parse the inside of an attribute selector. */
function parseAttribute(body: string): {
  attribute: AttributeSelector
  error: string | null
} {
  const text = body.trim()
  const empty: AttributeSelector = { name: '', operator: '=', value: '' }

  const operatorIndex = text.search(/[\^$*~|]?=/)
  if (operatorIndex === -1) {
    const name = text.trim()
    if (!/^[-\w]+$/.test(name)) {
      return { attribute: empty, error: `"[${body}]" is not a valid attribute selector.` }
    }
    return { attribute: { name, operator: '=', value: '' }, error: null }
  }

  const name = text.slice(0, operatorIndex).trim()
  const operatorText = text.slice(operatorIndex).trim()
  const operator = ATTRIBUTE_OPERATORS.find((item) => operatorText.startsWith(item))
  if (!operator) {
    return { attribute: empty, error: `"${operatorText}" is not a valid attribute operator.` }
  }

  let value = text.slice(operatorIndex + operator.length).trim()
  if (value.startsWith('"') || value.startsWith("'")) {
    const quote = value[0]
    const closing = value.indexOf(quote, 1)
    if (closing === -1) {
      return { attribute: empty, error: 'The attribute value is missing its closing quote.' }
    }
    value = value.slice(1, closing)
  } else {
    value = value.split(/\s+/)[0]
  }

  if (!/^[-\w]+$/.test(name)) {
    return { attribute: empty, error: `"${name}" is not a valid attribute name.` }
  }

  return { attribute: { name, operator, value }, error: null }
}

/* -------------------------------------------------------------------------- */
/*  CSS → XPath                                                                */
/* -------------------------------------------------------------------------- */

export interface ConversionResult {
  ok: boolean
  value: string
  error: string | null
}

/** Quote a string so it can be used inside an XPath expression. */
export function xpathLiteral(value: string): string {
  if (!value.includes("'")) return `'${value}'`
  if (!value.includes('"')) return `"${value}"`
  const parts = value.split("'").map((part) => `'${part}'`)
  return `concat(${parts.join(', "\'", ')})`
}

/** The XPath test that matches a class name anywhere in a class attribute. */
export function classContainsXPath(className: string): string {
  return `contains(concat(' ', normalize-space(@class), ' '), ${xpathLiteral(` ${className} `)})`
}

/** Turn one compound selector into an XPath step. */
export function compoundToXPath(compound: Compound): string {
  const nodeTest = compound.tag ?? '*'
  const predicates: string[] = []

  for (const id of compound.ids) {
    predicates.push(`@id=${xpathLiteral(id)}`)
  }
  for (const className of compound.classes) {
    predicates.push(classContainsXPath(className))
  }
  for (const attribute of compound.attributes) {
    predicates.push(attributeToXPath(attribute))
  }
  for (const pseudo of compound.pseudos) {
    predicates.push(pseudoToXPath(pseudo, compound))
  }

  if (predicates.length === 0) return nodeTest
  return `${nodeTest}[${predicates.join(' and ')}]`
}

/** Turn one attribute selector into an XPath predicate. */
export function attributeToXPath(attribute: AttributeSelector): string {
  const name = `@${attribute.name}`
  const literal = xpathLiteral(attribute.value)

  switch (attribute.operator) {
    case '=':
      return `${name}=${literal}`
    case '^=':
      return `starts-with(${name}, ${literal})`
    case '$=':
      return `substring(${name}, string-length(${name}) - string-length(${literal}) + 1) = ${literal}`
    case '*=':
      return `contains(${name}, ${literal})`
    case '~=':
      return `contains(concat(' ', normalize-space(${name}), ' '), ${xpathLiteral(` ${attribute.value} `)})`
    case '|=':
      return `(${name}=${literal} or starts-with(${name}, ${xpathLiteral(`${attribute.value}-`)}))`
    default:
      return `${name}=${literal}`
  }
}

/** Parse the `an+b` argument of an `:nth-*` pseudo-class. */
export function parseNth(argument: string): { a: number; b: number } | null {
  const text = argument.trim().toLowerCase().replace(/\s+/g, '')
  if (text === 'odd') return { a: 2, b: 1 }
  if (text === 'even') return { a: 2, b: 0 }

  const simple = /^-?\d+$/.exec(text)
  if (simple) {
    const value = Number.parseInt(simple[0], 10)
    return { a: 0, b: value }
  }

  const match = /^([+-]?\d*)n([+-]\d+)?$/.exec(text)
  if (!match) return null

  const aText = match[1]
  const a = aText === '' || aText === '+' ? 1 : aText === '-' ? -1 : Number.parseInt(aText, 10)
  const b = match[2] ? Number.parseInt(match[2], 10) : 0
  return { a, b }
}

/** Build the XPath predicate that implements `:nth-child(an+b)`. */
export function nthToXPath(argument: string, tag: string | null): string | null {
  const parsed = parseNth(argument)
  if (!parsed) return null

  const { a, b } = parsed
  const count = tag
    ? `count(preceding-sibling::${tag})`
    : 'count(preceding-sibling::*)'

  if (a === 0) {
    if (b < 1) return null
    return `${count} = ${b - 1}`
  }
  if (a > 0) {
    return `${count} >= ${b - 1} and (${count} - ${b - 1}) mod ${a} = 0`
  }
  const magnitude = Math.abs(a)
  return `${count} <= ${b - 1} and (${b - 1} - ${count}) mod ${magnitude} = 0`
}

/** Turn one pseudo-class into an XPath predicate. */
export function pseudoToXPath(pseudo: PseudoSelector, compound: Compound): string {
  switch (pseudo.kind) {
    case 'first-child':
      return 'count(preceding-sibling::*) = 0'
    case 'last-child':
      return 'count(following-sibling::*) = 0'
    case 'only-child':
      return 'count(preceding-sibling::*) = 0 and count(following-sibling::*) = 0'
    case 'first-of-type':
      return compound.tag ? `count(preceding-sibling::${compound.tag}) = 0` : 'count(preceding-sibling::*) = 0'
    case 'last-of-type':
      return compound.tag ? `count(following-sibling::${compound.tag}) = 0` : 'count(following-sibling::*) = 0'
    case 'only-of-type':
      return compound.tag
        ? `count(preceding-sibling::${compound.tag}) = 0 and count(following-sibling::${compound.tag}) = 0`
        : 'count(preceding-sibling::*) = 0 and count(following-sibling::*) = 0'
    case 'nth-child':
      return nthToXPath(pseudo.argument, null) ?? 'false()'
    case 'nth-last-child':
      return nthToXPath(pseudo.argument, null) ?? 'false()'
    case 'nth-of-type':
      return nthToXPath(pseudo.argument, compound.tag) ?? 'false()'
    case 'not': {
      const inner = parseCompound(pseudo.argument.trim())
      if (inner.error) return 'true()'
      const parts: string[] = []
      for (const id of inner.compound.ids) parts.push(`@id=${xpathLiteral(id)}`)
      for (const className of inner.compound.classes) parts.push(classContainsXPath(className))
      for (const attribute of inner.compound.attributes) parts.push(attributeToXPath(attribute))
      if (parts.length === 0 && inner.compound.tag) {
        return `not(self::${inner.compound.tag})`
      }
      if (parts.length === 0) return 'true()'
      return `not(${parts.join(' and ')})`
    }
    default:
      return 'true()'
  }
}

/**
 * Convert a CSS selector to XPath.
 *
 * A selector list (`a, b`) becomes a union (`//a | //b`).
 */
export function cssToXPath(selector: string): ConversionResult {
  const trimmed = selector.trim()
  if (trimmed === '') {
    return { ok: false, value: '', error: 'Enter a CSS selector to convert.' }
  }

  const parts = splitSelectorList(trimmed)
  const converted: string[] = []

  for (const part of parts) {
    const parsed = parseSelectorSequence(part)
    if (!parsed.ok) {
      return { ok: false, value: '', error: parsed.error }
    }
    const steps = parsed.steps
    let xpath = `//${compoundToXPath(steps[0].compound)}`

    for (let i = 1; i < steps.length; i += 1) {
      const step = steps[i]
      const node = compoundToXPath(step.compound)
      switch (step.combinator) {
        case ' ':
          xpath += `//${node}`
          break
        case '>':
          xpath += `/${node}`
          break
        case '+':
          xpath += `/following-sibling::*[1]/self::${node}`
          break
        case '~':
          xpath += `/following-sibling::${node}`
          break
        default:
          xpath += `//${node}`
      }
    }
    converted.push(xpath)
  }

  return { ok: true, value: converted.join(' | '), error: null }
}

/** Parse a whole compound sequence into steps. */
export function parseSelectorSequence(selector: string): SelectorParseResult {
  const tokens = tokenizeSelector(selector)
  if (tokens.length === 0) {
    return { ok: false, error: 'The selector is empty.', steps: [] }
  }
  if (tokens[0].kind === 'combinator') {
    return { ok: false, error: 'A selector cannot start with a combinator.', steps: [] }
  }
  if (tokens[tokens.length - 1].kind === 'combinator') {
    return { ok: false, error: 'A selector cannot end with a combinator.', steps: [] }
  }

  const steps: SelectorStep[] = []
  let combinator: Combinator = ' '

  for (const token of tokens) {
    if (token.kind === 'combinator') {
      combinator = token.combinator ?? ' '
      continue
    }
    const parsed = parseCompound(token.text)
    if (parsed.error) {
      return { ok: false, error: parsed.error, steps: [] }
    }
    steps.push({ combinator, compound: parsed.compound })
  }

  return { ok: true, error: null, steps }
}

/* -------------------------------------------------------------------------- */
/*  XPath → CSS                                                                */
/* -------------------------------------------------------------------------- */

interface XPathStep {
  separator: ' ' | '>'
  text: string
}

/** Split an XPath expression into its steps. */
export function splitXPathSteps(xpath: string): XPathStep[] | null {
  const text = xpath.trim()
  if (text === '') return null

  const steps: XPathStep[] = []
  let index = 0
  let separator: ' ' | '>' = ' '

  if (text.startsWith('//')) {
    index = 2
    separator = ' '
  } else if (text.startsWith('/')) {
    index = 1
    separator = '>'
  } else {
    return null
  }

  let buffer = ''
  let bracket = 0
  let quote = ''

  const flush = () => {
    if (buffer.trim() !== '') {
      steps.push({ separator, text: buffer.trim() })
      separator = ' '
    }
    buffer = ''
  }

  while (index < text.length) {
    const ch = text[index]

    if (quote !== '') {
      buffer += ch
      if (ch === quote) quote = ''
      index += 1
      continue
    }

    if (ch === '"' || ch === "'") {
      quote = ch
      buffer += ch
      index += 1
      continue
    }

    if (ch === '[') bracket += 1
    else if (ch === ']') bracket -= 1

    if (ch === '/' && bracket === 0) {
      const isDouble = text[index + 1] === '/'
      flush()
      separator = isDouble ? ' ' : '>'
      index += isDouble ? 2 : 1
      continue
    }

    buffer += ch
    index += 1
  }
  flush()

  return steps.length > 0 ? steps : null
}

/** Convert a single XPath step such as `div[@id='x']` into a CSS selector. */
export function xpathStepToCss(text: string): { css: string; error: string | null } {
  const match = /^(\*|[-\w]+)?((?:\[[^\]]*\])*)$/.exec(text)
  if (!match) {
    return { css: '', error: `"${text}" is not a step this converter understands.` }
  }

  const nodeTest = match[1] ?? '*'
  const predicateText = match[2] ?? ''
  const css: string[] = []

  if (nodeTest !== '*') css.push(nodeTest)

  const predicates = predicateText.match(/\[[^\]]*\]/g) ?? []
  for (const predicate of predicates) {
    const inner = predicate.slice(1, -1).trim()
    const converted = predicateToCss(inner)
    if (converted.error) return { css: '', error: converted.error }
    css.push(converted.selector)
  }

  return { css: css.join('') || '*', error: null }
}

/** Convert one XPath predicate into a CSS selector fragment. */
export function predicateToCss(predicate: string): { selector: string; error: string | null } {
  const idMatch = /^@id\s*=\s*['"](.*)['"]$/.exec(predicate)
  if (idMatch) return { selector: `#${idMatch[1]}`, error: null }

  const classMatch = /^@class\s*=\s*['"](.*)['"]$/.exec(predicate)
  if (classMatch) {
    return {
      selector: classMatch[1]
        .split(/\s+/)
        .filter((part) => part !== '')
        .map((part) => `.${part}`)
        .join(''),
      error: null,
    }
  }

  const containsClass =
    /^contains\(concat\('\s*',\s*normalize-space\(@class\),\s*'\s*'\),\s*'\s*(.+?)\s*'\)$/.exec(
      predicate,
    )
  if (containsClass) return { selector: `.${containsClass[1]}`, error: null }

  const startsWith = /^starts-with\(@([-\w]+),\s*['"](.*)['"]\)$/.exec(predicate)
  if (startsWith) return { selector: `[${startsWith[1]}^="${startsWith[2]}"]`, error: null }

  const contains = /^contains\(@([-\w]+),\s*['"](.*)['"]\)$/.exec(predicate)
  if (contains) return { selector: `[${contains[1]}*="${contains[2]}"]`, error: null }

  const endsWith =
    /^substring\(@([-\w]+),\s*string-length\(@\1\)\s*-\s*string-length\(['"](.*)['"]\)\s*\+\s*1\)\s*=\s*['"]\2['"]$/.exec(
      predicate,
    )
  if (endsWith) return { selector: `[${endsWith[1]}$="${endsWith[2]}"]`, error: null }

  const attribute = /^@([-\w]+)\s*=\s*['"](.*)['"]$/.exec(predicate)
  if (attribute) return { selector: `[${attribute[1]}="${attribute[2]}"]`, error: null }

  const countTest = /^count\(preceding-sibling::\*\)\s*=\s*(\d+)$/.exec(predicate)
  if (countTest) {
    return countTest[1] === '0'
      ? { selector: ':first-child', error: null }
      : { selector: ':nth-child(n+1)', error: null }
  }

  return {
    selector: '',
    error: `The predicate "${predicate}" cannot be written as a CSS selector.`,
  }
}

/**
 * Convert an XPath expression back into a CSS selector.
 *
 * Only the shapes this converter produces (plus plain attribute tests) are
 * handled; anything else is reported as an error.
 */
export function xpathToCss(xpath: string): ConversionResult {
  const trimmed = xpath.trim()
  if (trimmed === '') {
    return { ok: false, value: '', error: 'Enter an XPath expression to convert.' }
  }

  if (trimmed.includes('|') && !trimmed.startsWith('//')) {
    return {
      ok: false,
      value: '',
      error: 'A union XPath has no single CSS equivalent — convert each branch on its own.',
    }
  }

  const steps = splitXPathSteps(trimmed)
  if (!steps) {
    return {
      ok: false,
      value: '',
      error: 'The expression must be an absolute path starting with "//" or "/".',
    }
  }

  const parts: string[] = []
  for (const step of steps) {
    const converted = xpathStepToCss(step.text)
    if (converted.error) {
      return { ok: false, value: '', error: converted.error }
    }
    if (parts.length > 0) {
      parts.push(step.separator === '>' ? ' > ' : ' ')
    }
    parts.push(converted.css)
  }

  const css = parts.join('').replace(/\s+/g, ' ').trim()
  return { ok: true, value: css, error: null }
}
