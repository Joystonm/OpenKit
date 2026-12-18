import { useMemo, useState } from 'react'
import { StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { MathShell, MatrixView, Note, TextAreaField, Working, splitTokens } from './ui'

/* ------------------------------------------------------------------ */
/* Exact rational arithmetic                                          */
/* ------------------------------------------------------------------ */

/** A fraction kept in lowest terms with a positive denominator. */
interface Fraction {
  numerator: bigint
  denominator: bigint
}

function makeFraction(numerator: bigint, denominator: bigint): Fraction {
  if (denominator === 0n) throw new Error('Division by zero')
  let n = numerator
  let d = denominator
  if (d < 0n) {
    n = -n
    d = -d
  }
  let a = n < 0n ? -n : n
  let b = d
  while (b !== 0n) {
    const t = a % b
    a = b
    b = t
  }
  const gcd = a === 0n ? 1n : a
  return { numerator: n / gcd, denominator: d / gcd }
}

function subtractFractions(x: Fraction, y: Fraction): Fraction {
  return makeFraction(
    x.numerator * y.denominator - y.numerator * x.denominator,
    x.denominator * y.denominator,
  )
}

function multiplyFractions(x: Fraction, y: Fraction): Fraction {
  return makeFraction(x.numerator * y.numerator, x.denominator * y.denominator)
}

function divideFractions(x: Fraction, y: Fraction): Fraction {
  return makeFraction(x.numerator * y.denominator, x.denominator * y.numerator)
}

function fractionIsZero(value: Fraction): boolean {
  return value.numerator === 0n
}

function fractionText(value: Fraction): string {
  if (value.denominator === 1n) return value.numerator.toString()
  return `${value.numerator.toString()}/${value.denominator.toString()}`
}

function fractionToNumber(value: Fraction): number {
  return Number(value.numerator) / Number(value.denominator)
}

/* ------------------------------------------------------------------ */
/* Matrix parsing                                                      */
/* ------------------------------------------------------------------ */

/** Parse a decimal token such as "-2.5" into an exact fraction. */
function parseTokenFraction(token: string): Fraction | null {
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(token)) return null
  const negative = token.trim().startsWith('-')
  const magnitude = token.trim().replace(/^[+-]/, '')
  const [mantissa = '0', exponentText] = magnitude.split(/[eE]/)
  const exponent = exponentText ? Number(exponentText) : 0
  const [integerPart = '0', fractionPart = ''] = mantissa.split('.')
  const digits = `${integerPart}${fractionPart}`.replace(/^0+(?=\d)/, '') || '0'
  let numerator = BigInt(digits)
  let denominator = 10n ** BigInt(fractionPart.length)
  if (exponent > 0) numerator *= 10n ** BigInt(exponent)
  if (exponent < 0) denominator *= 10n ** BigInt(-exponent)
  return makeFraction(negative ? -numerator : numerator, denominator)
}

/** Parse a matrix written as rows of space or comma separated numbers. */
export function parseMatrix(text: string): {
  matrix: Fraction[][]
  error: string | null
} {
  const rows = text
    .split(/\r\n|\r|\n/)
    .map((row) => row.trim())
    .filter((row) => row.length > 0)

  if (rows.length === 0) {
    return {
      matrix: [],
      error: 'Enter a matrix — one row per line, values separated by spaces.',
    }
  }

  const matrix: Fraction[][] = []
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const tokens = splitTokens(rows[rowIndex])
    if (tokens.length === 0) continue
    const values: Fraction[] = []
    for (const token of tokens) {
      const value = parseTokenFraction(token)
      if (!value) {
        return { matrix: [], error: `"${token}" on row ${rowIndex + 1} is not a number.` }
      }
      values.push(value)
    }
    matrix.push(values)
  }

  if (matrix.length === 0) {
    return { matrix: [], error: 'Enter a matrix — one row per line, values separated by spaces.' }
  }

  const width = matrix[0].length
  for (let rowIndex = 0; rowIndex < matrix.length; rowIndex += 1) {
    if (matrix[rowIndex].length !== width) {
      return {
        matrix: [],
        error: `Row ${rowIndex + 1} has ${matrix[rowIndex].length} value(s) but row 1 has ${width}. Every row must have the same number of values.`,
      }
    }
  }

  if (matrix.length !== width) {
    return {
      matrix: [],
      error: `A determinant needs a square matrix. Yours is ${matrix.length} × ${width}.`,
    }
  }

  if (matrix.length > 10) {
    return {
      matrix: [],
      error: 'Keep the matrix at 10 × 10 or smaller so the row reduction stays readable.',
    }
  }

  return { matrix, error: null }
}

/* ------------------------------------------------------------------ */
/* Determinant via Gaussian elimination with partial pivoting           */
/* ------------------------------------------------------------------ */

function rowText(row: Fraction[]): string {
  return `[${row.map(fractionText).join(', ')}]`
}

interface DeterminantResult {
  determinant: Fraction
  steps: string[]
  echelon: Fraction[][]
  swaps: number
  singular: boolean
}

/**
 * Reduce the matrix to upper-triangular form with partial pivoting. The
 * determinant is the product of the diagonal, with a sign flip for each row
 * swap. All arithmetic is exact rational arithmetic, so the answer is never
 * affected by floating-point rounding.
 */
export function determinant(matrix: Fraction[][]): DeterminantResult {
  const n = matrix.length
  const work = matrix.map((row) => [...row])
  const steps: string[] = []
  let sign = 1
  let swaps = 0

  steps.push(`Matrix is ${n} × ${n}.`)

  for (let column = 0; column < n - 1; column += 1) {
    // Partial pivoting: use the largest absolute value in this column.
    // The choice of pivot only affects which row is swapped, so comparing the
    // magnitudes as plain numbers is safe — the arithmetic itself stays exact.
    let pivotRow = column
    for (let row = column + 1; row < n; row += 1) {
      if (
        Math.abs(fractionToNumber(work[row][column])) >
        Math.abs(fractionToNumber(work[pivotRow][column]))
      ) {
        pivotRow = row
      }
    }

    if (fractionIsZero(work[pivotRow][column])) {
      steps.push(
        `Column ${column + 1}: every entry at or below the diagonal is zero, so the matrix is singular and det = 0.`,
      )
      return {
        determinant: makeFraction(0n, 1n),
        steps,
        echelon: work,
        swaps,
        singular: true,
      }
    }

    if (pivotRow !== column) {
      const temp = work[column]
      work[column] = work[pivotRow]
      work[pivotRow] = temp
      sign = -sign
      swaps += 1
      steps.push(
        `Column ${column + 1}: swap row ${column + 1} with row ${pivotRow + 1} so the largest pivot is used. This flips the sign.`,
      )
      steps.push(`  Rows are now ${rowText(work[column])} / ${rowText(work[pivotRow])}`)
    }

    for (let row = column + 1; row < n; row += 1) {
      if (fractionIsZero(work[row][column])) continue
      const factor = divideFractions(work[row][column], work[column][column])
      steps.push(
        `Row ${row + 1} ← Row ${row + 1} − (${fractionText(factor)} × Row ${column + 1})`,
      )
      for (let k = 0; k < n; k += 1) {
        work[row][k] = subtractFractions(
          work[row][k],
          multiplyFractions(factor, work[column][k]),
        )
      }
      steps.push(`  gives ${rowText(work[row])}`)
    }
  }

  const diagonal = work.map((row, index) => row[index])
  steps.push('Upper-triangular form:')
  work.forEach((row) => steps.push(`  ${rowText(row)}`))

  let product = makeFraction(1n, 1n)
  diagonal.forEach((value) => {
    product = multiplyFractions(product, value)
  })
  const finalValue = sign < 0 ? makeFraction(-product.numerator, product.denominator) : product
  steps.push(
    `det = ${sign < 0 ? '−' : ''}(${diagonal.map(fractionText).join(' × ')}) = ${fractionText(finalValue)}`,
  )
  if (swaps > 0) {
    steps.push(`(${swaps} row swap${swaps === 1 ? '' : 's'} changed the sign.)`)
  }

  const singular = diagonal.some((value) => fractionIsZero(value))

  return { determinant: finalValue, steps, echelon: work, swaps, singular }
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

function MatrixDeterminantTool() {
  const [text, setText] = useState('1 2\n3 4')

  const parsed = useMemo(() => parseMatrix(text), [text])

  const result = useMemo(() => {
    if (parsed.error) return null
    const computed = determinant(parsed.matrix)
    const report = [
      `det = ${fractionText(computed.determinant)}`,
      '',
      ...computed.steps,
    ].join('\n')
    return { computed, report }
  }, [parsed])

  const numericMatrix = useMemo(
    () =>
      parsed.matrix.map((row) =>
        row.map((value) => {
          const numeric = fractionToNumber(value)
          return Number.isInteger(numeric) ? String(numeric) : String(Number(numeric.toFixed(8)))
        }),
      ),
    [parsed.matrix],
  )

  return (
    <MathShell
      inputTitle="Matrix"
      outputTitle="Determinant"
      error={parsed.error}
      input={
        <>
          <TextAreaField
            label="Rows of numbers"
            value={text}
            onChange={setText}
            rows={6}
            placeholder={'1 2\n3 4'}
            hint="One row per line. Values may be separated by spaces or commas."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setText('1 2\n3 4')}>
              Reset
            </Button>
            <Button variant="secondary" onClick={() => setText('6 1 1\n4 -2 5\n2 8 7')}>
              3 × 3
            </Button>
            <Button variant="secondary" onClick={() => setText('2 3\n4 6')}>
              Singular
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox
                label="Determinant"
                value={fractionText(result.computed.determinant)}
                tone="yellow"
              />
              <StatBox
                label="Size"
                value={`${parsed.matrix.length} × ${parsed.matrix.length}`}
                tone="blue"
              />
              <StatBox label="Row swaps" value={result.computed.swaps} tone="mint" />
              <StatBox
                label="Type"
                value={result.computed.singular ? 'Singular' : 'Non-singular'}
              />
            </StatRow>
            <div className="border-2 border-ink bg-card p-3">
              <h3 className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
                Original matrix
              </h3>
              <div className="mt-2">
                <MatrixView matrix={numericMatrix} />
              </div>
            </div>
            <Note tone="mint">
              The determinant is the product of the diagonal once the matrix has been reduced to
              upper-triangular form. Row swaps flip its sign. Everything is computed with exact
              rational arithmetic, so no rounding creeps in.
            </Note>
            <Working steps={result.computed.steps} title="Row reduction" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function MatrixTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'matrix-determinant':
      return <MatrixDeterminantTool />
    default:
      return null
  }
}
