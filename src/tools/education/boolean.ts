/**
 * A small recursive-descent parser and evaluator for propositional logic.
 *
 * Shared by the Truth Table Generator, the Logic Gate Simulator and the
 * Proof Assistant so all three agree on syntax and precedence.
 *
 * Grammar (lowest to highest precedence):
 *   orExpr  := xorExpr (('OR' | '|') xorExpr)*
 *   xorExpr := andExpr (('XOR' | '^') andExpr)*
 *   andExpr := unary (('AND' | '&') unary)*
 *   unary   := ('NOT' | '!') unary | primary
 *   primary := '(' orExpr ')' | IDENT | 'TRUE' | 'FALSE'
 *
 * `eval` is never used — the expression is tokenised and walked explicitly.
 */

export type BoolNode =
  | { kind: 'var'; name: string }
  | { kind: 'const'; value: boolean }
  | { kind: 'not'; child: BoolNode }
  | { kind: 'and'; left: BoolNode; right: BoolNode }
  | { kind: 'or'; left: BoolNode; right: BoolNode }
  | { kind: 'xor'; left: BoolNode; right: BoolNode }

/** Raised for any malformed expression. The message is user-facing. */
export class BooleanError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BooleanError'
  }
}

type TokenType = 'ident' | 'op' | 'lparen' | 'rparen' | 'eof'

interface Token {
  type: TokenType
  text: string
  pos: number
}

const KEYWORD_OPS: Record<string, 'AND' | 'OR' | 'NOT' | 'XOR'> = {
  AND: 'AND',
  OR: 'OR',
  NOT: 'NOT',
  XOR: 'XOR',
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < source.length) {
    const ch = source[i]
    if (/\s/.test(ch)) {
      i += 1
      continue
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', text: ch, pos: i })
      i += 1
      continue
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', text: ch, pos: i })
      i += 1
      continue
    }
    if (ch === '&' || ch === '|' || ch === '!' || ch === '^') {
      tokens.push({ type: 'op', text: ch, pos: i })
      i += 1
      continue
    }
    if (ch === '0' || ch === '1') {
      tokens.push({ type: 'op', text: ch, pos: i })
      i += 1
      continue
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i
      while (j < source.length && /[A-Za-z0-9_]/.test(source[j])) j += 1
      const word = source.slice(i, j)
      const upper = word.toUpperCase()
      if (upper in KEYWORD_OPS) {
        tokens.push({ type: 'op', text: KEYWORD_OPS[upper], pos: i })
      } else {
        tokens.push({ type: 'ident', text: word, pos: i })
      }
      i = j
      continue
    }
    throw new BooleanError(`Unexpected character "${ch}" at position ${i + 1}.`)
  }
  tokens.push({ type: 'eof', text: '', pos: source.length })
  return tokens
}

class Parser {
  private tokens: Token[]
  private index = 0

  constructor(source: string) {
    this.tokens = tokenize(source)
  }

  private peek(): Token {
    return this.tokens[this.index]
  }

  private next(): Token {
    const token = this.tokens[this.index]
    this.index += 1
    return token
  }

  private matchOp(...ops: string[]): boolean {
    const token = this.peek()
    if (token.type === 'op' && ops.includes(token.text)) {
      this.index += 1
      return true
    }
    return false
  }

  parse(): BoolNode {
    const node = this.parseOr()
    const token = this.peek()
    if (token.type !== 'eof') {
      throw new BooleanError(
        `Unexpected "${token.text || 'end of input'}" at position ${token.pos + 1}.`,
      )
    }
    return node
  }

  private parseOr(): BoolNode {
    let left = this.parseXor()
    while (this.matchOp('OR', '|')) {
      const right = this.parseXor()
      left = { kind: 'or', left, right }
    }
    return left
  }

  private parseXor(): BoolNode {
    let left = this.parseAnd()
    while (this.matchOp('XOR', '^')) {
      const right = this.parseAnd()
      left = { kind: 'xor', left, right }
    }
    return left
  }

  private parseAnd(): BoolNode {
    let left = this.parseUnary()
    while (this.matchOp('AND', '&')) {
      const right = this.parseUnary()
      left = { kind: 'and', left, right }
    }
    return left
  }

  private parseUnary(): BoolNode {
    if (this.matchOp('NOT', '!')) {
      return { kind: 'not', child: this.parseUnary() }
    }
    return this.parsePrimary()
  }

  private parsePrimary(): BoolNode {
    const token = this.next()
    if (token.type === 'lparen') {
      const node = this.parseOr()
      const closing = this.next()
      if (closing.type !== 'rparen') {
        throw new BooleanError('Missing a closing parenthesis ")" .')
      }
      return node
    }
    if (token.type === 'ident') {
      const upper = token.text.toUpperCase()
      if (upper === 'TRUE') return { kind: 'const', value: true }
      if (upper === 'FALSE') return { kind: 'const', value: false }
      return { kind: 'var', name: token.text }
    }
    if (token.type === 'op' && (token.text === '0' || token.text === '1')) {
      return { kind: 'const', value: token.text === '1' }
    }
    if (token.type === 'eof') {
      throw new BooleanError('The expression ended unexpectedly.')
    }
    throw new BooleanError(
      `Expected a variable, TRUE/FALSE or "(" but found "${token.text}" at position ${token.pos + 1}.`,
    )
  }
}

/** Parse an expression into an AST. Throws `BooleanError` when malformed. */
export function parseBoolean(source: string): BoolNode {
  if (source.trim() === '') {
    throw new BooleanError('Enter a boolean expression.')
  }
  return new Parser(source).parse()
}

/** Evaluate an AST under a variable assignment. */
export function evaluateBoolean(node: BoolNode, assignment: Record<string, boolean>): boolean {
  switch (node.kind) {
    case 'const':
      return node.value
    case 'var': {
      const value = assignment[node.name]
      if (value === undefined) {
        throw new BooleanError(`Variable "${node.name}" has no value in this assignment.`)
      }
      return value
    }
    case 'not':
      return !evaluateBoolean(node.child, assignment)
    case 'and':
      return evaluateBoolean(node.left, assignment) && evaluateBoolean(node.right, assignment)
    case 'or':
      return evaluateBoolean(node.left, assignment) || evaluateBoolean(node.right, assignment)
    case 'xor':
      return evaluateBoolean(node.left, assignment) !== evaluateBoolean(node.right, assignment)
  }
}

const PRECEDENCE: Record<BoolNode['kind'], number> = {
  const: 4,
  var: 4,
  not: 3,
  and: 2,
  xor: 1,
  or: 0,
}

const SYMBOLS: Record<string, string> = {
  and: 'AND',
  or: 'OR',
  xor: 'XOR',
  not: 'NOT',
}

/**
 * Render an AST back into a readable, fully-parenthesised form.
 * Parentheses are only added where they are actually needed.
 */
export function prettyBoolean(node: BoolNode, parentPrecedence = -1): string {
  const precedence = PRECEDENCE[node.kind]
  let text: string
  switch (node.kind) {
    case 'const':
      text = node.value ? 'TRUE' : 'FALSE'
      break
    case 'var':
      text = node.name
      break
    case 'not':
      text = `${SYMBOLS.not} ${prettyBoolean(node.child, precedence)}`
      break
    case 'and':
    case 'or':
    case 'xor': {
      const left = prettyBoolean(node.left, precedence)
      const right = prettyBoolean(node.right, precedence + 1)
      text = `${left} ${SYMBOLS[node.kind]} ${right}`
      break
    }
  }
  return precedence < parentPrecedence ? `(${text})` : text
}

/** Collect every variable name used by an AST, in first-seen order. */
export function collectVariables(node: BoolNode, into: string[] = []): string[] {
  switch (node.kind) {
    case 'var':
      if (!into.includes(node.name)) into.push(node.name)
      break
    case 'const':
      break
    case 'not':
      collectVariables(node.child, into)
      break
    default:
      collectVariables(node.left, into)
      collectVariables(node.right, into)
  }
  return into
}

/** Every variable mentioned anywhere in the given expressions. */
export function collectAllVariables(sources: string[]): string[] {
  const names: string[] = []
  for (const source of sources) {
    try {
      collectVariables(parseBoolean(source), names)
    } catch {
      // Ignore unparseable expressions here; callers report the error properly.
    }
  }
  return names
}

/** A single row of a truth table. */
export interface TruthRow {
  /** The variable assignment, in the order the variables were declared. */
  assignment: Record<string, boolean>
  /** One value per expression, in the order the expressions were given. */
  values: boolean[]
}

/**
 * Build the full truth table for one or more expressions.
 * `variables` fixes the column order; any variable missing from the list is
 * appended in first-seen order.
 */
export function buildTruthTable(sources: string[], variables?: string[]): {
  variables: string[]
  rows: TruthRow[]
} {
  const nodes = sources.map(parseBoolean)
  const found: string[] = []
  for (const node of nodes) collectVariables(node, found)

  const ordered: string[] = []
  for (const name of variables ?? []) {
    if (found.includes(name) && !ordered.includes(name)) ordered.push(name)
  }
  for (const name of found) {
    if (!ordered.includes(name)) ordered.push(name)
  }

  const rows: TruthRow[] = []
  const total = 1 << ordered.length
  for (let mask = 0; mask < total; mask += 1) {
    const assignment: Record<string, boolean> = {}
    for (let bit = 0; bit < ordered.length; bit += 1) {
      assignment[ordered[bit]] = ((mask >> (ordered.length - 1 - bit)) & 1) === 1
    }
    rows.push({ assignment, values: nodes.map((node) => evaluateBoolean(node, assignment)) })
  }

  return { variables: ordered, rows }
}

/** Every satisfying assignment for a set of expressions (propositional). */
export function allAssignments(variables: string[]): Record<string, boolean>[] {
  const rows: Record<string, boolean>[] = []
  const total = 1 << variables.length
  for (let mask = 0; mask < total; mask += 1) {
    const assignment: Record<string, boolean> = {}
    for (let bit = 0; bit < variables.length; bit += 1) {
      assignment[variables[bit]] = ((mask >> (variables.length - 1 - bit)) & 1) === 1
    }
    rows.push(assignment)
  }
  return rows
}
