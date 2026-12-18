import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  parseRational,
  ratToNumber,
  simplifyExpression,
  solveLinear,
  solveQuadratic,
} from './equation-utils'
import { Field, SelectField, StepLine, SubHead, TextAreaField } from './ui'

type EquationMode = 'linear' | 'quadratic' | 'simplify'

const MODE_OPTIONS: { value: EquationMode; label: string }[] = [
  { value: 'linear', label: 'Linear — ax + b = 0' },
  { value: 'quadratic', label: 'Quadratic — ax² + bx + c = 0' },
  { value: 'simplify', label: 'Simplify an expression' },
]

export default function EquationSolver(_props: ToolComponentProps) {
  const [mode, setMode] = useState<EquationMode>('linear')
  const [a, setA] = useState('2')
  const [b, setB] = useState('-7')
  const [c, setC] = useState('3')
  const [expression, setExpression] = useState('(x + 2)(x - 3) + 4x')

  const linear = useMemo(() => {
    if (mode !== 'linear') return null
    try {
      return { error: null as string | null, solution: solveLinear(parseRational(a), parseRational(b)) }
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'Could not solve that equation.',
        solution: null,
      }
    }
  }, [mode, a, b])

  const quadratic = useMemo(() => {
    if (mode !== 'quadratic') return null
    try {
      return {
        error: null as string | null,
        solution: solveQuadratic(parseRational(a), parseRational(b), parseRational(c)),
      }
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'Could not solve that equation.',
        solution: null,
      }
    }
  }, [mode, a, b, c])

  const simplified = useMemo(() => {
    if (mode !== 'simplify') return null
    try {
      return { error: null as string | null, result: simplifyExpression(expression) }
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'Could not simplify that expression.',
        result: null,
      }
    }
  }, [mode, expression])

  const report = useMemo(() => {
    const lines: string[] = []
    if (mode === 'linear' && linear?.solution) {
      lines.push('Linear equation: ax + b = 0')
      lines.push(...linear.solution.steps)
      lines.push(`Solution: x = ${linear.solution.xText}`)
    }
    if (mode === 'quadratic' && quadratic?.solution) {
      const solution = quadratic.solution
      lines.push('Quadratic equation: ax² + bx + c = 0')
      lines.push(...solution.steps)
      lines.push(`Discriminant: ${solution.discriminantText}`)
      lines.push(`Vertex: (${solution.vertex.x}, ${solution.vertex.y})`)
      if (solution.factorisation) lines.push(`Factored form: ${solution.factorisation}`)
    }
    if (mode === 'simplify' && simplified?.result) {
      lines.push('Simplification')
      lines.push(...simplified.result.steps)
    }
    return lines.join('\n')
  }, [mode, linear, quadratic, simplified])

  const reset = () => {
    setMode('linear')
    setA('2')
    setB('-7')
    setC('3')
    setExpression('(x + 2)(x - 3) + 4x')
  }

  return (
    <ToolShell
      inputTitle="Equation"
      outputTitle="Solution"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="What do you want to do?"
            value={mode}
            onChange={(value) => setMode(value as EquationMode)}
            options={MODE_OPTIONS}
          />

          {mode !== 'simplify' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field
                label={mode === 'linear' ? 'a (coefficient of x)' : 'a (coefficient of x²)'}
                value={a}
                onChange={setA}
                placeholder="2"
              />
              <Field label="b (constant term)" value={b} onChange={setB} placeholder="-7" />
              {mode === 'quadratic' && (
                <Field label="c (constant term)" value={c} onChange={setC} placeholder="3" />
              )}
            </div>
          )}

          {mode === 'simplify' && (
            <TextAreaField
              label="Expression"
              value={expression}
              onChange={setExpression}
              rows={4}
              placeholder="(x + 2)(x - 3) + 4x"
              hint="Supports + − × ÷ ^, brackets, variables and whole-number powers. 2x means 2 × x."
            />
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={reset}>
              Reset
            </Button>
          </div>

          <p className="hint">
            Fractions such as 3/4 are allowed, and answers keep their exact form whenever the result is rational.
          </p>
        </>
      }
      output={
        <>
          {mode === 'linear' && linear?.error && (
            <ErrorState title="Cannot solve that yet" message={linear.error} />
          )}
          {mode === 'quadratic' && quadratic?.error && (
            <ErrorState title="Cannot solve that yet" message={quadratic.error} />
          )}
          {mode === 'simplify' && simplified?.error && (
            <ErrorState title="Cannot simplify that yet" message={simplified.error} />
          )}

          {mode === 'linear' && linear?.solution && (
            <>
              <StatRow>
                <StatBox label="Solution" value={`x = ${linear.solution.xText}`} tone="mint" />
                <StatBox
                  label="Decimal"
                  value={ratToNumber(linear.solution.x).toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}
                  tone="blue"
                  hint="approximate"
                />
              </StatRow>
              <div className="border-2 border-ink bg-card p-4">
                <SubHead>Working</SubHead>
                <div className="mt-3 space-y-2">
                  {linear.solution.steps.map((step, index) => (
                    <StepLine key={`${index}-${step}`}>{step}</StepLine>
                  ))}
                </div>
              </div>
            </>
          )}

          {mode === 'quadratic' && quadratic?.solution && (
            <>
              <StatRow>
                <StatBox
                  label="Discriminant"
                  value={quadratic.solution.discriminantText}
                  tone="yellow"
                  hint={
                    quadratic.solution.kind === 'two-real'
                      ? 'two real roots'
                      : quadratic.solution.kind === 'one-real'
                        ? 'one repeated root'
                        : 'complex roots'
                  }
                />
                <StatBox
                  label="Root 1"
                  value={quadratic.solution.roots[0].text}
                  tone="mint"
                />
                <StatBox
                  label="Root 2"
                  value={quadratic.solution.roots[1]?.text ?? '—'}
                  tone="blue"
                />
                <StatBox
                  label="Vertex"
                  value={`(${quadratic.solution.vertex.x}, ${quadratic.solution.vertex.y})`}
                  tone="coral"
                />
              </StatRow>

              <div className="border-2 border-ink bg-card p-4">
                <SubHead>Working</SubHead>
                <div className="mt-3 space-y-2">
                  {quadratic.solution.steps.map((step, index) => (
                    <StepLine key={`${index}-${step}`}>{step}</StepLine>
                  ))}
                </div>
              </div>

              {quadratic.solution.factorisation && (
                <div className="border-2 border-ink bg-accent-mint/40 p-4">
                  <SubHead>Factored form</SubHead>
                  <p className="mt-2 font-mono text-sm">{quadratic.solution.factorisation}</p>
                </div>
              )}
            </>
          )}

          {mode === 'simplify' && simplified?.result && (
            <>
              <StatRow>
                <StatBox label="Result" value={simplified.result.collected} tone="mint" />
              </StatRow>
              <div className="border-2 border-ink bg-card p-4">
                <SubHead>Working</SubHead>
                <div className="mt-3 space-y-2">
                  {simplified.result.steps.map((step, index) => (
                    <StepLine key={`${index}-${step}`}>{step}</StepLine>
                  ))}
                </div>
              </div>
            </>
          )}

          {report && (
            <div className="flex flex-wrap gap-2">
              <CopyButton value={report} label="Copy result" size="sm" />
              <DownloadButton value={report} filename="equation-solution.txt" label="Download .txt" size="sm" />
            </div>
          )}
        </>
      }
    />
  )
}
