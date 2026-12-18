import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, SubHead } from './ui'

interface ParentAlleles {
  /** The two alleles this parent can pass on. */
  alleles: string[]
  /** The distinct alleles, which become the grid rows / columns. */
  distinct: string[]
  dominant: string | null
  recessive: string | null
  heterozygous: boolean
  label: string
}

/** Parse a parent genotype such as "Ii", "II", "ii" or "I". */
export function parseParent(text: string): { alleles: string[]; error: string | null } {
  const cleaned = text.replace(/\s+/g, '')
  if (cleaned === '') return { alleles: [], error: 'Enter a genotype such as "Ii".' }
  if (!/^[A-Za-z]+$/.test(cleaned)) {
    return { alleles: [], error: 'A genotype may only contain letters, for example "Ii".' }
  }
  if (cleaned.length === 1) {
    return { alleles: [cleaned, cleaned], error: null }
  }
  if (cleaned.length !== 2) {
    return { alleles: [], error: 'Use one or two letters, for example "I" or "Ii".' }
  }
  const first = cleaned[0]
  const second = cleaned[1]
  if (first.toUpperCase() !== second.toUpperCase()) {
    return {
      alleles: [],
      error: `Both letters must be the same gene — write it as "${first.toUpperCase()}${first.toUpperCase().toLowerCase()}".`,
    }
  }
  if (first === second) {
    return { alleles: [first, first], error: null }
  }
  return { alleles: [first.toUpperCase(), second.toLowerCase()], error: null }
}

function describeParent(alleles: string[]): ParentAlleles {
  const distinct: string[] = []
  for (const allele of alleles) {
    if (!distinct.includes(allele)) distinct.push(allele)
  }
  const dominant = distinct.find((allele) => allele === allele.toUpperCase()) ?? null
  const recessive = distinct.find((allele) => allele === allele.toLowerCase()) ?? null
  return {
    alleles,
    distinct,
    dominant,
    recessive,
    heterozygous: dominant !== null && recessive !== null,
    label: alleles[0] === alleles[1] ? `${alleles[0]}${alleles[0]}` : `${dominant}${recessive}`,
  }
}

/** Order genotypes so the dominant allele comes first: Ii, not iI. */
export function genotypeName(a: string, b: string): string {
  const upper = [a, b].filter((allele) => allele === allele.toUpperCase())
  const lower = [a, b].filter((allele) => allele === allele.toLowerCase())
  return [...upper, ...lower].join('')
}

function reduceRatio(counts: number[]): number[] {
  if (counts.length === 0) return counts
  const divisor = counts.reduce((gcd, value) => (gcd === 0 ? value : gcdValue(gcd, value)), 0)
  return divisor > 1 ? counts.map((value) => value / divisor) : counts
}

function gcdValue(a: number, b: number): number {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y !== 0) {
    const rest = x % y
    x = y
    y = rest
  }
  return x
}

interface PunnettResult {
  error: string | null
  rows: string[]
  columns: string[]
  cells: { genotype: string; phenotype: string; rowAllele: string; columnAllele: string }[][]
  genotypeEntries: [string, number][]
  total: number
  ratioText: string
  dominantAllele: string | null
  recessiveAllele: string | null
  dominantCount: number
  recessiveCount: number
  phenotypeRatio: number[]
  p1: ParentAlleles
  p2: ParentAlleles
  notes: string[]
}

const EMPTY_PUNNETT: PunnettResult = {
  error: null,
  rows: [],
  columns: [],
  cells: [],
  genotypeEntries: [],
  total: 0,
  ratioText: '',
  dominantAllele: null,
  recessiveAllele: null,
  dominantCount: 0,
  recessiveCount: 0,
  phenotypeRatio: [0, 0],
  p1: { alleles: [], distinct: [], dominant: null, recessive: null, heterozygous: false, label: '' },
  p2: { alleles: [], distinct: [], dominant: null, recessive: null, heterozygous: false, label: '' },
  notes: [],
}

export default function PunnettSquare(_props: ToolComponentProps) {
  const [parent1, setParent1] = useState('Ii')
  const [parent2, setParent2] = useState('Ii')
  const [dominantTrait, setDominantTrait] = useState('Brown eyes')
  const [recessiveTrait, setRecessiveTrait] = useState('Blue eyes')

  const result = useMemo<PunnettResult>(() => {
    const first = parseParent(parent1)
    const second = parseParent(parent2)
    if (first.error || second.error) {
      return {
        ...EMPTY_PUNNETT,
        error: first.error ?? second.error ?? 'Could not read the genotypes.',
      }
    }

    const p1 = describeParent(first.alleles)
    const p2 = describeParent(second.alleles)
    const dominantAllele = p1.dominant ?? p2.dominant
    const recessiveAllele = p1.recessive ?? p2.recessive

    const rows = p1.distinct
    const columns = p2.distinct

    const cells = rows.map((rowAllele) =>
      columns.map((columnAllele) => {
        const genotype = genotypeName(rowAllele, columnAllele)
        const isDominant = dominantAllele !== null && genotype.includes(dominantAllele)
        return { genotype, phenotype: isDominant ? 'dominant' : 'recessive', rowAllele, columnAllele }
      }),
    )

    const genotypeCounts = new Map<string, number>()
    for (const row of cells) {
      for (const cell of row) {
        genotypeCounts.set(cell.genotype, (genotypeCounts.get(cell.genotype) ?? 0) + 1)
      }
    }
    const total = rows.length * columns.length
    const genotypeEntries = [...genotypeCounts.entries()]
    const dominantCount = [...genotypeCounts.entries()]
      .filter(([genotype]) => dominantAllele !== null && genotype.includes(dominantAllele))
      .reduce((sum, [, count]) => sum + count, 0)
    const recessiveCount = total - dominantCount

    const reduced = reduceRatio(genotypeEntries.map(([, count]) => count))
    const ratioText = genotypeEntries
      .map(([genotype], index) => `${genotype}:${reduced[index]}`)
      .join(' : ')

    const phenotypeRatio = (() => {
      const counts = [dominantCount, recessiveCount]
      const divisor = counts.reduce((gcd, value) => (gcd === 0 ? value : gcdValue(gcd, value)), 0)
      if (divisor > 1) return counts.map((value) => value / divisor)
      return counts
    })()

    const notes: string[] = []
    if (dominantAllele === null || recessiveAllele === null) {
      notes.push(
        'Only one form of the allele appears in this cross, so the other phenotype cannot occur here.',
      )
    }
    notes.push('Assumes one autosomal gene with complete dominance.')
    notes.push('Assumes independent assortment — two genes would need a dihybrid Punnett square.')
    notes.push(
      'Sex-linked, mitochondrial, codominant and polygenic traits do not follow these ratios.',
    )

    return {
      error: null,
      rows,
      columns,
      cells,
      genotypeEntries,
      total,
      ratioText,
      dominantAllele,
      recessiveAllele,
      dominantCount,
      recessiveCount,
      phenotypeRatio,
      p1,
      p2,
      notes,
    }
  }, [parent1, parent2])

  const report = useMemo(() => {
    if (result.error) return ''
    const lines = [
      `Cross: ${result.p1.label} × ${result.p2.label}`,
      `Dominant allele: ${result.dominantAllele ?? '—'} (${dominantTrait || 'unnamed trait'})`,
      `Recessive allele: ${result.recessiveAllele ?? '—'} (${recessiveTrait || 'unnamed trait'})`,
      `Genotype ratio: ${result.ratioText}`,
      `Phenotype ratio: ${result.phenotypeRatio[0]} dominant : ${result.phenotypeRatio[1]} recessive`,
      `Dominant phenotype: ${((result.dominantCount / result.total) * 100).toFixed(1)}%`,
      `Recessive phenotype: ${((result.recessiveCount / result.total) * 100).toFixed(1)}%`,
      '',
      'Assumes a single autosomal gene with complete dominance and independent assortment.',
    ]
    return lines.join('\n')
  }, [result, dominantTrait, recessiveTrait])

  return (
    <ToolShell
      inputTitle="Parents"
      outputTitle="Punnett square"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Parent 1 genotype"
              value={parent1}
              onChange={setParent1}
              placeholder="Ii"
              hint="Upper case = dominant allele, lower case = recessive allele."
            />
            <Field
              label="Parent 2 genotype"
              value={parent2}
              onChange={setParent2}
              placeholder="Ii"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Dominant trait"
              value={dominantTrait}
              onChange={setDominantTrait}
              placeholder="Brown eyes"
            />
            <Field
              label="Recessive trait"
              value={recessiveTrait}
              onChange={setRecessiveTrait}
              placeholder="Blue eyes"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setParent1('Ii')
                setParent2('Ii')
                setDominantTrait('Brown eyes')
                setRecessiveTrait('Blue eyes')
              }}
            >
              Reset
            </Button>
          </div>
          <p className="hint">
            A genotype of one letter means homozygous (for example "I"), two different letters such as "Ii" means
            heterozygous, and two identical letters such as "II" means homozygous.
          </p>
        </>
      }
      output={
        <>
          {result.error && (
            <ErrorState title="Check the genotypes" message={result.error} />
          )}

          {!result.error && (
            <>
              <StatRow>
                <StatBox
                  label="Genotype ratio"
                  value={result.ratioText}
                  tone="yellow"
                />
                <StatBox
                  label="Dominant"
                  value={`${((result.dominantCount / result.total) * 100).toFixed(1)}%`}
                  tone="blue"
                  hint={dominantTrait || 'unnamed trait'}
                />
                <StatBox
                  label="Recessive"
                  value={`${((result.recessiveCount / result.total) * 100).toFixed(1)}%`}
                  tone="coral"
                  hint={recessiveTrait || 'unnamed trait'}
                />
                <StatBox
                  label="Phenotype ratio"
                  value={`${result.phenotypeRatio[0]} : ${result.phenotypeRatio[1]}`}
                  tone="mint"
                  hint="dominant : recessive"
                />
              </StatRow>

              <div className="max-w-full overflow-x-auto">
                <table className="border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="border-2 border-ink bg-accent-yellow px-3 py-2 font-display text-xs uppercase tracking-wide">
                        {result.p1.label} ↓ / {result.p2.label} →
                      </th>
                      {result.columns.map((column) => (
                        <th
                          key={column}
                          className="border-2 border-ink bg-accent-yellow px-3 py-2 font-display text-sm"
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((rowAllele, rowIndex) => (
                      <tr key={rowAllele}>
                        <th className="border-2 border-ink bg-accent-yellow px-3 py-2 font-display text-sm">
                          {rowAllele}
                        </th>
                        {result.cells[rowIndex].map((cell) => (
                          <td key={`${cell.rowAllele}-${cell.columnAllele}`} className="border-2 border-ink bg-card px-3 py-2">
                            <div className="font-display font-bold">{cell.genotype}</div>
                            <div
                              className={`mt-0.5 inline-block border-2 border-ink px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                cell.phenotype === 'dominant' ? 'bg-accent-mint' : 'bg-accent-coral'
                              }`}
                            >
                              {cell.phenotype === 'dominant'
                                ? dominantTrait || 'Dominant'
                                : recessiveTrait || 'Recessive'}
                            </div>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border-2 border-ink bg-card p-4">
                <SubHead>How to read it</SubHead>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-600">
                  <li>
                    Each box is one possible offspring genotype, so the four boxes of {result.p1.label} ×{' '}
                    {result.p2.label} each occur with a 1 in 4 chance.
                  </li>
                  <li>
                    Genotypes: {result.genotypeEntries.map(([genotype, count]) => `${genotype} × ${count}`).join(', ')} out
                    of {result.total}.
                  </li>
                  <li>
                    Any genotype carrying the dominant allele ({result.dominantAllele ?? '—'}) shows{' '}
                    {dominantTrait || 'the dominant trait'}; only the homozygous recessive genotype shows{' '}
                    {recessiveTrait || 'the recessive trait'}.
                  </li>
                </ul>
              </div>

              <div className="border-2 border-ink bg-accent-yellow/40 p-4">
                <SubHead>Important assumptions</SubHead>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-700">
                  {result.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={report} label="Copy result" size="sm" />
                <DownloadButton value={report} filename="punnett-square.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
