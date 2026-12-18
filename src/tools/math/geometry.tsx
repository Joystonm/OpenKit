import { useMemo, useState } from 'react'
import { StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { Field, MathShell, Note, Working, fmt, fmtFixed, parseDecimalString } from './ui'

const DEG = 180 / Math.PI

/* ------------------------------------------------------------------ */
/* Triangle calculator                                                 */
/* ------------------------------------------------------------------ */

type TriangleMode = 'sides' | 'sas'

function TriangleTool() {
  const [mode, setMode] = useState<TriangleMode>('sides')
  const [a, setA] = useState('3')
  const [b, setB] = useState('4')
  const [c, setC] = useState('5')
  const [angle, setAngle] = useState('60')

  const parsed = useMemo(() => {
    const first = parseDecimalString(a)
    if (first === null) return { error: 'Enter a number for side a.' }
    const second = parseDecimalString(b)
    if (second === null) return { error: 'Enter a number for side b.' }
    const third = parseDecimalString(c)
    if (third === null) return { error: 'Enter a number for side c.' }
    const included = parseDecimalString(angle)
    if (included === null) return { error: 'Enter the included angle in degrees.' }
    return { error: null as string | null, first, second, third, included }
  }, [a, b, c, angle])

  const result = useMemo<{
    error: string | null
    report: string
    steps: string[]
    perimeter?: number
    area?: number
    angleA?: number
    angleB?: number
    angleC?: number
    height?: number
    semi?: number
    thirdSide?: number
  }>(() => {
    if (
      parsed.error ||
      parsed.first === undefined ||
      parsed.second === undefined ||
      parsed.third === undefined ||
      parsed.included === undefined
    ) {
      return { error: parsed.error, report: '', steps: [] }
    }
    const { first, second, third, included } = parsed
    const steps: string[] = []

    if (mode === 'sides') {
      if (first <= 0 || second <= 0 || third <= 0) {
        return {
          error: 'Every side must be greater than zero.',
          steps,
          report: '',
        }
      }
      steps.push(`Sides: a = ${fmt(first, 10)}, b = ${fmt(second, 10)}, c = ${fmt(third, 10)}`)
      const sides = [first, second, third]
      const longest = Math.max(...sides)
      // Drop only one copy of the longest side — two sides may share the
      // maximum and both still count towards the triangle inequality.
      const other = [...sides]
      other.splice(other.indexOf(longest), 1)
      const sumOther = other.reduce((total, side) => total + side, 0)
      if (sumOther <= longest) {
        return {
          error: `These sides cannot form a triangle — ${fmt(sumOther, 10)} is not greater than ${fmt(
            longest,
            10,
          )}.`,
          steps,
          report: '',
        }
      }
      steps.push('Triangle inequality: the two shorter sides must add to more than the longest.')

      const perimeter = first + second + third
      const s = perimeter / 2
      steps.push(`Perimeter = ${fmt(first, 10)} + ${fmt(second, 10)} + ${fmt(third, 10)} = ${fmt(perimeter, 10)}`)
      steps.push(`s = perimeter ÷ 2 = ${fmt(s, 10)}`)
      steps.push("Heron's formula: Area = √(s × (s − a) × (s − b) × (s − c))")
      const areaTerm = s * (s - first) * (s - second) * (s - third)
      steps.push(
        `Area = √(${fmt(s, 10)} × ${fmt(s - first, 10)} × ${fmt(s - second, 10)} × ${fmt(s - third, 10)})`,
      )
      steps.push(`Area = √(${fmt(areaTerm, 10)}) = ${fmt(Math.sqrt(areaTerm), 10)}`)
      const area = Math.sqrt(areaTerm)

      const angleA = Math.acos(
        (second * second + third * third - first * first) / (2 * second * third),
      )
      const angleB = Math.acos(
        (first * first + third * third - second * second) / (2 * first * third),
      )
      const angleC = Math.PI - angleA - angleB
      steps.push('Angles by the law of cosines: A = arccos((b² + c² − a²) ÷ (2bc))')
      steps.push(
        `A = arccos((${fmt(second, 10)}² + ${fmt(third, 10)}² − ${fmt(first, 10)}²) ÷ (2 × ${fmt(
          second,
          10,
        )} × ${fmt(third, 10)})) = ${fmtFixed(angleA * DEG, 4)}°`,
      )
      steps.push(
        `B = arccos((${fmt(first, 10)}² + ${fmt(third, 10)}² − ${fmt(second, 10)}²) ÷ (2 × ${fmt(
          first,
          10,
        )} × ${fmt(third, 10)})) = ${fmtFixed(angleB * DEG, 4)}°`,
      )
      steps.push(`C = 180° − A − B = ${fmtFixed(angleC * DEG, 4)}°`)

      const height = (2 * area) / first
      steps.push(`Height from base a: h = 2 × Area ÷ a = ${fmt(2 * area, 10)} ÷ ${fmt(first, 10)} = ${fmt(height, 10)}`)

      const report = [
        `Sides: ${fmt(first, 10)}, ${fmt(second, 10)}, ${fmt(third, 10)}`,
        `Perimeter: ${fmt(perimeter, 10)}`,
        `Area: ${fmt(area, 10)}`,
        `Angles: ${fmtFixed(angleA * DEG, 4)}°, ${fmtFixed(angleB * DEG, 4)}°, ${fmtFixed(angleC * DEG, 4)}°`,
        `Height from a: ${fmt(height, 10)}`,
        '',
        ...steps,
      ].join('\n')
      return {
        error: null,
        report,
        steps,
        perimeter,
        area,
        angleA: angleA * DEG,
        angleB: angleB * DEG,
        angleC: angleC * DEG,
        height,
        semi: s,
      }
    }

    // Two sides plus the included angle (SAS).
    if (first <= 0 || second <= 0) {
      return { error: 'Every side must be greater than zero.', steps, report: '' }
    }
    if (included <= 0 || included >= 180) {
      return { error: 'The included angle must be between 0° and 180°.', steps, report: '' }
    }
    const radians = (included * Math.PI) / 180
    steps.push(`Sides a = ${fmt(first, 10)}, b = ${fmt(second, 10)}, included angle C = ${fmt(included, 10)}°`)
    steps.push('Law of cosines: c² = a² + b² − 2ab cos C')
    const cosTerm = 2 * first * second * Math.cos(radians)
    steps.push(
      `c² = ${fmt(first * first, 10)} + ${fmt(second * second, 10)} − ${fmt(cosTerm, 10)} = ${fmt(
        first * first + second * second - cosTerm,
        10,
      )}`,
    )
    const thirdSide = Math.sqrt(first * first + second * second - cosTerm)
    steps.push(`c = √${fmt(first * first + second * second - cosTerm, 10)} = ${fmt(thirdSide, 10)}`)
    steps.push('Area = ½ × a × b × sin C')
    const area = 0.5 * first * second * Math.sin(radians)
    steps.push(
      `Area = 0.5 × ${fmt(first, 10)} × ${fmt(second, 10)} × sin(${fmt(included, 10)}°) = ${fmt(area, 10)}`,
    )
    // The law of cosines is used for A rather than arcsin, which would be
    // ambiguous when the triangle has an obtuse angle.
    const angleA =
      Math.acos(
        (second * second + thirdSide * thirdSide - first * first) / (2 * second * thirdSide),
      ) * DEG
    const angleB = 180 - included - angleA
    steps.push(`A = arccos((b² + c² − a²) ÷ (2bc)) = ${fmtFixed(angleA, 4)}°`)
    steps.push(`B = 180° − C − A = ${fmtFixed(angleB, 4)}°`)
    const perimeter = first + second + thirdSide
    const report = [
      `Third side c: ${fmt(thirdSide, 10)}`,
      `Area: ${fmt(area, 10)}`,
      `Perimeter: ${fmt(perimeter, 10)}`,
      `Angles: ${fmtFixed(angleA, 4)}°, ${fmtFixed(angleB, 4)}°, ${fmt(included, 10)}°`,
      '',
      ...steps,
    ].join('\n')
    return {
      error: null,
      report,
      steps,
      perimeter,
      area,
      angleA,
      angleB,
      angleC: included,
      height: (2 * area) / first,
      thirdSide,
    }
  }, [parsed, mode])

  return (
    <MathShell
      inputTitle="Triangle"
      outputTitle="Measurements"
      error={result?.error ?? parsed.error}
      settings={
        <div className="flex flex-wrap gap-2">
          <Button
            variant={mode === 'sides' ? 'primary' : 'default'}
            onClick={() => setMode('sides')}
          >
            Three sides
          </Button>
          <Button
            variant={mode === 'sas' ? 'primary' : 'default'}
            onClick={() => setMode('sas')}
          >
            Two sides + included angle
          </Button>
        </div>
      }
      input={
        <>
          <Field label="Side a" value={a} onChange={setA} inputMode="decimal" placeholder="3" />
          <Field label="Side b" value={b} onChange={setB} inputMode="decimal" placeholder="4" />
          {mode === 'sides' ? (
            <Field label="Side c" value={c} onChange={setC} inputMode="decimal" placeholder="5" />
          ) : (
            <Field
              label="Included angle C (degrees)"
              value={angle}
              onChange={setAngle}
              inputMode="decimal"
              placeholder="60"
            />
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setMode('sides')
                setA('3')
                setB('4')
                setC('5')
                setAngle('60')
              }}
            >
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setMode('sides')
                setA('5')
                setB('12')
                setC('13')
              }}
            >
              5-12-13
            </Button>
          </div>
        </>
      }
      output={
        result && !result.error ? (
          <>
            <StatRow>
              <StatBox label="Area" value={fmt(result.area ?? 0, 10)} tone="yellow" />
              <StatBox label="Perimeter" value={fmt(result.perimeter ?? 0, 10)} tone="blue" />
              <StatBox label="Angle A" value={`${fmtFixed(result.angleA ?? 0, 3)}°`} tone="coral" />
              <StatBox label="Angle B" value={`${fmtFixed(result.angleB ?? 0, 3)}°`} tone="mint" />
              <StatBox label="Angle C" value={`${fmtFixed(result.angleC ?? 0, 3)}°`} />
              <StatBox label="Height from a" value={fmt(result.height ?? 0, 10)} />
            </StatRow>
            <Note tone="mint">
              Heron's formula gives the area from the three sides; the law of cosines gives the
              angles.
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
/* Circle calculator                                                   */
/* ------------------------------------------------------------------ */

function CircleTool() {
  const [measure, setMeasure] = useState('radius')
  const [size, setSize] = useState('5')
  const [angle, setAngle] = useState('90')
  const [angleUnit, setAngleUnit] = useState('degrees')

  const parsed = useMemo(() => {
    const value = parseDecimalString(size)
    if (value === null) return { error: 'Enter a number for the size of the circle.' }
    const turn = parseDecimalString(angle)
    if (turn === null) return { error: 'Enter a number for the central angle.' }
    return { error: null as string | null, value, turn }
  }, [size, angle])

  const result = useMemo<{
    error: string | null
    report: string
    steps: string[]
    radius?: number
    diameter?: number
    area?: number
    circumference?: number
    arcLength?: number
    sectorArea?: number
    degrees?: number
  }>(() => {
    if (parsed.error || parsed.value === undefined || parsed.turn === undefined) {
      return { error: parsed.error, report: '', steps: [] }
    }
    const { value, turn } = parsed
    if (value <= 0) {
      return {
        error: 'The size of the circle must be greater than zero.',
        steps: [],
        report: '',
      }
    }
    const radius = measure === 'radius' ? value : value / 2
    const diameter = measure === 'radius' ? value * 2 : value
    const steps: string[] = []
    steps.push(
      measure === 'radius'
        ? `Radius r = ${fmt(radius, 10)}`
        : `Diameter d = ${fmt(value, 10)}, so the radius is r = d ÷ 2 = ${fmt(radius, 10)}`,
    )
    const area = Math.PI * radius * radius
    const circumference = 2 * Math.PI * radius
    steps.push(`Area = πr² = π × ${fmt(radius, 10)}² = ${fmt(area, 10)}`)
    steps.push(`Circumference = 2πr = 2 × π × ${fmt(radius, 10)} = ${fmt(circumference, 10)}`)

    const radians = angleUnit === 'degrees' ? (turn * Math.PI) / 180 : turn
    const degrees = angleUnit === 'degrees' ? turn : (turn * 180) / Math.PI
    if (degrees < 0 || degrees > 360) {
      return {
        error: 'The central angle must be between 0 and 360 degrees.',
        steps,
        report: '',
      }
    }
    const arcLength = radians * radius
    const sectorArea = 0.5 * radius * radius * radians
    const fraction = degrees / 360
    steps.push(`Central angle = ${fmt(turn, 10)}${angleUnit === 'degrees' ? '°' : ' rad'} = ${fmt(radians, 10)} rad`)
    steps.push(`The arc is ${fmt(fraction * 100, 6)}% of the full circle (${fmt(degrees, 10)}° ÷ 360°)`)
    steps.push(`Arc length = r × θ = ${fmt(radius, 10)} × ${fmt(radians, 10)} = ${fmt(arcLength, 10)}`)
    steps.push(
      `Sector area = ½ × r² × θ = 0.5 × ${fmt(radius * radius, 10)} × ${fmt(radians, 10)} = ${fmt(sectorArea, 10)}`,
    )
    const report = [
      `Radius: ${fmt(radius, 10)}`,
      `Diameter: ${fmt(diameter, 10)}`,
      `Area: ${fmt(area, 10)}`,
      `Circumference: ${fmt(circumference, 10)}`,
      `Arc length (${fmt(degrees, 10)}°): ${fmt(arcLength, 10)}`,
      `Sector area: ${fmt(sectorArea, 10)}`,
      '',
      ...steps,
    ].join('\n')
    return {
      error: null,
      report,
      steps,
      radius,
      diameter,
      area,
      circumference,
      arcLength,
      sectorArea,
      degrees,
    }
  }, [parsed, measure, angleUnit])

  return (
    <MathShell
      inputTitle="Circle"
      outputTitle="Measurements"
      error={result?.error ?? parsed.error}
      settings={
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
            Given
          </span>
          <Button
            variant={measure === 'radius' ? 'primary' : 'default'}
            onClick={() => setMeasure('radius')}
          >
            Radius
          </Button>
          <Button
            variant={measure === 'diameter' ? 'primary' : 'default'}
            onClick={() => setMeasure('diameter')}
          >
            Diameter
          </Button>
          <span className="ml-2 font-display text-xs font-bold uppercase tracking-widest text-ink-600">
            Angle in
          </span>
          <Button
            variant={angleUnit === 'degrees' ? 'secondary' : 'ghost'}
            onClick={() => setAngleUnit('degrees')}
          >
            Degrees
          </Button>
          <Button
            variant={angleUnit === 'radians' ? 'secondary' : 'ghost'}
            onClick={() => setAngleUnit('radians')}
          >
            Radians
          </Button>
        </div>
      }
      input={
        <>
          <Field
            label={measure === 'radius' ? 'Radius' : 'Diameter'}
            value={size}
            onChange={setSize}
            inputMode="decimal"
            placeholder="5"
          />
          <Field
            label="Central angle"
            value={angle}
            onChange={setAngle}
            inputMode="decimal"
            placeholder="90"
            hint="Used for the arc length and the sector area."
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setMeasure('radius')
                setSize('5')
                setAngle('90')
                setAngleUnit('degrees')
              }}
            >
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setMeasure('radius')
                setSize('3')
                setAngle('60')
                setAngleUnit('degrees')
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
              <StatBox label="Area" value={fmt(result.area ?? 0, 10)} tone="yellow" />
              <StatBox label="Circumference" value={fmt(result.circumference ?? 0, 10)} tone="blue" />
              <StatBox label="Radius" value={fmt(result.radius ?? 0, 10)} tone="mint" />
              <StatBox label="Diameter" value={fmt(result.diameter ?? 0, 10)} />
              <StatBox label="Arc length" value={fmt(result.arcLength ?? 0, 10)} tone="coral" />
              <StatBox label="Sector area" value={fmt(result.sectorArea ?? 0, 10)} />
            </StatRow>
            <Note tone="mint">
              Arc length is r × θ (θ in radians) and sector area is ½r²θ — both are the same
              fraction of the whole circle as the angle is of 360°.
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
/* Slope calculator                                                    */
/* ------------------------------------------------------------------ */

function SlopeTool() {
  const [x1, setX1] = useState('2')
  const [y1, setY1] = useState('3')
  const [x2, setX2] = useState('6')
  const [y2, setY2] = useState('11')

  const parsed = useMemo(() => {
    const first = parseDecimalString(x1)
    if (first === null) return { error: 'Enter a number for x₁.' }
    const firstY = parseDecimalString(y1)
    if (firstY === null) return { error: 'Enter a number for y₁.' }
    const second = parseDecimalString(x2)
    if (second === null) return { error: 'Enter a number for x₂.' }
    const secondY = parseDecimalString(y2)
    if (secondY === null) return { error: 'Enter a number for y₂.' }
    return { error: null as string | null, first, firstY, second, secondY }
  }, [x1, y1, x2, y2])

  const result = useMemo<{
    error: string | null
    report: string
    steps: string[]
    slope: number | null
    intercept: number | null
    midpointX: number
    midpointY: number
    distance: number
    run: number
    rise: number
    vertical: boolean
    x: number
  }>(() => {
    if (
      parsed.error ||
      parsed.first === undefined ||
      parsed.firstY === undefined ||
      parsed.second === undefined ||
      parsed.secondY === undefined
    ) {
      return {
        error: parsed.error,
        report: '',
        steps: [],
        slope: null,
        intercept: null,
        midpointX: 0,
        midpointY: 0,
        distance: 0,
        run: 0,
        rise: 0,
        vertical: false,
        x: 0,
      }
    }
    const { first, firstY, second, secondY } = parsed
    const steps: string[] = []
    const run = second - first
    const rise = secondY - firstY
    const midpointX = (first + second) / 2
    const midpointY = (firstY + secondY) / 2
    const distance = Math.hypot(run, rise)

    if (run === 0) {
      steps.push(`x₁ = x₂ = ${fmt(first, 10)}, so the line runs straight up and down.`)
      steps.push('Slope = (y₂ − y₁) ÷ (x₂ − x₁) would divide by zero, so the slope is undefined.')
      steps.push(`The line has the equation x = ${fmt(first, 10)}.`)
      const report = [
        `Vertical line: x = ${fmt(first, 10)}`,
        'Slope: undefined',
        `Midpoint: (${fmt(midpointX, 10)}, ${fmt(midpointY, 10)})`,
        '',
        ...steps,
      ].join('\n')
      return {
        error: null,
        report,
        steps,
        slope: null,
        intercept: null,
        midpointX,
        midpointY,
        distance,
        run,
        rise,
        vertical: true,
        x: first,
      }
    }

    const slope = rise / run
    const intercept = firstY - slope * first
    steps.push(`Slope = (y₂ − y₁) ÷ (x₂ − x₁) = (${fmt(secondY, 10)} − ${fmt(firstY, 10)}) ÷ (${fmt(second, 10)} − ${fmt(first, 10)})`)
    steps.push(`Slope = ${fmt(rise, 10)} ÷ ${fmt(run, 10)} = ${fmt(slope, 10)}`)
    steps.push(`y-intercept: b = y₁ − m × x₁ = ${fmt(firstY, 10)} − (${fmt(slope, 10)} × ${fmt(first, 10)}) = ${fmt(intercept, 10)}`)
    steps.push(`Slope-intercept form: y = ${fmt(slope, 10)}x ${intercept >= 0 ? '+' : '−'} ${fmt(Math.abs(intercept), 10)}`)
    steps.push(`Point-slope form: y − ${fmt(firstY, 10)} = ${fmt(slope, 10)}(x − ${fmt(first, 10)})`)
    steps.push(
      `Standard form: ${fmt(rise, 10)}x ${run >= 0 ? '−' : '+'} ${fmt(Math.abs(run), 10)}y ${intercept * run >= 0 ? '+' : '−'} ${fmt(Math.abs(intercept * run), 10)} = 0`,
    )
    steps.push(`Midpoint: ((x₁ + x₂) ÷ 2, (y₁ + y₂) ÷ 2) = (${fmt(midpointX, 10)}, ${fmt(midpointY, 10)})`)
    steps.push(
      `Distance between the points: √(${fmt(run, 10)}² + ${fmt(rise, 10)}²) = ${fmt(distance, 10)}`,
    )
    const report = [
      `Slope: ${fmt(slope, 10)}`,
      `y-intercept: ${fmt(intercept, 10)}`,
      `Equation: y = ${fmt(slope, 10)}x ${intercept >= 0 ? '+' : '−'} ${fmt(Math.abs(intercept), 10)}`,
      `Midpoint: (${fmt(midpointX, 10)}, ${fmt(midpointY, 10)})`,
      '',
      ...steps,
    ].join('\n')
    return {
      error: null,
      report,
      steps,
      slope,
      intercept,
      midpointX,
      midpointY,
      distance,
      run,
      rise,
      vertical: false,
      x: first,
    }
  }, [parsed])

  return (
    <MathShell
      inputTitle="Two points"
      outputTitle="Line"
      error={parsed.error}
      input={
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="x₁" value={x1} onChange={setX1} inputMode="decimal" placeholder="2" />
            <Field label="y₁" value={y1} onChange={setY1} inputMode="decimal" placeholder="3" />
            <Field label="x₂" value={x2} onChange={setX2} inputMode="decimal" placeholder="6" />
            <Field label="y₂" value={y2} onChange={setY2} inputMode="decimal" placeholder="11" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setX1('2')
                setY1('3')
                setX2('6')
                setY2('11')
              }}
            >
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setX1('0')
                setY1('0')
                setX2('4')
                setY2('4')
              }}
            >
              Example
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox
                label="Slope"
                value={result.vertical ? 'Undefined' : fmt(result.slope ?? 0, 10)}
                tone="yellow"
              />
              <StatBox
                label="y-intercept"
                value={result.vertical ? '—' : fmt(result.intercept ?? 0, 10)}
                tone="blue"
              />
              <StatBox
                label="Midpoint"
                value={`(${fmt(result.midpointX, 10)}, ${fmt(result.midpointY, 10)})`}
                tone="mint"
              />
              <StatBox label="Distance" value={fmt(result.distance, 10)} />
            </StatRow>
            {result.vertical ? (
              <Note tone="coral">
                These points share the same x value, so they lie on a vertical line. A vertical line
                has no slope and its equation is simply x = {fmt(result.x, 10)}.
              </Note>
            ) : (
              <Note tone="mint">
                Slope-intercept form: y = {fmt(result.slope ?? 0, 10)}x{' '}
                {(result.intercept ?? 0) >= 0 ? '+' : '−'} {fmt(Math.abs(result.intercept ?? 0), 10)}
              </Note>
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
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function GeometryTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'triangle-calculator':
      return <TriangleTool />
    case 'circle-calculator':
      return <CircleTool />
    case 'slope-calculator':
      return <SlopeTool />
    default:
      return null
  }
}
