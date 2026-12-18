import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { TOOLS } from '../../registry'

import {
  buildObjectionResponse,
  buildValueStatement,
  classifyObjection,
  compareTiers,
  computeCommission,
  computeLaborCost,
  estimatePitch,
  formatInvoiceNumber,
  generateInvoiceNumbers,
  parseLimits,
  scoreIcpFit,
  splitExpenses,
  splitRevenue,
  toNumber,
  type ExpenseBucket,
  type ExpenseItem,
  type IcpCandidate,
  type IcpDefinition,
  type PricingTier,
} from './helpers'
import { w2BusinessTools } from './index'

describe('w2 business tool metadata', () => {
  it('registers exactly 10 tools with biz- slugs and unique ids', () => {
    expect(w2BusinessTools).toHaveLength(10)

    const slugs = w2BusinessTools.map((tool) => tool.slug)
    const ids = w2BusinessTools.map((tool) => tool.id)

    expect(new Set(slugs).size).toBe(10)
    expect(new Set(ids).size).toBe(10)
    slugs.forEach((slug) => expect(slug.startsWith('biz-')).toBe(true))
  })

  it('gives every tool enough keywords, aliases and a short description', () => {
    for (const tool of w2BusinessTools) {
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.categoryId).toBe('business')
      expect(tool.featured).toBe(false)
    }
  })

  it('keeps popular to two tools at most and publishes all ten to the registry', () => {
    expect(w2BusinessTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)

    const registered = TOOLS.filter((tool) => tool.slug.startsWith('biz-'))
    expect(registered).toHaveLength(10)
    expect(new Set(registered.map((tool) => tool.slug))).toEqual(
      new Set(w2BusinessTools.map((tool) => tool.slug)),
    )
  })
})

describe('estimatePitch', () => {
  it('splits the character budget across the four sections', () => {
    const result = estimatePitch({
      product: 'Acme',
      problem: 'a'.repeat(140),
      solution: 'b'.repeat(140),
      proof: 'c'.repeat(100),
      ask: 'd'.repeat(60),
      seconds: 30,
      wordsPerMinute: 140,
    })

    // 30s at 140wpm = 70 words, 6 chars per word = 420 characters.
    expect(result.targetWords).toBe(70)
    expect(result.totalBudget).toBe(420)
    expect(result.sections).toHaveLength(4)
    expect(result.sections.reduce((sum, section) => sum + section.budget, 0)).toBeCloseTo(420, 0)
  })

  it('flags sections that run over their budget', () => {
    const result = estimatePitch({
      product: 'Acme',
      problem: 'x'.repeat(500),
      solution: '',
      proof: '',
      ask: '',
      seconds: 30,
      wordsPerMinute: 140,
    })

    expect(result.sections[0].over).toBe(true)
    expect(result.sections[1].filled).toBe(false)
    expect(result.verdict).toBe('too long')
  })
})

describe('buildValueStatement', () => {
  it('assembles one paragraph from the filled canvas cells', () => {
    const result = buildValueStatement({
      customer: 'small shop owners',
      problem: 'reconciling paper invoices by hand',
      solution: 'Acme matches invoices to bank feeds automatically',
      benefit: 'they get eight hours of their week back',
      differentiator: 'the tools that need an accountant',
    })

    expect(result.completeness).toBe(1)
    expect(result.missing).toHaveLength(0)
    expect(result.statement).toContain('For small shop owners')
    expect(result.statement).toContain('eight hours')
    expect(result.statement.split('\n')).toHaveLength(1)
  })

  it('reports missing cells and stays readable when the canvas is empty', () => {
    const result = buildValueStatement({
      customer: '',
      problem: '',
      solution: 'Acme matches invoices automatically',
      benefit: '',
      differentiator: '',
    })

    expect(result.missing).toEqual(['customer', 'problem', 'benefit', 'differentiator'])
    expect(result.statement).toBe('Acme matches invoices automatically.')
    expect(result.completeness).toBeCloseTo(0.2, 5)
  })
})

describe('scoreIcpFit', () => {
  const icp: IcpDefinition = {
    sizeMin: 20,
    sizeMax: 200,
    industry: 'software, ecommerce',
    role: 'operations manager, founder',
    triggers: 'hiring, funding',
    objections: 'price',
    weights: { size: 20, industry: 25, role: 20, triggers: 20, objections: 15 },
  }

  it('scores a strong match highly and a poor match low', () => {
    const good: IcpCandidate = {
      employees: 75,
      industry: 'ecommerce',
      role: 'operations manager',
      triggers: 'hiring',
      objections: 'price',
    }
    const bad: IcpCandidate = {
      employees: 5000,
      industry: 'agriculture',
      role: 'chef',
      triggers: 'weather',
      objections: 'colour',
    }

    const goodScore = scoreIcpFit(icp, good)
    const badScore = scoreIcpFit(icp, bad)

    expect(goodScore.overall).toBeGreaterThan(85)
    expect(goodScore.verdict).toBe('Strong fit')
    expect(badScore.overall).toBeLessThan(30)
    expect(badScore.verdict).toBe('Weak fit')
  })

  it('penalises a company outside the size band', () => {
    const inside = scoreIcpFit(icp, {
      employees: 50,
      industry: 'software',
      role: 'founder',
      triggers: 'funding',
      objections: 'price',
    })
    const outside = scoreIcpFit(icp, {
      employees: 900,
      industry: 'software',
      role: 'founder',
      triggers: 'funding',
      objections: 'price',
    })

    const insideSize = inside.dimensions.find((dimension) => dimension.key === 'size')
    const outsideSize = outside.dimensions.find((dimension) => dimension.key === 'size')

    expect(insideSize?.score).toBe(1)
    expect(outsideSize?.score).toBeLessThan(1)
  })
})

describe('compareTiers', () => {
  const tiers: PricingTier[] = [
    {
      name: 'Starter',
      price: 19,
      features: ['Email support'],
      limits: [{ key: 'Seats', value: '1' }],
    },
    {
      name: 'Team',
      price: 49,
      features: ['Email support', 'Custom reports'],
      limits: [{ key: 'Seats', value: '10' }],
    },
    {
      name: 'Business',
      price: 129,
      features: ['Custom reports', 'SSO'],
      limits: [{ key: 'Seats', value: '50' }],
    },
  ]

  it('finds the features only one tier offers', () => {
    const comparison = compareTiers(tiers)

    // 'Email support' is in Starter and Team, 'Custom reports' is in Team and
    // Business, so neither is unique. Only SSO is exclusive to Business.
    expect(comparison.uniqueByTier[0]).toEqual([])
    expect(comparison.uniqueByTier[1]).toEqual([])
    expect(comparison.uniqueByTier[2]).toEqual(['SSO'])

    const emailSupport = comparison.rows.find((row) => row.label === 'Email support')
    expect(emailSupport?.uniqueTo).toBeNull()
    expect(emailSupport?.present).toEqual([true, true, false])

    expect(comparison.cheapestIndex).toBe(0)
    expect(comparison.priceDeltas).toEqual([0, 30, 110])
  })

  it('parses limit lines into key and value pairs', () => {
    expect(parseLimits('Seats: 10\nStorage: 100 GB')).toEqual([
      { key: 'Seats', value: '10' },
      { key: 'Storage', value: '100 GB' },
    ])
    expect(parseLimits('Only a label')).toEqual([{ key: 'Only a label', value: '—' }])
  })
})

describe('splitRevenue', () => {
  const contributors = [
    { id: 'a', name: 'Alex', value: 50 },
    { id: 'b', name: 'Sam', value: 30 },
    { id: 'c', name: 'Investors', value: 20 },
  ]

  it('splits by percentage and always adds back to the total', () => {
    const result = splitRevenue(1000, contributors, 'percentage', 0)

    expect(result.allocations.map((allocation) => allocation.amount)).toEqual([500, 300, 200])
    expect(result.allocations.reduce((sum, allocation) => sum + allocation.cents, 0)).toBe(100000)
    expect(result.remainderCents).toBe(0)
  })

  it('assigns the rounding remainder to the chosen recipient', () => {
    // 100 dollars over three shares cannot divide evenly, so one cent is left
    // over and has to go somewhere explicit.
    const result = splitRevenue(100, contributors, 'equal', 1)

    expect(result.remainderCents).toBe(1)
    expect(result.remainderRecipient).toBe('Sam')
    expect(result.allocations.reduce((sum, allocation) => sum + allocation.cents, 0)).toBe(10000)
    expect(result.allocations[1].cents).toBe(3334)
  })

  it('divides equally in equal mode and normalises weights otherwise', () => {
    const equal = splitRevenue(999, contributors, 'equal', 2)
    expect(equal.allocations.reduce((sum, allocation) => sum + allocation.cents, 0)).toBe(99900)
    expect(equal.warning).toBeNull()

    const weighted = splitRevenue(1000, contributors, 'weight', 0)
    expect(weighted.allocations.map((allocation) => allocation.amount)).toEqual([500, 300, 200])
  })

  it('warns when percentages do not add up to 100', () => {
    const result = splitRevenue(100, [
      { id: 'a', name: 'Alex', value: 40 },
      { id: 'b', name: 'Sam', value: 30 },
    ], 'percentage', 0)

    expect(result.warning).toContain('normalised')
    expect(result.allocations.reduce((sum, allocation) => sum + allocation.cents, 0)).toBe(10000)
  })
})

describe('computeCommission', () => {
  it('stacks marginal tiers and pays a bonus when the target is met', () => {
    const result = computeCommission({
      sales: 40000,
      baseRate: 5,
      tiers: [
        { threshold: 10000, rate: 8 },
        { threshold: 25000, rate: 12 },
      ],
      target: 30000,
      targetBonusRate: 10,
    })

    // Base: 40000 * 5% = 2000
    // Tier 1: sales between 10k and 25k = 15000 at 8% = 1200
    // Tier 2: sales above 25k = 15000 at 12% = 1800
    // Bonus: 30000 * 10% = 3000
    expect(result.base).toBe(2000)
    expect(result.tierCommission).toBe(3000)
    expect(result.bonusEarned).toBe(true)
    expect(result.bonus).toBe(3000)
    expect(result.total).toBe(8000)
    expect(result.effectiveRate).toBeCloseTo(20, 5)
  })

  it('withholds the target bonus when sales fall short', () => {
    const result = computeCommission({
      sales: 1000,
      baseRate: 5,
      tiers: [{ threshold: 10000, rate: 8 }],
      target: 30000,
      targetBonusRate: 10,
    })

    expect(result.bonusEarned).toBe(false)
    expect(result.bonus).toBe(0)
    expect(result.total).toBe(50)
    expect(result.lines).toHaveLength(0)
  })
})

describe('computeLaborCost', () => {
  it('adds overhead and works out a cost per unit', () => {
    const result = computeLaborCost({
      hours: 40,
      rate: 65,
      overheadMultiplier: 1.35,
      units: 100,
    })

    expect(result.direct).toBe(2600)
    expect(result.overhead).toBeCloseTo(910, 5)
    expect(result.total).toBeCloseTo(3510, 5)
    expect(result.perUnit).toBeCloseTo(35.1, 5)
    expect(result.loadedHourlyRate).toBeCloseTo(87.75, 5)
  })

  it('leaves the per-unit cost null when no unit count is given', () => {
    const result = computeLaborCost({
      hours: 10,
      rate: 100,
      overheadMultiplier: 1,
      units: 0,
    })

    expect(result.total).toBe(1000)
    expect(result.perUnit).toBeNull()
    expect(result.overheadPercent).toBe(0)
  })
})

describe('invoice numbering', () => {
  it('formats a padded number with prefix and year', () => {
    expect(
      formatInvoiceNumber(
        { prefix: 'INV', year: '2026', includeYear: true, separator: '-', padding: 4, start: 1, count: 1 },
        42,
      ),
    ).toBe('INV-2026-0042')
  })

  it('generates a sequential block and warns when the padding is too narrow', () => {
    const result = generateInvoiceNumbers({
      prefix: 'INV',
      year: '2026',
      includeYear: true,
      separator: '-',
      padding: 2,
      start: 98,
      count: 5,
    })

    expect(result.numbers[0]).toBe('INV-2026-98')
    expect(result.numbers).toHaveLength(5)
    expect(result.nextNumber).toBe('INV-2026-103')
    expect(result.overflow).toBe(true)
    expect(result.warnings.length).toBeGreaterThan(0)
  })
})

describe('splitExpenses', () => {
  const expenses: ExpenseItem[] = [
    { id: '1', description: 'Facebook ads', amount: 100 },
    { id: '2', description: 'Contractor invoice', amount: 200 },
    { id: '3', description: 'Team lunch', amount: 50 },
  ]

  const buckets: ExpenseBucket[] = [
    { id: 'm', name: 'Marketing', keyword: 'ads', percentage: 50 },
    { id: 'c', name: 'Contractors', keyword: 'contractor', percentage: 30 },
    { id: 'o', name: 'Other', keyword: '', percentage: 20 },
  ]

  it('assigns expenses to buckets by keyword rule', () => {
    const result = splitExpenses(expenses, buckets, 'rule')

    const marketing = result.bucketTotals.find((bucket) => bucket.bucketId === 'm')
    const contractors = result.bucketTotals.find((bucket) => bucket.bucketId === 'c')

    expect(marketing?.total).toBe(100)
    expect(contractors?.total).toBe(200)
    expect(result.unallocated).toBe(50)
    expect(result.total).toBe(350)
  })

  it('splits every expense proportionally in proportional mode', () => {
    const result = splitExpenses(expenses, buckets, 'proportional')

    expect(result.unallocated).toBe(0)
    expect(result.total).toBe(350)
    const marketing = result.bucketTotals.find((bucket) => bucket.bucketId === 'm')
    expect(marketing?.total).toBeCloseTo(175, 5)
  })

  it('warns when the target percentages do not add up to 100', () => {
    const result = splitExpenses(expenses, buckets.map((bucket) => ({ ...bucket, percentage: 10 })), 'rule')
    expect(result.warnings.length).toBe(1)
  })
})

describe('objection handling', () => {
  it('classifies an objection from its wording', () => {
    expect(classifyObjection('it is far too expensive for us right now').category.id).toBe('price')
    expect(classifyObjection('we need to think about it next quarter').category.id).toBe('timing')
    expect(classifyObjection('my boss has to approve this').category.id).toBe('authority')
  })

  it('builds the four LAER steps with a bracketed slot when no proof is given', () => {
    const result = buildObjectionResponse(
      'it is too expensive',
      'Acme Analytics',
      '',
      'price',
    )

    expect(result.acknowledge).toContain('too expensive')
    expect(result.diagnose.length).toBeGreaterThan(20)
    expect(result.address).toContain('[Insert')
    expect(result.nextStep.length).toBeGreaterThan(20)
    expect(result.script.split('\n\n')).toHaveLength(4)
  })

  it('uses the supplied proof point instead of a placeholder', () => {
    const result = buildObjectionResponse(
      'it is too expensive',
      'Acme Analytics',
      'Acme paid for itself in seven weeks.',
      'price',
    )

    expect(result.address).toContain('seven weeks')
    expect(result.address).not.toContain('[Insert')
  })
})

describe('toNumber', () => {
  it('falls back when the text is not a number', () => {
    expect(toNumber('42.5')).toBe(42.5)
    expect(toNumber('1,200')).toBe(1200)
    expect(toNumber('abc', 7)).toBe(7)
    expect(toNumber('', 3)).toBe(3)
  })
})

describe('every tool component renders with its real output', () => {
  it.each([
    ['biz-elevator-pitch-builder', 'Budget used'],
    ['biz-value-proposition-canvas', 'Value statement'],
    ['biz-ideal-customer-profile', 'Overall fit'],
    ['biz-pricing-tier-comparator', 'Side by side'],
    ['biz-revenue-share-calculator', 'Allocation'],
    ['biz-commission-calculator', 'Payout breakdown'],
    ['biz-labor-cost-calculator', 'Cost breakdown'],
    ['biz-invoice-number-generator', 'Invoice numbers'],
    ['biz-expense-category-splitter', 'Per-category totals'],
    ['biz-customer-objection-handler', 'Structured response'],
  ])('%s renders and computes a result', async (slug, expectedText) => {
    const meta = w2BusinessTools.find((tool) => tool.slug === slug)
    expect(meta).toBeDefined()

    const module = await meta!.load()
    const Component = module.default
    render(<Component tool={meta!} />)

    expect(screen.getAllByText(expectedText).length).toBeGreaterThan(0)
  })

  it('gives every form control a label', async () => {
    for (const meta of w2BusinessTools) {
      const module = await meta.load()
      const { container } = render(<module.default tool={meta} />)

      const controls = container.querySelectorAll('input, select, textarea')
      expect(controls.length).toBeGreaterThan(0)

      controls.forEach((control) => {
        const id = control.getAttribute('id')
        expect(id).toBeTruthy()
        expect(container.querySelector(`label[for="${id}"]`)).not.toBeNull()
      })
    }
  })

  it('announces results politely and names every icon-only button', async () => {
    for (const meta of w2BusinessTools) {
      const module = await meta.load()
      const { container } = render(<module.default tool={meta} />)

      expect(container.querySelector('[aria-live="polite"]')).not.toBeNull()

      container.querySelectorAll('button').forEach((button) => {
        const text = button.textContent?.trim() ?? ''
        const label = button.getAttribute('aria-label')
        const title = button.getAttribute('title')
        // A button with no visible text must still be named for screen readers.
        if (!text) {
          expect(label ?? title).toBeTruthy()
        }
      })
    }
  })
})

describe('the tools recompute when their inputs change', () => {
  it('recalculates the labor cost when the hourly rate changes', async () => {
    const meta = w2BusinessTools.find((tool) => tool.slug === 'biz-labor-cost-calculator')!
    const module = await meta.load()
    render(<module.default tool={meta} />)

    const rate = document.getElementById('biz-labor-rate') as HTMLInputElement
    expect(screen.getByText('$2,600.00')).toBeInTheDocument()

    await userEvent.clear(rate)
    await userEvent.type(rate, '100')

    expect(screen.getByText('$4,000.00')).toBeInTheDocument()
  })

  it('rebuilds the invoice number when the prefix changes', async () => {
    const meta = w2BusinessTools.find((tool) => tool.slug === 'biz-invoice-number-generator')!
    const module = await meta.load()
    render(<module.default tool={meta} />)

    expect(screen.getByText('INV-2026-0001')).toBeInTheDocument()

    const prefix = document.getElementById('biz-inv-prefix') as HTMLInputElement
    await userEvent.clear(prefix)
    await userEvent.type(prefix, 'ACME')

    expect(screen.getByText('ACME-2026-0001')).toBeInTheDocument()
  })

  it('rewrites the objection reply when the proof point is supplied', async () => {
    const meta = w2BusinessTools.find((tool) => tool.slug === 'biz-customer-objection-handler')!
    const module = await meta.load()
    render(<module.default tool={meta} />)

    expect(screen.getAllByText(/\[Insert/).length).toBeGreaterThan(0)

    const proof = document.getElementById('biz-obj-proof') as HTMLTextAreaElement
    await userEvent.type(proof, 'Acme paid for itself in seven weeks.')

    expect(screen.queryByText(/\[Insert/)).toBeNull()
    expect(screen.getAllByText(/seven weeks/).length).toBeGreaterThan(0)
  })
})
