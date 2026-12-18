import { useMemo, useState } from 'react'
import { StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { ListField, MathShell, Note, Working, splitTokens } from './ui'

/* ------------------------------------------------------------------ */
/* Set helpers                                                         */
/* ------------------------------------------------------------------ */

type Element = string

interface ParsedSets {
  a: Element[]
  b: Element[]
  numeric: boolean
  error: string | null
}

/** Parse the two lists, deciding whether they hold numbers or plain strings. */
function parseSets(textA: string, textB: string): ParsedSets {
  const rawA = splitTokens(textA)
  const rawB = splitTokens(textB)

  if (rawA.length === 0 && rawB.length === 0) {
    return { a: [], b: [], numeric: false, error: 'Enter at least one element in list A or list B.' }
  }

  const all = [...rawA, ...rawB]
  const allNumeric = all.every((token) => /^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(token))
  const numeric = allNumeric

  const normalise = (token: string): Element => {
    if (!numeric) return token
    // 1 and 1.0 are the same element of a set, so canonicalise numbers.
    return String(Number(token))
  }

  return {
    a: rawA.map(normalise),
    b: rawB.map(normalise),
    numeric,
    error: null,
  }
}

/** Remove duplicates and sort (numbers numerically, strings alphabetically). */
function normaliseSet(values: Element[], numeric: boolean): Element[] {
  const unique = [...new Set(values)]
  unique.sort((a, b) => {
    if (numeric) return Number(a) - Number(b)
    return a.localeCompare(b)
  })
  return unique
}

function joinSet(values: Element[]): string {
  return values.length === 0 ? '∅ (empty)' : `{ ${values.join(', ')} }`
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

function SetOperationsTool() {
  const [textA, setTextA] = useState('1, 2, 3, 4, 5')
  const [textB, setTextB] = useState('4, 5, 6, 7')

  const parsed = useMemo(() => parseSets(textA, textB), [textA, textB])

  const result = useMemo(() => {
    if (parsed.error) return null
    const { a: rawA, b: rawB, numeric } = parsed
    const setA = normaliseSet(rawA, numeric)
    const setB = normaliseSet(rawB, numeric)
    const inA = new Set(setA)
    const inB = new Set(setB)

    const intersection = setA.filter((value) => inB.has(value))
    const onlyA = setA.filter((value) => !inB.has(value))
    const onlyB = setB.filter((value) => !inA.has(value))
    const union = normaliseSet([...setA, ...setB], numeric)
    const symmetric = normaliseSet([...onlyA, ...onlyB], numeric)

    const steps: string[] = []
    steps.push(`List A has ${rawA.length} entries, ${setA.length} after removing duplicates: ${joinSet(setA)}`)
    steps.push(`List B has ${rawB.length} entries, ${setB.length} after removing duplicates: ${joinSet(setB)}`)
    steps.push(`A ∩ B (present in both): ${joinSet(intersection)}`)
    steps.push(`A − B (in A only): ${joinSet(onlyA)}`)
    steps.push(`B − A (in B only): ${joinSet(onlyB)}`)
    steps.push(`A ∪ B (in either): ${joinSet(union)}`)
    steps.push(`A △ B (in one but not both): ${joinSet(symmetric)}`)

    const report = [
      `A = ${joinSet(setA)}`,
      `B = ${joinSet(setB)}`,
      `A ∪ B = ${joinSet(union)}`,
      `A ∩ B = ${joinSet(intersection)}`,
      `A − B = ${joinSet(onlyA)}`,
      `B − A = ${joinSet(onlyB)}`,
      `A △ B = ${joinSet(symmetric)}`,
      '',
      ...steps,
    ].join('\n')

    return { setA, setB, union, intersection, onlyA, onlyB, symmetric, steps, report }
  }, [parsed])

  return (
    <MathShell
      inputTitle="Two lists"
      outputTitle="Set operations"
      error={parsed.error}
      input={
        <>
          <ListField
            label="List A"
            value={textA}
            onChange={setTextA}
            placeholder="1, 2, 3, 4, 5"
            hint="Numbers or words, separated by commas, spaces or new lines."
          />
          <ListField
            label="List B"
            value={textB}
            onChange={setTextB}
            placeholder="4, 5, 6, 7"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setTextA('1, 2, 3, 4, 5')
                setTextB('4, 5, 6, 7')
              }}
            >
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setTextA('apple, banana, cherry')
                setTextB('banana, cherry, damson')
              }}
            >
              Word example
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox label="Union (A ∪ B)" value={result.union.length} tone="yellow" />
              <StatBox label="Intersection (A ∩ B)" value={result.intersection.length} tone="blue" />
              <StatBox label="A − B" value={result.onlyA.length} tone="coral" />
              <StatBox label="B − A" value={result.onlyB.length} tone="mint" />
              <StatBox label="Symmetric (A △ B)" value={result.symmetric.length} />
              <StatBox label="|A| / |B|" value={`${result.setA.length} / ${result.setB.length}`} />
            </StatRow>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(
                [
                  ['A ∪ B', result.union],
                  ['A ∩ B', result.intersection],
                  ['A − B', result.onlyA],
                  ['B − A', result.onlyB],
                  ['A △ B', result.symmetric],
                ] as [string, Element[]][]
              ).map(([label, values]) => (
                <div key={label} className="border-2 border-ink bg-card px-3 py-2">
                  <div className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
                    {label}
                  </div>
                  <div className="mt-1 font-mono text-[13px] break-words">
                    {values.length === 0 ? '∅ (empty)' : values.join(', ')}
                  </div>
                </div>
              ))}
            </div>
            <Note tone="mint">
              Duplicates are removed and the results are sorted. Numbers are compared and sorted
              numerically; anything else is sorted alphabetically.
            </Note>
            <Working steps={result.steps} title="Working" />
            <CopyButton value={result.report} label="Copy results" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function SetsTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'set-operations':
      return <SetOperationsTool />
    default:
      return null
  }
}
