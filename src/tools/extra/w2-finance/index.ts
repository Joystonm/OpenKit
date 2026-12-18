import { defineTools } from '../../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Wave-two finance tools.
 *
 * Every calculation runs locally in the browser — nothing is sent anywhere,
 * and no live market or exchange-rate data is used. Each calculator shows
 * its working so a result can be checked by hand, and every figure it
 * produces is illustrative.
 */
export const w2FinanceTools: ToolMeta[] = defineTools([
  {
    id: 'fin-loan-amortisation-schedule',
    name: 'Loan Amortisation Schedule',
    slug: 'fin-loan-amortisation-schedule',
    description:
      'Build the full payment, interest, principal and balance table for a loan, with the totals and the payoff date.',
    categoryId: 'finance',
    icon: 'CalendarClock',
    keywords: ['amortisation', 'repayment', 'instalment', 'payoff', 'principal', 'interest'],
    tags: ['finance', 'loan', 'amortisation'],
    aliases: [
      'how long to pay off my loan',
      'show me the repayment schedule for a loan',
      'work out the monthly payment and total interest',
      'make a loan amortisation table',
    ],
    featured: false,
    popular: true,
    load: () => import('./loan-amortisation'),
  },
  {
    id: 'fin-mortgage-affordability-calculator',
    name: 'Mortgage Affordability Calculator',
    slug: 'fin-mortgage-affordability-calculator',
    description:
      'Work backwards from a housing budget to the biggest loan you can take, using a stress-tested rate and payment breakdown.',
    categoryId: 'finance',
    icon: 'Building2',
    keywords: ['affordability', 'house price', 'deposit', 'stress test', 'payment ratio', 'borrowing'],
    tags: ['finance', 'mortgage', 'planning'],
    aliases: [
      'can I afford this mortgage',
      'how much house can I buy on my budget',
      'what mortgage can I get with this salary',
      'how much can I borrow for a house',
    ],
    featured: false,
    popular: false,
    load: () => import('./mortgage-affordability'),
  },
  {
    id: 'fin-savings-goal-calculator',
    name: 'Savings Goal Calculator',
    slug: 'fin-savings-goal-calculator',
    description:
      'See how long a savings goal takes from a starting balance and monthly contribution, and how much of it is interest.',
    categoryId: 'finance',
    icon: 'Timer',
    keywords: ['savings target', 'emergency fund', 'deposit', 'time to save', 'goal date'],
    tags: ['finance', 'savings', 'planning'],
    aliases: [
      'how long to save for a deposit',
      'how much do I need to save each month for this goal',
      'when will I reach my savings target',
      'how much interest will my savings earn',
    ],
    featured: false,
    popular: false,
    load: () => import('./savings-goal'),
  },
  {
    id: 'fin-simple-interest-calculator',
    name: 'Simple Interest Calculator',
    slug: 'fin-simple-interest-calculator',
    description:
      'Compare simple interest, simple interest with regular contributions and compound interest over the same period.',
    categoryId: 'finance',
    icon: 'Percent',
    keywords: ['simple interest', 'flat interest', 'compound vs simple', 'contributions', 'flat rate'],
    tags: ['finance', 'interest', 'savings'],
    aliases: [
      'what is simple interest',
      'flat interest versus compound interest',
      'how much interest do I earn with monthly deposits',
      'calculate interest on a lump sum',
    ],
    featured: false,
    popular: false,
    load: () => import('./simple-interest'),
  },
  {
    id: 'fin-cash-flow-calculator',
    name: 'Cash Flow Calculator',
    slug: 'fin-cash-flow-calculator',
    description:
      'Project your monthly balance from income and expense items, and see the month the money runs out.',
    categoryId: 'finance',
    icon: 'ArrowUpDown',
    keywords: ['cash flow', 'income and expenses', 'running balance', 'monthly budget', 'negative balance'],
    tags: ['finance', 'budgeting', 'planning'],
    aliases: [
      'will I run out of money each month',
      'project my income and expenses month by month',
      'when does my balance go negative',
      'monthly cash flow projection',
    ],
    featured: false,
    popular: false,
    load: () => import('./cash-flow'),
  },
  {
    id: 'fin-debt-snowball-calculator',
    name: 'Debt Snowball Calculator',
    slug: 'fin-debt-snowball-calculator',
    description:
      'Order your debts by balance, see the snowball payoff plan, and compare the interest against the avalanche method.',
    categoryId: 'finance',
    icon: 'ListOrdered',
    keywords: ['snowball', 'avalanche', 'payoff order', 'debt repayment', 'interest saved', 'minimum payments'],
    tags: ['finance', 'debt', 'planning'],
    aliases: [
      'which debt should I pay off first',
      'snowball versus avalanche method',
      'how much interest will my debts cost',
      'make me a debt payoff plan',
    ],
    featured: false,
    popular: true,
    load: () => import('./debt-snowball'),
  },
  {
    id: 'fin-investment-diversification-splitter',
    name: 'Investment Diversification Splitter',
    slug: 'fin-investment-diversification-splitter',
    description:
      'Split a portfolio across asset classes by risk profile or target weights, and see the drift from your targets.',
    categoryId: 'finance',
    icon: 'Split',
    keywords: ['asset allocation', 'portfolio split', 'risk profile', 'rebalancing', 'target weights', 'drift'],
    tags: ['finance', 'investment', 'portfolio'],
    aliases: [
      'how should I split my portfolio',
      'rebalance my investments by asset class',
      'what is a conservative asset allocation',
      'how far have my holdings drifted from target',
    ],
    featured: false,
    popular: false,
    load: () => import('./diversification-splitter'),
  },
  {
    id: 'fin-budget-allocator',
    name: 'Budget Allocator',
    slug: 'fin-budget-allocator',
    description:
      'Allocate net income across the 50/30/20 rule and other presets, with per-bucket amounts and what is left over.',
    categoryId: 'finance',
    icon: 'SlidersHorizontal',
    keywords: ['50/30/20', 'needs wants savings', 'budget split', 'pay yourself first', 'left over'],
    tags: ['finance', 'budgeting', 'planning'],
    aliases: [
      'how should I split my salary',
      'apply the 50 30 20 rule to my income',
      'allocate my monthly income into buckets',
      'how much should I save each month',
    ],
    featured: false,
    popular: false,
    load: () => import('./budget-allocator'),
  },
  {
    id: 'fin-payment-frequency-comparator',
    name: 'Payment Frequency Comparator',
    slug: 'fin-payment-frequency-comparator',
    description:
      'Compare weekly, fortnightly, monthly and quarterly payments on one loan: total interest, total paid and time saved.',
    categoryId: 'finance',
    icon: 'Repeat',
    keywords: ['weekly payments', 'fortnightly', 'payment frequency', 'payoff speed', 'interest saved', 'instalment'],
    tags: ['finance', 'loan', 'comparison'],
    aliases: [
      'is it cheaper to pay my loan weekly',
      'weekly versus monthly loan payments',
      'should I pay fortnightly instead of monthly',
      'compare payment frequencies on a loan',
    ],
    featured: false,
    popular: false,
    load: () => import('./payment-frequency'),
  },
  {
    id: 'fin-fee-impact-calculator',
    name: 'Fee Impact Calculator',
    slug: 'fin-fee-impact-calculator',
    description:
      'Show how an annual management fee changes the effective return, the final balance and the break-even growth rate.',
    categoryId: 'finance',
    icon: 'Receipt',
    keywords: ['management fee', 'platform fee', 'expense ratio', 'effective return', 'break-even', 'net return'],
    tags: ['finance', 'investment', 'fees'],
    aliases: [
      'how much does the management fee cost me',
      'what is my return after the fund fee',
      'break even growth rate against an annual fee',
      'compare an investment with and without fees',
    ],
    featured: false,
    popular: false,
    load: () => import('./fee-impact'),
  },
])
