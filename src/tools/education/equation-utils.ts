/**
 * Exact-arithmetic algebra helpers: rational numbers, a small expression
 * parser, bracket expansion, like-term collection and the linear/quadratic
 * solvers.
 *
 * Nothing here uses `eval` — expressions are parsed with a recursive-descent
 * parser and expanded symbolically.
 */

/* ------------------------------------------------------------------ */
/* Rational numbers                                                    */
/* ------------------------------------------------------------------ */

export interface Rational {
  /** Numerator. */
  n: number
  /** Denominator, always positive and never zero. */
  d: number
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a))
  let y = Math.abs(Math.round(b))
  while (y !== 0) {
    const rest = x % y
    x = y
    y = rest
  }
  return x
}

/** Build a reduced rational number. */
export function rat(n: number, d = 1): Rational {
  if (d === 0) throw new Error('Division by zero is not allowed.')
  let numerator = n
  let denominator = d
  if (denominator < 0) {
    numerator = -numerator
    denominator = -denominator
  }
  const divisor = gcd(numerator, denominator) || 1
  return { n: numerator / divisor, d: denominator / divisor }
}

export const ZERO: Rational = { n: 0, d: 1 }
export const ONE: Rational = { n: 1, d: 1 }

export function ratAdd(a: Rational, b: Rational): Rational {
  return rat(a.n * b.d + b.n * a.d, a.d * b.d)
}

export function ratSub(a: Rational, b: Rational): Rational {
  return rat(a.n * b.d - b.n * a.d, a.d * b.d)
}

export function ratMul(a: Rational, b: Rational): Rational {
  return rat(a.n * b.n, a.d * b.d)
}

export function ratDiv(a: Rational, b: Rational): Rational {
  if (b.n === 0) throw new Error('Division by zero is not allowed.')
  return rat(a.n * b.d, a.d * b.n)
}

export function ratNeg(a: Rational): Rational {
  return { n: -a.n, d: a.d }
}

export function ratIsZero(a: Rational): boolean {
  return a.n === 0
}

export function ratToNumber(a: Rational): number {
  return a.n / a.d
}

/** "3/4", "-3/4" or "2". */
export function ratToString(a: Rational): string {
  if (a.d === 1) return String(a.n)
  return `${a.n}/${a.d}`
}

/** Parse a decimal or fraction string into a rational number. */
export function parseRational(text: string): Rational {
  const value = text.trim().replace(/\s+/g, '')
  if (value === '') throw new Error('Enter a number.')
  const fraction = value.match(/^([+-]?\d+)\/([+-]?\d+)$/)
  if (fraction) {
    const denominator = Number(fraction[2])
    if (denominator === 0) throw new Error('A fraction cannot have a zero denominator.')
    return rat(Number(fraction[1]), denominator)
  }
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)([eE][+-]?\d+)?$/.test(value)) {
    throw new Error(`"${text}" is not a number.`)
  }
  const number = Number(value)
  if (!Number.isFinite(number)) throw new Error(`"${text}" is not a number.`)
  if (Number.isInteger(number)) return rat(number)
  const decimals = (value.split('.')[1] ?? '').length
  const scale = 10 ** decimals
  return rat(Math.round(number * scale), scale)
}

/* ------------------------------------------------------------------ */
/* Expressions                                                         */
/* ------------------------------------------------------------------ */

export type Expr =
  | { kind: 'num'; value: Rational }
  | { kind: 'var'; name: string }
  | { kind: 'add'; terms: Expr[] }
  | { kind: 'mul'; factors: Expr[] }
  | { kind: 'pow'; base: Expr; exponent: number }

type TokenType = 'number' | 'ident' | 'op' | 'lparen' | 'rparen' | 'eof'

interface Token {
  type: TokenType
  text: string
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = []
  let index = 0
  while (index < source.length) {
    const char = source[index]
    if (/\s/.test(char)) {
      index += 1
      continue
    }
    if (char === '(') {
      tokens.push({ type: 'lparen', text: char })
      index += 1
      continue
    }
    if (char === ')') {
      tokens.push({ type: 'rparen', text: char })
      index += 1
      continue
    }
    if ('+-*/^'.includes(char)) {
      tokens.push({ type: 'op', text: char })
      index += 1
      continue
    }
    if (/[0-9.]/.test(char)) {
      let end = index
      while (end < source.length && /[0-9.]/.test(source[end])) end += 1
      tokens.push({ type: 'number', text: source.slice(index, end) })
      index = end
      continue
    }
    if (/[A-Za-z]/.test(char)) {
      let end = index
      while (end < source.length && /[A-Za-z0-9]/.test(source[end])) end += 1
      tokens.push({ type: 'ident', text: source.slice(index, end) })
      index = end
      continue
    }
    throw new Error(`Unexpected character "${char}".`)
  }
  tokens.push({ type: 'eof', text: '' })
  return tokens
}

class ExprParser {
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

  parse(): Expr {
    const expr = this.parseSum()
    if (this.peek().type !== 'eof') {
      throw new Error(`Unexpected "${this.peek().text}".`)
    }
    return expr
  }

  private parseSum(): Expr {
    let left = this.parseProduct()
    const terms: Expr[] = [left]
    while (true) {
      if (this.matchOp('+')) {
        terms.push(this.parseProduct())
        continue
      }
      if (this.matchOp('-')) {
        terms.push({ kind: 'mul', factors: [{ kind: 'num', value: rat(-1) }, this.parseProduct()] })
        continue
      }
      break
    }
    if (terms.length === 1) return left
    left = { kind: 'add', terms }
    return left
  }

  private parseProduct(): Expr {
    const factors: Expr[] = [this.parsePower()]
    while (true) {
      if (this.matchOp('*')) {
        factors.push(this.parsePower())
        continue
      }
      if (this.matchOp('/')) {
        factors.push(this.parsePower())
        continue
      }
      // Implicit multiplication such as 2x or 3(x + 1).
      const token = this.peek()
      if (token.type === 'number' || token.type === 'ident' || token.type === 'lparen') {
        factors.push(this.parsePower())
        continue
      }
      break
    }
    if (factors.length === 1) return factors[0]
    return { kind: 'mul', factors }
  }

  private parsePower(): Expr {
    const base = this.parseUnary()
    if (this.matchOp('^')) {
      const exponentToken = this.next()
      if (exponentToken.type !== 'number') {
        throw new Error('The exponent must be a whole number, for example x^2.')
      }
      const exponent = Number(exponentToken.text)
      if (!Number.isInteger(exponent)) {
        throw new Error('The exponent must be a whole number, for example x^2.')
      }
      return { kind: 'pow', base, exponent }
    }
    return base
  }

  private parseUnary(): Expr {
    if (this.matchOp('-')) {
      return { kind: 'mul', factors: [{ kind: 'num', value: rat(-1) }, this.parseUnary()] }
    }
    if (this.matchOp('+')) return this.parseUnary()
    return this.parsePrimary()
  }

  private parsePrimary(): Expr {
    const token = this.next()
    if (token.type === 'number') {
      return { kind: 'num', value: parseRational(token.text) }
    }
    if (token.type === 'ident') {
      return { kind: 'var', name: token.text }
    }
    if (token.type === 'lparen') {
      const expr = this.parseSum()
      const closing = this.next()
      if (closing.type !== 'rparen') throw new Error('Missing a closing bracket.')
      return expr
    }
    throw new Error(`Unexpected "${token.text || 'end of input'}".`)
  }
}

/** Parse an algebraic expression such as "2x + 3(x - 1)". */
export function parseExpression(source: string): Expr {
  if (source.trim() === '') throw new Error('Enter an expression.')
  return new ExprParser(source).parse()
}

/* ------------------------------------------------------------------ */
/* Expansion and collection                                            */
/* ------------------------------------------------------------------ */

/** A single term: a coefficient and the powers of each variable. */
export interface Monomial {
  coeff: Rational
  vars: Map<string, number>
}

function monomialKey(monomial: Monomial): string {
  return [...monomial.vars.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, power]) => `${name}^${power}`)
    .join('*')
}

function multiplyMonomials(a: Monomial, b: Monomial): Monomial {
  const vars = new Map(a.vars)
  for (const [name, power] of b.vars) {
    vars.set(name, (vars.get(name) ?? 0) + power)
  }
  for (const [name, power] of [...vars.entries()]) {
    if (power === 0) vars.delete(name)
  }
  return { coeff: ratMul(a.coeff, b.coeff), vars }
}

/** Flatten an expression into a list of monomials (before combining). */
export function flatten(expr: Expr): Monomial[] {
  switch (expr.kind) {
    case 'num':
      return [{ coeff: expr.value, vars: new Map() }]
    case 'var':
      return [{ coeff: ONE, vars: new Map([[expr.name, 1]]) }]
    case 'add':
      return expr.terms.flatMap((term) => flatten(term))
    case 'mul': {
      let result: Monomial[] = [{ coeff: ONE, vars: new Map() }]
      for (const factor of expr.factors) {
        const factorTerms = flatten(factor)
        const next: Monomial[] = []
        for (const left of result) {
          for (const right of factorTerms) {
            next.push(multiplyMonomials(left, right))
          }
        }
        result = next
      }
      return result
    }
    case 'pow': {
      let result: Monomial[] = [{ coeff: ONE, vars: new Map() }]
      for (let step = 0; step < expr.exponent; step += 1) {
        const baseTerms = flatten(expr.base)
        const next: Monomial[] = []
        for (const left of result) {
          for (const right of baseTerms) {
            next.push(multiplyMonomials(left, right))
          }
        }
        result = next
      }
      return result
    }
  }
}

/**
 * Expand brackets: products are distributed and integer powers of sums are
 * multiplied out (binomial style).
 */
export function expand(expr: Expr): Expr {
  switch (expr.kind) {
    case 'num':
    case 'var':
      return expr
    case 'add':
      return { kind: 'add', terms: expr.terms.map((term) => expand(term)) }
    case 'mul': {
      const expanded = expr.factors.map((factor) => expand(factor))
      let terms: Expr[] = [{ kind: 'num', value: ONE }]
      for (const factor of expanded) {
        const next: Expr[] = []
        for (const left of terms) {
          if (factor.kind === 'add') {
            for (const right of factor.terms) {
              next.push({ kind: 'mul', factors: [left, right] })
            }
          } else {
            next.push({ kind: 'mul', factors: [left, factor] })
          }
        }
        terms = next
      }
      if (terms.length === 1) return terms[0]
      return { kind: 'add', terms }
    }
    case 'pow': {
      const base = expand(expr.base)
      if (expr.exponent === 0) return { kind: 'num', value: ONE }
      if (expr.exponent === 1) return base
      let result: Expr = { kind: 'num', value: ONE }
      for (let step = 0; step < expr.exponent; step += 1) {
        result = { kind: 'mul', factors: [result, base] }
      }
      return result
    }
  }
}

/** Combine like terms into a sorted list. */
export function collectTerms(expr: Expr): Monomial[] {
  const flat = flatten(expr)
  const grouped = new Map<string, Monomial>()
  for (const monomial of flat) {
    const key = monomialKey(monomial)
    const existing = grouped.get(key)
    if (existing) {
      grouped.set(key, { coeff: ratAdd(existing.coeff, monomial.coeff), vars: monomial.vars })
    } else {
      grouped.set(key, { coeff: monomial.coeff, vars: new Map(monomial.vars) })
    }
  }

  const result: Monomial[] = []
  for (const monomial of grouped.values()) {
    if (!ratIsZero(monomial.coeff)) result.push(monomial)
  }

  const degree = (monomial: Monomial): number => {
    let total = 0
    for (const power of monomial.vars.values()) total += power
    return total
  }
  result.sort((a, b) => {
    if (degree(a) !== degree(b)) return degree(b) - degree(a)
    return monomialKey(a).localeCompare(monomialKey(b))
  })
  return result
}

/** Render one monomial, e.g. "3x^2", "x/2", "-1" or "ab". */
export function formatMonomial(monomial: Monomial): string {
  const pieces: string[] = []
  const hasVariables = monomial.vars.size > 0
  if (monomial.coeff.d === 1) {
    if (monomial.coeff.n !== 1 || !hasVariables) pieces.push(String(monomial.coeff.n))
  } else {
    pieces.push(`(${ratToString(monomial.coeff)})`)
  }
  for (const [name, power] of [...monomial.vars.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    pieces.push(power === 1 ? name : `${name}^${power}`)
  }
  return pieces.join(' ').trim() || '0'
}

/** Render a list of monomials as a single polynomial string. */
export function formatPolynomial(monomials: Monomial[]): string {
  if (monomials.length === 0) return '0'
  let output = ''
  monomials.forEach((monomial, index) => {
    const text = formatMonomial(monomial)
    const negative = monomial.coeff.n < 0
    const body = negative ? text.slice(1) : text
    if (index === 0) {
      output += negative ? `-${body}` : body
    } else {
      output += negative ? ` - ${body}` : ` + ${body}`
    }
  })
  return output
}

export interface SimplifyResult {
  input: string
  expanded: string
  collected: string
  steps: string[]
}

/** Expand brackets and collect like terms, keeping the intermediate steps. */
export function simplifyExpression(source: string): SimplifyResult {
  const expr = parseExpression(source)
  const expandedExpr = expand(expr)
  const expandedTerms = flatten(expandedExpr)
  const collected = collectTerms(expandedExpr)
  return {
    input: source.trim(),
    expanded: expandedTerms.map((monomial) => formatMonomial(monomial)).join(' + '),
    collected: formatPolynomial(collected),
    steps: [
      `Start: ${source.trim()}`,
      `Expand brackets: ${expandedTerms.map((monomial) => formatMonomial(monomial)).join(' + ')}`,
      `Collect like terms: ${formatPolynomial(collected)}`,
    ],
  }
}

/* ------------------------------------------------------------------ */
/* Solvers                                                             */
/* ------------------------------------------------------------------ */

export interface LinearSolution {
  steps: string[]
  x: Rational
  xText: string
}

/** Solve ax + b = 0 with exact fractions. */
export function solveLinear(a: Rational, b: Rational): LinearSolution {
  if (ratIsZero(a)) {
    if (ratIsZero(b)) {
      throw new Error('Every value of x satisfies 0 = 0, so there are infinitely many solutions.')
    }
    throw new Error('The coefficient of x is 0, so this is not a linear equation.')
  }
  const x = ratDiv(ratNeg(b), a)
  return {
    steps: [
      'Start: ax + b = 0',
      'Subtract b from both sides: ax = −b',
      `Divide both sides by a: x = −(${ratToString(b)}) ÷ (${ratToString(a)})`,
      `x = ${ratToString(x)}`,
    ],
    x,
    xText: ratToString(x),
  }
}

export interface QuadraticRoot {
  /** The exact root when the discriminant is a perfect square, otherwise null. */
  exact: Rational | null
  /** A decimal approximation. */
  approximate: number
  /** The text shown to the user. */
  text: string
}

export interface QuadraticSolution {
  discriminant: Rational
  discriminantText: string
  kind: 'two-real' | 'one-real' | 'complex'
  roots: QuadraticRoot[]
  vertex: { x: number; y: number }
  factorisation: string | null
  steps: string[]
}

/** The exact square root of a rational, or null when it is irrational. */
export function rationalSquareRoot(value: Rational): Rational | null {
  if (value.n < 0) return null
  const numeratorRoot = Math.sqrt(value.n)
  const denominatorRoot = Math.sqrt(value.d)
  if (!Number.isInteger(numeratorRoot) || !Number.isInteger(denominatorRoot)) return null
  if (numeratorRoot * numeratorRoot !== value.n) return null
  if (denominatorRoot * denominatorRoot !== value.d) return null
  return rat(numeratorRoot, denominatorRoot)
}

function round(value: number, decimals = 6): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/** Solve ax² + bx + c = 0 and show the working. */
export function solveQuadratic(a: Rational, b: Rational, c: Rational): QuadraticSolution {
  if (ratIsZero(a)) {
    throw new Error('The coefficient of x² is 0, so use the linear solver instead.')
  }

  const discriminant = ratSub(ratMul(b, b), ratMul(rat(4), ratMul(a, c)))
  const discriminantNumber = ratToNumber(discriminant)
  const steps = [
    'Start: ax² + bx + c = 0',
    `Discriminant Δ = b² − 4ac = (${ratToString(b)})² − 4(${ratToString(a)})(${ratToString(c)}) = ${ratToString(discriminant)}`,
  ]

  const squareRoot = rationalSquareRoot(discriminant)
  const denominator = ratMul(rat(2), a)
  const vertex = {
    x: ratToNumber(ratDiv(ratNeg(b), denominator)),
    y: ratToNumber(ratDiv(ratNeg(discriminant), ratMul(rat(4), a))),
  }

  if (discriminantNumber > 0) {
    steps.push('Δ > 0, so there are two real roots.')
    steps.push(`x = (−b ± √Δ) ÷ 2a = (−(${ratToString(b)}) ± √(${ratToString(discriminant)})) ÷ (${ratToString(denominator)})`)
    const rootValues = squareRoot
      ? [ratDiv(ratAdd(ratNeg(b), squareRoot), denominator), ratDiv(ratSub(ratNeg(b), squareRoot), denominator)]
      : null
    const approximate = [
      (-ratToNumber(b) + Math.sqrt(discriminantNumber)) / ratToNumber(denominator),
      (-ratToNumber(b) - Math.sqrt(discriminantNumber)) / ratToNumber(denominator),
    ]
    const roots: QuadraticRoot[] = [0, 1].map((index) => ({
      exact: rootValues ? rootValues[index] : null,
      approximate: round(approximate[index]),
      text: rootValues
        ? ratToString(rootValues[index])
        : `(${round(approximate[index])})`,
    }))
    const factorisation = rootValues
      ? `${ratToString(a)}(x − ${ratToString(rootValues[1])})(x − ${ratToString(rootValues[0])})`
      : null
    steps.push(`Roots: x = ${roots[0].text} and x = ${roots[1].text}`)
    return {
      discriminant,
      discriminantText: ratToString(discriminant),
      kind: 'two-real',
      roots,
      vertex,
      factorisation,
      steps,
    }
  }

  if (discriminantNumber === 0) {
    steps.push('Δ = 0, so there is one repeated real root.')
    const root = ratDiv(ratNeg(b), denominator)
    steps.push(`x = −b ÷ 2a = −(${ratToString(b)}) ÷ (${ratToString(denominator)}) = ${ratToString(root)}`)
    return {
      discriminant,
      discriminantText: ratToString(discriminant),
      kind: 'one-real',
      roots: [{ exact: root, approximate: round(ratToNumber(root)), text: ratToString(root) }],
      vertex,
      factorisation: `${ratToString(a)}(x − ${ratToString(root)})²`,
      steps,
    }
  }

  steps.push('Δ < 0, so the roots are complex conjugates.')
  const magnitude = Math.sqrt(-discriminantNumber)
  const realPart = -ratToNumber(b) / ratToNumber(denominator)
  const imaginaryPart = magnitude / Math.abs(ratToNumber(denominator))
  const roots: QuadraticRoot[] = [
    {
      exact: null,
      approximate: round(realPart),
      text: `${round(realPart)} ± ${round(Math.abs(imaginaryPart))}i`,
    },
  ]
  steps.push(`Roots: x = ${roots[0].text}`)
  return {
    discriminant,
    discriminantText: ratToString(discriminant),
    kind: 'complex',
    roots,
    vertex,
    factorisation: null,
    steps,
  }
}
