import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ComponentType } from 'react'
import type { ToolComponentProps, ToolMeta } from '@/types/tool'

import NumberTheory from './number-theory'
import Roots from './roots'
import Statistics from './statistics'
import PercentRatio from './percent-ratio'
import Fractions from './fractions'
import Geometry from './geometry'
import Matrix from './matrix'
import Sets from './sets'
import Scientific from './scientific'
import Random from './random'

function meta(id: string, Component: ComponentType<ToolComponentProps>): ToolMeta {
  return {
    id,
    name: id,
    slug: id,
    description: 'test',
    categoryId: 'math',
    icon: 'Calculator',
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

/** The whole rendered output as one string, for substring checks. */
function text() {
  return document.body.textContent ?? ''
}

/** Assert the rendered output contains a fragment. */
function has(fragment: string) {
  expect(text()).toContain(fragment)
}

describe('math tools', () => {
  it('gcd', () => {
    render(<NumberTheory tool={meta('gcd-calculator', NumberTheory)} params={params} />)
    has('6')
    has('48')
    has('18')
  })

  it('lcm', () => {
    render(<NumberTheory tool={meta('lcm-calculator', NumberTheory)} params={params} />)
    has('12')
  })

  it('prime checker', () => {
    render(<NumberTheory tool={meta('prime-number-checker', NumberTheory)} params={params} />)
    has('97')
    expect(text().toLowerCase()).toContain('prime')
  })

  it('prime generator', () => {
    render(<NumberTheory tool={meta('prime-number-generator', NumberTheory)} params={params} />)
    has('25')
    has('97')
  })

  it('factorial', () => {
    render(<NumberTheory tool={meta('factorial-calculator', NumberTheory)} params={params} />)
    has('120')
  })

  it('fibonacci', () => {
    render(<NumberTheory tool={meta('fibonacci-generator', NumberTheory)} params={params} />)
    has('34')
    has('21')
  })

  it('square root', () => {
    render(<Roots tool={meta('square-root-calculator', Roots)} params={params} />)
    has('4')
    has('16')
  })

  it('average', () => {
    render(<Statistics tool={meta('average-calculator', Statistics)} params={params} />)
    has('22.4')
  })

  it('median', () => {
    render(<Statistics tool={meta('median-calculator', Statistics)} params={params} />)
    has('3')
  })

  it('mode', () => {
    render(<Statistics tool={meta('mode-calculator', Statistics)} params={params} />)
    has('4')
  })

  it('variance (sample)', () => {
    render(<Statistics tool={meta('variance-calculator', Statistics)} params={params} />)
    has('4.5714285714')
  })

  it('standard deviation (sample)', () => {
    render(<Statistics tool={meta('standard-deviation-calculator', Statistics)} params={params} />)
    has('2.1380899353')
  })

  it('percentage increase', () => {
    render(<PercentRatio tool={meta('percentage-increase-calculator', PercentRatio)} params={params} />)
    has('230')
    has('30')
  })

  it('ratio', () => {
    render(<PercentRatio tool={meta('ratio-calculator', PercentRatio)} params={params} />)
    has('2 : 3')
    has('0.6666666667')
  })

  it('fraction to decimal', () => {
    render(<Fractions tool={meta('fraction-to-decimal', Fractions)} params={params} />)
    has('3.(142857)')
    has('142857')
  })

  it('decimal to fraction', () => {
    render(<Fractions tool={meta('decimal-to-fraction', Fractions)} params={params} />)
    has('5/8')
  })

  it('triangle', () => {
    render(<Geometry tool={meta('triangle-calculator', Geometry)} params={params} />)
    has('6')
    has('90')
  })

  it('circle', () => {
    render(<Geometry tool={meta('circle-calculator', Geometry)} params={params} />)
    has('78.5398163397')
    has('31.4159265359')
  })

  it('pythagorean theorem', () => {
    render(<Roots tool={meta('pythagorean-theorem', Roots)} params={params} />)
    has('5')
  })

  it('quadratic solver', () => {
    render(<Roots tool={meta('quadratic-equation-solver', Roots)} params={params} />)
    has('2')
    has('3')
    has('25')
  })

  it('slope', () => {
    render(<Geometry tool={meta('slope-calculator', Geometry)} params={params} />)
    has('2')
  })

  it('matrix determinant 2x2', () => {
    render(<Matrix tool={meta('matrix-determinant', Matrix)} params={params} />)
    has('-2')
  })

  it('set operations', () => {
    render(<Sets tool={meta('set-operations', Sets)} params={params} />)
    has('1, 2, 3, 4, 5, 6, 7')
    has('4, 5')
  })

  it('scientific notation', () => {
    render(<Scientific tool={meta('scientific-notation-converter', Scientific)} params={params} />)
    has('1.23456')
    has('1234.56')
  })

  it('random integer generator', () => {
    render(<Random tool={meta('random-integer-generator', Random)} params={params} />)
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0)
  })
})
