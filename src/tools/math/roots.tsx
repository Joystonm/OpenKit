import { useMemo, useState } from 'react'
import { StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { Field, MathShell, Note, Working, fmt, parseDecimalString } from './ui'

/* ------------------------------------------------------------------ */
/* Square root (Newton's method)                                       */
/* ------------------------------------------------------------------ */

/** Is n a perfect square of a whole number? */
function perfectSquareRoot(n: number): number | null {
  if (!Number.isInteger(n) || n < 0) return null
  const root = Math.round(Math.sqrt(n))
  if (root * root === n) return root
  return null
}

function SquareRootTool() {
  const [value, setValue] = useState('16')
  const [decimals, setDecimals] = useState('6')

  const parsed = useMemo(() => {
    const n = parseDecimalString(value)
    if (n === null) return { error: 'Enter a number to take the square root of.' }
    if (n < 0) {
      return { error: 'The square root of a negative number is not a real number.' }
    }
    const places = Number(decimals)
    if (!Number.isInteger(places) || places < 0 || places > 15) {
      return { error: 'Enter a number of decimal places between 0 and 15.' }
    }
    return { error: null as string | null, n, places }
  }, [value, decimals])

  const result = useMemo(() => {
    if (parsed.error || parsed.n === undefined || parsed.places === undefined) return null
    const { n, places } = parsed
    const steps: string[] = []
    steps.push('Newton’s method: x(k+1) = (x(k) + N ÷ x(k)) ÷ 2')

    let x = n > 0 ? n : 1
    let converged = false
    if (n === 0) {
      steps.push('√0 = 0 exactly, so the iteration is not needed.')
      x = 0
      converged = true
    } else {
      steps.push(`Start with x₀ = ${fmt(x, 10)}`)
      // Starting from x₀ = N the first steps roughly halve the value, so a
      // generous cap is needed before the quadratic phase kicks in.
      for (let k = 1; k <= 200; k += 1) {
        const next = (x + n / x) / 2
        steps.push(
          `x${toSubscript(k)} = (${fmt(x, 12)} + ${fmt(n, 10)} ÷ ${fmt(x, 12)}) ÷ 2 = ${fmt(next, 14)}`,
        )
        if (Math.abs(next - x) < 1e-15 * Math.max(1, next)) {
          x = next
          converged = true
          break
        }
        x = next
      }
    }
    if (!converged) {
      // Only reachable for astronomically large inputs, where the iteration
      // is still creeping down. Say so plainly and finish with the exact
      // floating-point root rather than a half-converged guess.
      steps.push('After 200 iterations the values are still creeping down, so the built-in square root is used for the final digits.')
      x = Math.sqrt(n)
    } else if (n !== 0) {
      steps.push('The values settle, so the iteration has converged.')
    }

    const exact = perfectSquareRoot(n)
    if (exact !== null) {
      steps.push(`${n} is a perfect square: ${exact} × ${exact} = ${n}.`)
    }

    const rounded = Math.round(x * 10 ** places) / 10 ** places
    steps.push(`Rounded to ${places} decimal place${places === 1 ? '' : 's'}: ${fmt(rounded, places)}`)

    const report = [
      `√${n} = ${fmt(rounded, places)}`,
      exact !== null ? `Exact answer: ${exact}` : 'Not a perfect square — the answer is irrational.',
      '',
      ...steps,
    ].join('\n')
    return { value: x, rounded, exact, steps, report, places }
  }, [parsed])

  return (
    <MathShell
      inputTitle="Number"
      outputTitle="Square root"
      error={parsed.error}
      input={
        <>
          <Field
            label="Number"
            value={value}
            onChange={setValue}
            inputMode="decimal"
            placeholder="16"
            hint="Must be zero or positive."
          />
          <Field
            label="Decimal places"
            value={decimals}
            onChange={setDecimals}
            inputMode="numeric"
            placeholder="6"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setValue('16')
                setDecimals('6')
              }}
            >
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setValue('2')
              }}
            >
              √2
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setValue('1000000')
              }}
            >
              √1,000,000
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox label="√N" value={fmt(result.rounded, result.places)} tone="yellow" />
              <StatBox
                label="Exact"
                value={result.exact !== null ? result.exact : 'Irrational'}
                tone="blue"
              />
              <StatBox
                label="Check"
                value={
                  result.exact !== null
                    ? fmt(result.rounded * result.rounded, 10)
                    : '—'
                }
                hint="squared back"
              />
              <StatBox label="Decimals" value={result.places} tone="mint" />
            </StatRow>
            <Note tone="mint">
              {result.exact !== null
                ? `${result.exact} × ${result.exact} = ${result.exact * result.exact}, so the answer is exact.`
                : 'This number is not a perfect square, so its square root is irrational and the decimal never ends.'}
            </Note>
            <Working steps={result.steps} title="Newton's iteration" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Pythagorean theorem                                                 */
/* ------------------------------------------------------------------ */

type PythagorasMode = 'hypotenuse' | 'leg'

function PythagoreanTool() {
  const [mode, setMode] = useState<PythagorasMode>('hypotenuse')
  const [a, setA] = useState('3')
  const [b, setB] = useState('4')
  const [c, setC] = useState('5')

  const parsed = useMemo(() => {
    const first = parseDecimalString(a)
    if (first === null) return { error: 'Enter a number for the first side.' }
    const second = parseDecimalString(b)
    if (second === null) return { error: 'Enter a number for the second side.' }
    const third = parseDecimalString(c)
    if (third === null) return { error: 'Enter a number for the hypotenuse.' }
    return { error: null as string | null, first, second, third }
  }, [a, b, c])

  const result = useMemo<{
    error: string | null
    report: string
    steps: string[]
    a?: number
    b?: number
    c?: number
    perimeter?: number
    area?: number
    valid?: boolean
  }>(() => {
    if (parsed.error || parsed.first === undefined || parsed.second === undefined || parsed.third === undefined) {
      return { error: parsed.error, report: '', steps: [] }
    }
    const { first, second, third } = parsed
    const steps: string[] = []

    if (mode === 'hypotenuse') {
      if (first <= 0 || second <= 0) {
        return { error: 'Both legs must be greater than zero.', report: '', steps: [] }
      }
      steps.push('Pythagoras’ theorem: a² + b² = c²')
      steps.push(`a = ${fmt(first, 10)}, b = ${fmt(second, 10)}`)
      steps.push(
        `c² = ${fmt(first, 10)}² + ${fmt(second, 10)}² = ${fmt(first * first, 10)} + ${fmt(second * second, 10)} = ${fmt(
          first * first + second * second,
          10,
        )}`,
      )
      const hypotenuse = Math.sqrt(first * first + second * second)
      steps.push(`c = √${fmt(first * first + second * second, 10)} = ${fmt(hypotenuse, 10)}`)
      steps.push(
        `Check: ${fmt(first, 10)}² + ${fmt(second, 10)}² = ${fmt(first * first + second * second, 10)} and ${fmt(
          hypotenuse,
          10,
        )}² = ${fmt(hypotenuse * hypotenuse, 10)}.`,
      )
      const perimeter = first + second + hypotenuse
      const area = (first * second) / 2
      steps.push(`Perimeter = ${fmt(first, 10)} + ${fmt(second, 10)} + ${fmt(hypotenuse, 10)} = ${fmt(perimeter, 10)}`)
      steps.push(`Area = ½ × ${fmt(first, 10)} × ${fmt(second, 10)} = ${fmt(area, 10)}`)
      const report = [
        `Hypotenuse c = ${fmt(hypotenuse, 10)}`,
        `Perimeter = ${fmt(perimeter, 10)}`,
        `Area = ${fmt(area, 10)}`,
        '',
        ...steps,
      ].join('\n')
      return {
        error: null,
        report,
        steps,
        a: first,
        b: second,
        c: hypotenuse,
        perimeter,
        area,
        valid: true,
      }
    }

    // Solve for a leg.
    if (third <= 0) {
      return { error: 'The hypotenuse must be greater than zero.', report: '', steps: [] }
    }
    if (second <= 0) {
      return { error: 'The known leg must be greater than zero.', report: '', steps: [] }
    }
    if (second >= third) {
      return {
        error: `A right triangle needs the hypotenuse (${fmt(third, 10)}) to be longer than the leg (${fmt(
          second,
          10,
        )}).`,
        report: '',
        steps: [],
      }
    }
    steps.push('Pythagoras’ theorem: a² + b² = c²')
    steps.push(`Solve for a: a² = c² − b²`)
    steps.push(
      `a² = ${fmt(third, 10)}² − ${fmt(second, 10)}² = ${fmt(third * third, 10)} − ${fmt(second * second, 10)} = ${fmt(
        third * third - second * second,
        10,
      )}`,
    )
    const leg = Math.sqrt(third * third - second * second)
    steps.push(`a = √${fmt(third * third - second * second, 10)} = ${fmt(leg, 10)}`)
    steps.push(
      `Check: ${fmt(leg, 10)}² + ${fmt(second, 10)}² = ${fmt(leg * leg + second * second, 10)} = ${fmt(
        third * third,
        10,
      )} = c².`,
    )
    const perimeter = leg + second + third
    const area = (leg * second) / 2
    steps.push(`Perimeter = ${fmt(perimeter, 10)}, Area = ½ × ${fmt(leg, 10)} × ${fmt(second, 10)} = ${fmt(area, 10)}`)
    const report = [
      `Missing leg a = ${fmt(leg, 10)}`,
      `Perimeter = ${fmt(perimeter, 10)}`,
      `Area = ${fmt(area, 10)}`,
      '',
      ...steps,
    ].join('\n')
    return {
      error: null,
      report,
      steps,
      a: leg,
      b: second,
      c: third,
      perimeter,
      area,
      valid: true,
    }
  }, [parsed, mode])

  return (
    <MathShell
      inputTitle="Right triangle"
      outputTitle="Missing side"
      error={result.error}
      settings={
        <div className="flex flex-wrap gap-2">
          <Button
            variant={mode === 'hypotenuse' ? 'primary' : 'default'}
            onClick={() => setMode('hypotenuse')}
          >
            Find the hypotenuse
          </Button>
          <Button variant={mode === 'leg' ? 'primary' : 'default'} onClick={() => setMode('leg')}>
            Find a leg
          </Button>
        </div>
      }
      input={
        <>
          {mode === 'hypotenuse' ? (
            <>
              <Field label="Leg a" value={a} onChange={setA} inputMode="decimal" placeholder="3" />
              <Field label="Leg b" value={b} onChange={setB} inputMode="decimal" placeholder="4" />
            </>
          ) : (
            <>
              <Field
                label="Known leg b"
                value={b}
                onChange={setB}
                inputMode="decimal"
                placeholder="4"
              />
              <Field
                label="Hypotenuse c"
                value={c}
                onChange={setC}
                inputMode="decimal"
                placeholder="5"
                hint="The hypotenuse must be longer than the known leg."
              />
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setMode('hypotenuse')
                setA('3')
                setB('4')
                setC('5')
              }}
            >
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setMode('leg')
                setB('4')
                setC('5')
              }}
            >
              Example
            </Button>
          </div>
        </>
      }
      output={
        result && !result.error ? (
          <>
            <StatRow>
              <StatBox label="a" value={fmt(result.a ?? 0, 10)} tone="yellow" />
              <StatBox label="b" value={fmt(result.b ?? 0, 10)} tone="blue" />
              <StatBox label="c (hypotenuse)" value={fmt(result.c ?? 0, 10)} tone="mint" />
              <StatBox label="Perimeter" value={fmt(result.perimeter ?? 0, 10)} />
              <StatBox label="Area" value={fmt(result.area ?? 0, 10)} tone="coral" />
            </StatRow>
            <Note tone="mint">
              In a right-angled triangle the square of the hypotenuse equals the sum of the squares of
              the two legs.
            </Note>
            <Working steps={result.steps} title="Working" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Quadratic equation solver                                           */
/* ------------------------------------------------------------------ */

function QuadraticTool() {
  const [a, setA] = useState('1')
  const [b, setB] = useState('-5')
  const [c, setC] = useState('6')

  const parsed = useMemo(() => {
    const first = parseDecimalString(a)
    if (first === null) return { error: 'Enter a number for a.' }
    const second = parseDecimalString(b)
    if (second === null) return { error: 'Enter a number for b.' }
    const third = parseDecimalString(c)
    if (third === null) return { error: 'Enter a number for c.' }
    return { error: null as string | null, first, second, third }
  }, [a, b, c])

  const result = useMemo<{
    error: string | null
    report: string
    steps: string[]
    linear: boolean
    root?: number
    root1?: number
    root2?: number
    imaginary?: number
    discriminant?: number
    vertexX?: number
    vertexY?: number
    complex: boolean
    repeated: boolean
  }>(() => {
    if (parsed.error || parsed.first === undefined || parsed.second === undefined || parsed.third === undefined) {
      return {
        error: parsed.error,
        report: '',
        steps: [],
        linear: false,
        complex: false,
        repeated: false,
      }
    }
    const { first, second, third } = parsed
    const steps: string[] = []

    if (first === 0) {
      if (second === 0) {
        return {
          error:
            third === 0
              ? 'With a = 0, b = 0 and c = 0 the equation 0 = 0 is true for every x.'
              : 'With a = 0 and b = 0 the equation reduces to c = 0, which is false — there is no solution.',
          report: '',
          steps,
          linear: false,
          complex: false,
          repeated: false,
        }
      }
      const root = -third / second
      steps.push('a = 0, so this is not a quadratic — it is the linear equation bx + c = 0.')
      steps.push(`x = −c ÷ b = −(${fmt(third, 10)}) ÷ ${fmt(second, 10)} = ${fmt(root, 10)}`)
      const report = [`Linear equation — x = ${fmt(root, 10)}`, '', ...steps].join('\n')
      return { error: null, report, steps, linear: true, root, complex: false, repeated: false }
    }

    steps.push(`Quadratic formula: x = (−b ± √(b² − 4ac)) ÷ 2a`)
    steps.push(`a = ${fmt(first, 10)}, b = ${fmt(second, 10)}, c = ${fmt(third, 10)}`)
    const discriminant = second * second - 4 * first * third
    steps.push(
      `Discriminant Δ = b² − 4ac = ${fmt(second * second, 10)} − (4 × ${fmt(first, 10)} × ${fmt(third, 10)}) = ${fmt(
        discriminant,
        10,
      )}`,
    )

    const denominator = 2 * first
    const vertexX = -second / denominator
    const vertexY = first * vertexX * vertexX + second * vertexX + third
    steps.push(`Vertex: x = −b ÷ 2a = −(${fmt(second, 10)}) ÷ ${fmt(denominator, 10)} = ${fmt(vertexX, 10)}`)
    steps.push(`y = a(${fmt(vertexX, 10)})² + b(${fmt(vertexX, 10)}) + c = ${fmt(vertexY, 10)}`)

    if (discriminant > 0) {
      const sqrtDelta = Math.sqrt(discriminant)
      const root1 = (-second + sqrtDelta) / denominator
      const root2 = (-second - sqrtDelta) / denominator
      steps.push(`Δ > 0, so there are two distinct real roots. √Δ = ${fmt(sqrtDelta, 12)}`)
      steps.push(
        `x₁ = (−(${fmt(second, 10)}) + ${fmt(sqrtDelta, 12)}) ÷ ${fmt(denominator, 10)} = ${fmt(root1, 12)}`,
      )
      steps.push(
        `x₂ = (−(${fmt(second, 10)}) − ${fmt(sqrtDelta, 12)}) ÷ ${fmt(denominator, 10)} = ${fmt(root2, 12)}`,
      )
      const report = [
        `x₁ = ${fmt(root1, 12)}`,
        `x₂ = ${fmt(root2, 12)}`,
        `Vertex: (${fmt(vertexX, 10)}, ${fmt(vertexY, 10)})`,
        '',
        ...steps,
      ].join('\n')
      return {
        error: null,
        report,
        steps,
        discriminant,
        root1,
        root2,
        vertexX,
        vertexY,
        complex: false,
        repeated: false,
        linear: false,

      }
    }

    if (discriminant === 0) {
      const root = -second / denominator
      steps.push('Δ = 0, so there is one repeated real root.')
      steps.push(`x = −b ÷ 2a = −(${fmt(second, 10)}) ÷ ${fmt(denominator, 10)} = ${fmt(root, 12)}`)
      const report = [
        `x = ${fmt(root, 12)} (repeated root)`,
        `Vertex: (${fmt(vertexX, 10)}, ${fmt(vertexY, 10)})`,
        '',
        ...steps,
      ].join('\n')
      return {
        error: null,
        report,
        steps,
        discriminant,
        root1: root,
        root2: root,
        vertexX,
        vertexY,
        complex: false,
        repeated: true,
        linear: false,

      }
    }

    // Complex roots — the pair {p + qi, p − qi} is the same for either sign
    // of the denominator, so the imaginary part is kept positive.
    const sqrtDelta = Math.sqrt(-discriminant)
    const realPart = -second / denominator
    const imaginaryPart = sqrtDelta / Math.abs(denominator)
    steps.push(`Δ < 0, so there are no real roots — the roots are complex.`)
    steps.push(`√|Δ| = √${fmt(-discriminant, 10)} = ${fmt(sqrtDelta, 12)}`)
    steps.push(`x = ${fmt(realPart, 12)} ± ${fmt(imaginaryPart, 12)}i`)
    const report = [
      `x₁ = ${fmt(realPart, 12)} + ${fmt(imaginaryPart, 12)}i`,
      `x₂ = ${fmt(realPart, 12)} − ${fmt(imaginaryPart, 12)}i`,
      `Vertex: (${fmt(vertexX, 10)}, ${fmt(vertexY, 10)})`,
      '',
      ...steps,
    ].join('\n')
    return {
      error: null,
      report,
      steps,
      discriminant,
      root1: realPart,
      root2: realPart,
      imaginary: imaginaryPart,
      vertexX,
      vertexY,
      complex: true,
      repeated: false,
      linear: false,

    }
  }, [parsed])

  return (
    <MathShell
      inputTitle="Coefficients"
      outputTitle="Roots"
      error={result?.error ?? parsed.error}
      input={
        <>
          <Field label="a (x² coefficient)" value={a} onChange={setA} inputMode="decimal" placeholder="1" />
          <Field label="b (x coefficient)" value={b} onChange={setB} inputMode="decimal" placeholder="-5" />
          <Field label="c (constant)" value={c} onChange={setC} inputMode="decimal" placeholder="6" />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setA('1')
                setB('-5')
                setC('6')
              }}
            >
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setA('1')
                setB('0')
                setC('-4')
              }}
            >
              x² − 4
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setA('1')
                setB('2')
                setC('5')
              }}
            >
              No real roots
            </Button>
          </div>
          <p className="hint">The equation solved is ax² + bx + c = 0.</p>
        </>
      }
      output={
        result && !result.error ? (
          <>
            {result.linear ? (
              <>
                <div className="border-2 border-ink bg-accent-blue px-4 py-3 font-display text-lg font-bold">
                  Not a quadratic — a = 0, so x = {fmt(result.root ?? 0, 12)}
                </div>
                <StatRow>
                  <StatBox label="x" value={fmt(result.root ?? 0, 12)} tone="yellow" />
                </StatRow>
              </>
            ) : (
              <>
                <StatRow>
                  <StatBox
                    label="x₁"
                    value={
                      result.complex
                        ? `${fmt(result.root1 ?? 0, 12)} + ${fmt(result.imaginary ?? 0, 12)}i`
                        : fmt(result.root1 ?? 0, 12)
                    }
                    tone="yellow"
                  />
                  <StatBox
                    label="x₂"
                    value={
                      result.complex
                        ? `${fmt(result.root2 ?? 0, 12)} − ${fmt(result.imaginary ?? 0, 12)}i`
                        : fmt(result.root2 ?? 0, 12)
                    }
                    tone="blue"
                  />
                  <StatBox label="Discriminant" value={fmt(result.discriminant ?? 0, 10)} tone="mint" />
                  <StatBox
                    label="Vertex"
                    value={`(${fmt(result.vertexX ?? 0, 10)}, ${fmt(result.vertexY ?? 0, 10)})`}
                  />
                </StatRow>
                <Note tone={result.complex ? 'coral' : result.repeated ? 'yellow' : 'mint'}>
                  {result.complex
                    ? 'A negative discriminant means the parabola never crosses the x-axis, so the roots are complex.'
                    : result.repeated
                      ? 'A discriminant of zero means the parabola just touches the x-axis at one point.'
                      : 'A positive discriminant means the parabola crosses the x-axis twice.'}
                </Note>
              </>
            )}
            <Working steps={result.steps} title="Working" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Render a small positive integer as a Unicode subscript. */
function toSubscript(value: number): string {
  const digits = '₀₁₂₃₄₅₆₇₈₉'
  return String(value)
    .split('')
    .map((digit) => digits[Number(digit)] ?? digit)
    .join('')
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function RootsTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'square-root-calculator':
      return <SquareRootTool />
    case 'pythagorean-theorem':
      return <PythagoreanTool />
    case 'quadratic-equation-solver':
      return <QuadraticTool />
    default:
      return null
  }
}
