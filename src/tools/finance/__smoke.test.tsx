import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ToolMeta } from '@/types/tool'

import ProfitMargin from './profit-margin'
import CompoundInterest from './compound-interest'
import Roi from './roi'
import BreakEven from './break-even'
import Salary from './salary'
import Tax from './tax'
import VatDiscount from './vat-discount'
import CreditCardPayoff from './credit-card-payoff'
import InvestmentReturn from './investment-return'
import Inflation from './inflation'
import DebtToIncome from './debt-to-income'
import NetWorth from './net-worth'

function meta(id: string): ToolMeta {
  return {
    id,
    name: id,
    slug: id,
    description: 'test',
    categoryId: 'finance',
    icon: 'Calculator',
    keywords: [],
    tags: [],
    aliases: [],
    featured: false,
    popular: false,
    status: 'live',
    processing: 'local',
    requires: [],
    load: async () => ({ default: ProfitMargin }),
  }
}

const params = new URLSearchParams()

/** The value appears in a stat box and often in the working, so match any. */
function shows(text: string) {
  expect(screen.getAllByText(text).length).toBeGreaterThan(0)
}

describe('finance tools', () => {
  it('profit margin', () => {
    render(<ProfitMargin tool={meta('profit-margin-calculator')} params={params} />)
    shows('60.00%')
    shows('45.00%')
    shows('60,000.00')
    shows('45,000.00')
  })

  it('compound interest', () => {
    render(<CompoundInterest tool={meta('compound-interest-calculator')} params={params} />)
    shows('37,405.09')
    shows('22,000.00')
    shows('15,405.09')
  })

  it('roi', () => {
    render(<Roi tool={meta('roi-calculator')} params={params} />)
    shows('4,000.00')
    shows('38.10%')
    shows('10,500.00')
  })

  it('break even', () => {
    render(<BreakEven tool={meta('break-even-calculator')} params={params} />)
    shows('1,000')
    shows('30,000.00')
    shows('12.00')
  })

  it('salary', () => {
    render(<Salary tool={meta('salary-calculator')} params={params} />)
    shows('28.85')
    shows('5,000.00')
    shows('60,000.00')
  })

  it('tax', () => {
    render(<Tax tool={meta('tax-calculator')} params={params} />)
    shows('9,600.00')
    shows('11.29%')
    shows('73,000.00')
  })

  it('vat', () => {
    render(<VatDiscount tool={meta('vat-calculator')} params={params} />)
    shows('120.00')
    shows('20.00')
  })

  it('discount', () => {
    render(<VatDiscount tool={meta('discount-calculator')} params={params} />)
    shows('76.50')
    shows('23.50')
  })

  it('credit card payoff', () => {
    render(<CreditCardPayoff tool={meta('credit-card-payoff-calculator')} params={params} />)
    shows('35')
    shows('1,859.78')
  })

  it('investment return', () => {
    render(<InvestmentReturn tool={meta('investment-return-calculator')} params={params} />)
    shows('144,572.72')
    shows('95,968.71')
    shows('58,000.00')
  })

  it('inflation', () => {
    render(<Inflation tool={meta('inflation-calculator')} params={params} />)
    shows('1,343.92')
    shows('-25.59%')
  })

  it('debt to income', () => {
    render(<DebtToIncome tool={meta('debt-to-income-ratio-calculator')} params={params} />)
    shows('38.44%')
    shows('1,730.00')
  })

  it('net worth', () => {
    render(<NetWorth tool={meta('net-worth-calculator')} params={params} />)
    shows('171,500.00')
    shows('392,000.00')
    shows('220,500.00')
  })
})
