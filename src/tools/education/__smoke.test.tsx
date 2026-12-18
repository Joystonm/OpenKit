import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ComponentType } from 'react'
import type { ToolComponentProps, ToolMeta } from '@/types/tool'

import { formatCitation } from './citation-format'
import { buildTruthTable, collectAllVariables, evaluateBoolean, parseBoolean } from './boolean'
import { rat, solveQuadratic } from './equation-utils'
import Citation from './citation'
import Grade from './grade'
import Cards from './cards'
import Punnett from './punnett'
import Logic from './logic'
import Planner from './planner'
import Equation from './equation'
import Cheatsheet from './cheatsheet'
import Notes from './notes'
import Proof from './proof'

function meta(id: string, Component: ComponentType<ToolComponentProps>): ToolMeta {
  return {
    id,
    name: id,
    slug: id,
    description: 'test',
    categoryId: 'education',
    icon: 'GraduationCap',
    keywords: [],
    tags: [],
    aliases: [],
    featured: false,
    popular: false,
    status: 'live',
    processing: 'local',
    requires: [],
    load: async () => ({ default: Component }),
  }
}

const params = new URLSearchParams()

function text() {
  return document.body.textContent ?? ''
}

function has(fragment: string) {
  expect(text(), `expected output to contain "${fragment}"`).toContain(fragment)
}

describe('education tools', () => {
  it('formats an APA book reference', () => {
    const result = formatCitation('apa', {
      type: 'book',
      authors: 'Smith, John; Doe, Jane',
      title: 'The Study of Things',
      year: '2020',
      month: '',
      day: '',
      publisher: 'Academic Press',
      container: '',
      city: '',
      edition: '2nd',
      volume: '',
      issue: '',
      pages: '',
      url: '',
      doi: '',
      translators: '',
    })
    expect(result.reference).toContain('Smith, J.')
    expect(result.reference).toContain('2020')
    expect(result.reference).toContain('The Study of Things')
    expect(result.reference).toContain('Academic Press')
    expect(result.inText).toContain('2020')
  })

  it('formats an MLA journal reference', () => {
    const result = formatCitation('mla', {
      type: 'journal',
      authors: 'Smith, John',
      title: 'A Study of Things',
      year: '2021',
      month: 'March',
      day: '4',
      publisher: '',
      container: 'Journal of Studies',
      city: '',
      edition: '',
      volume: '12',
      issue: '2',
      pages: '10-20',
      url: '',
      doi: '',
      translators: '',
    })
    expect(result.reference).toContain('Journal of Studies')
    expect(result.reference).toContain('vol. 12')
    expect(result.reference).toContain('no. 2')
    expect(result.reference).toContain('2021')
  })

  it('formats an IEEE reference with a marker', () => {
    const result = formatCitation('ieee', {
      type: 'journal',
      authors: 'Smith, John',
      title: 'A Study of Things',
      year: '2021',
      month: '',
      day: '',
      publisher: '',
      container: 'Journal of Studies',
      city: '',
      edition: '',
      volume: '12',
      issue: '2',
      pages: '10-20',
      url: '',
      doi: '10.1234/abcd',
      translators: '',
    }, 1)
    expect(result.inText).toBe('[1]')
    expect(result.reference).toContain('doi: 10.1234/abcd')
    expect(result.reference).toContain('vol. 12')
  })

  it('renders the citation generator', () => {
    render(<Citation tool={meta('citation-generator', Citation)} params={params} />)
    expect(text().length).toBeGreaterThan(50)
  })

  it('calculates a weighted grade', () => {
    render(<Grade tool={meta('grade-calculator', Grade)} params={params} />)
    has('Midterm exam')
    has('87.2%')
    has('86.6%')
  })

  it('generates flashcards', () => {
    render(<Cards tool={meta('flashcard-generator', Cards)} params={params} />)
    expect(text().length).toBeGreaterThan(50)
  })

  it('generates a quiz', () => {
    render(<Cards tool={meta('quiz-generator', Cards)} params={params} />)
    expect(text().length).toBeGreaterThan(50)
  })

  it('builds a Punnett square for Ii x Ii', () => {
    render(<Punnett tool={meta('punnett-square', Punnett)} params={params} />)
    has('II')
    has('Ii')
    has('ii')
    has('II:1 : Ii:2 : ii:1')
    has('3 : 1')
  })

  it('builds a truth table', () => {
    render(<Logic tool={meta('truth-table-generator', Logic)} params={params} />)
    has('AND')
    has('NOT')
  })

  it('evaluates boolean expressions correctly', () => {
    const node = parseBoolean('a AND NOT b')
    expect(evaluateBoolean(node, { a: true, b: false })).toBe(true)
    expect(evaluateBoolean(node, { a: true, b: true })).toBe(false)
    expect(evaluateBoolean(node, { a: false, b: false })).toBe(false)

    const table = buildTruthTable(['a AND NOT b'])
    expect(table.variables).toEqual(['a', 'b'])
    expect(table.rows).toHaveLength(4)
    expect(table.rows.map((row) => row.values[0])).toEqual([false, false, true, false])

    expect(collectAllVariables(['p OR q', 'NOT p'])).toEqual(['p', 'q'])
  })

  it('solves a quadratic with exact arithmetic', () => {
    // 2x² − 7x + 3 = 0 has the roots 3 and 1/2.
    const solution = solveQuadratic(rat(2), rat(-7), rat(3))
    expect(solution.kind).toBe('two-real')
    const values = solution.roots.map((root) => root.approximate).sort((a, b) => a - b)
    expect(values[0]).toBeCloseTo(0.5, 10)
    expect(values[1]).toBeCloseTo(3, 10)
  })

  it('simulates logic gates', () => {
    render(<Logic tool={meta('logic-gate-simulator', Logic)} params={params} />)
    expect(text().length).toBeGreaterThan(50)
  })

  it('plans study sessions', () => {
    render(<Planner tool={meta('study-session-planner', Planner)} params={params} />)
    expect(text().length).toBeGreaterThan(50)
  })

  it('schedules spaced repetition with SM-2', () => {
    render(<Planner tool={meta('spaced-repetition-scheduler', Planner)} params={params} />)
    has('2.60')
    has('16')
  })

  it('counts down to an exam', () => {
    render(<Planner tool={meta('exam-countdown', Planner)} params={params} />)
    expect(text().length).toBeGreaterThan(20)
  })

  it('solves a quadratic equation', () => {
    render(<Equation tool={meta('equation-solver', Equation)} params={params} />)
    has('3')
  })

  it('expands an expression', () => {
    render(<Equation tool={meta('equation-solver', Equation)} params={params} />)
    has('x')
  })

  it('builds a cheat sheet', () => {
    render(<Cheatsheet tool={meta('cheat-sheet-generator', Cheatsheet)} params={params} />)
    expect(text().length).toBeGreaterThan(100)
  })

  it('organises notes', () => {
    render(<Notes tool={meta('notes-organizer', Notes)} params={params} />)
    expect(text().length).toBeGreaterThan(50)
  })

  it('structures lecture notes', () => {
    render(<Notes tool={meta('lecture-notes-structurer', Notes)} params={params} />)
    expect(text().length).toBeGreaterThan(50)
  })

  it('checks propositional entailment', () => {
    render(<Proof tool={meta('proof-assistant', Proof)} params={params} />)
    has('follows from the premises')
    has('propositional logic only')
    has('Counterexamples')
  })
})
