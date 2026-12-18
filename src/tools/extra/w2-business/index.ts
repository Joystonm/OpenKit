import { defineTools } from '../../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Wave-two business tools.
 *
 * Pitching, positioning, pricing, revenue splitting and objection handling —
 * all computed locally in the browser, with no network requests and no data
 * leaving the page.
 */
export const w2BusinessTools: ToolMeta[] = defineTools([
  {
    id: 'biz-elevator-pitch-builder',
    name: 'Elevator Pitch Builder',
    slug: 'biz-elevator-pitch-builder',
    description:
      'Assemble a 30-second pitch from problem, solution, proof and ask, with a character budget for each section.',
    categoryId: 'business',
    icon: 'Mic',
    keywords: ['elevator pitch', 'pitch', '30 seconds', 'script', 'short pitch', 'intro'],
    tags: ['business', 'sales', 'copywriting'],
    aliases: [
      'help me write an elevator pitch',
      'build me a 30 second pitch',
      'write a short sales pitch',
      'create a pitch script for investors',
    ],
    featured: false,
    popular: true,
    load: () => import('./elevator-pitch'),
  },
  {
    id: 'biz-value-proposition-canvas',
    name: 'Value Proposition Canvas',
    slug: 'biz-value-proposition-canvas',
    description:
      'Fill in customer, problem, solution, benefit and differentiator to produce a one-paragraph value statement.',
    categoryId: 'business',
    icon: 'Layers',
    keywords: ['value proposition', 'positioning', 'canvas', 'statement', 'value prop'],
    tags: ['business', 'strategy', 'copywriting'],
    aliases: [
      'write a value proposition',
      'help me with my value prop',
      'value proposition canvas template',
      'turn my positioning into a statement',
    ],
    featured: false,
    popular: false,
    load: () => import('./value-proposition'),
  },
  {
    id: 'biz-ideal-customer-profile',
    name: 'Ideal Customer Profile',
    slug: 'biz-ideal-customer-profile',
    description:
      'Describe an ICP across size, industry, role, triggers and objections, then score how well a candidate account fits.',
    categoryId: 'business',
    icon: 'Users',
    keywords: ['ideal customer profile', 'icp', 'customer fit', 'target audience', 'scoring'],
    tags: ['business', 'sales', 'strategy'],
    aliases: [
      'define my ideal customer profile',
      'score how well a lead fits my icp',
      'who should I be selling to',
      'build an ideal customer profile',
    ],
    featured: false,
    popular: false,
    load: () => import('./ideal-customer-profile'),
  },
  {
    id: 'biz-pricing-tier-comparator',
    name: 'Pricing Tier Comparator',
    slug: 'biz-pricing-tier-comparator',
    description:
      'Compare three pricing tiers side by side on price, features and limits, and see what each tier uniquely offers.',
    categoryId: 'business',
    icon: 'Table2',
    keywords: ['pricing tiers', 'plan comparison', 'feature matrix', 'pricing table', 'plans'],
    tags: ['business', 'pricing', 'strategy'],
    aliases: [
      'compare my pricing tiers',
      'build a pricing comparison table',
      'which feature is unique to each plan',
      'compare subscription plans',
    ],
    featured: false,
    popular: true,
    load: () => import('./pricing-tiers'),
  },
  {
    id: 'biz-revenue-share-calculator',
    name: 'Revenue Share Calculator',
    slug: 'biz-revenue-share-calculator',
    description:
      'Split revenue or profit between contributors by percentage, weight or equal shares, assigning the rounding remainder explicitly.',
    categoryId: 'business',
    icon: 'Split',
    keywords: ['revenue split', 'profit share', 'partnership split', 'divide money', 'split calculator'],
    tags: ['business', 'finance', 'partnerships'],
    aliases: [
      'split revenue between partners',
      'divide profit between founders',
      'work out a partnership revenue split',
      'split an amount by percentage',
    ],
    featured: false,
    popular: false,
    load: () => import('./revenue-share'),
  },
  {
    id: 'biz-commission-calculator',
    name: 'Commission Calculator',
    slug: 'biz-commission-calculator',
    description:
      'Calculate sales commission from a base rate, tiered accelerator breakpoints, a target and actual sales, with a payout breakdown.',
    categoryId: 'business',
    icon: 'Percent',
    keywords: ['commission', 'sales commission', 'tiered rates', 'payout', 'accelerator'],
    tags: ['business', 'finance', 'sales'],
    aliases: [
      'calculate sales commission',
      'work out my commission payout',
      'commission calculator with tiers',
      'how much commission do I earn on this deal',
    ],
    featured: false,
    popular: false,
    load: () => import('./commission-calculator'),
  },
  {
    id: 'biz-labor-cost-calculator',
    name: 'Labor Cost Calculator',
    slug: 'biz-labor-cost-calculator',
    description:
      'Turn hours, an hourly rate and an overhead multiplier into a total project cost and a cost per unit.',
    categoryId: 'business',
    icon: 'Calculator',
    keywords: ['labor cost', 'overhead', 'project cost', 'cost per unit', 'loaded rate'],
    tags: ['business', 'finance', 'costing'],
    aliases: [
      'calculate the labor cost of a project',
      'add overhead to my hourly rate',
      'what does my project cost to deliver',
      'cost per unit including overhead',
    ],
    featured: false,
    popular: false,
    load: () => import('./labor-cost-calculator'),
  },
  {
    id: 'biz-invoice-number-generator',
    name: 'Invoice Number Generator',
    slug: 'biz-invoice-number-generator',
    description:
      'Generate sequential invoice numbers from a prefix, year, padding width and starting number, with a preview of the next ones.',
    categoryId: 'business',
    icon: 'Receipt',
    keywords: ['invoice number', 'sequential numbering', 'invoice format', 'prefix', 'padding'],
    tags: ['business', 'invoicing', 'documents'],
    aliases: [
      'generate invoice numbers',
      'make a sequential invoice numbering scheme',
      'what should my invoice numbers look like',
      'preview invoice number sequence',
    ],
    featured: false,
    popular: false,
    load: () => import('./invoice-number-generator'),
  },
  {
    id: 'biz-expense-category-splitter',
    name: 'Expense Category Splitter',
    slug: 'biz-expense-category-splitter',
    description:
      'Allocate a list of expenses into percentage buckets by keyword rule or proportionally, with a total for every category.',
    categoryId: 'business',
    icon: 'Sigma',
    keywords: ['expense split', 'category budget', 'allocate expenses', 'percentage buckets', 'budget split'],
    tags: ['business', 'finance', 'budgeting'],
    aliases: [
      'split my expenses into categories',
      'allocate expenses across budget buckets',
      'work out spending by category',
      'split costs 50 30 20',
    ],
    featured: false,
    popular: false,
    load: () => import('./expense-category-splitter'),
  },
  {
    id: 'biz-customer-objection-handler',
    name: 'Customer Objection Handler',
    slug: 'biz-customer-objection-handler',
    description:
      'Turn a customer objection into a structured LAER response — acknowledge, diagnose, address, next step — ready to copy.',
    categoryId: 'business',
    icon: 'MessageSquare',
    keywords: ['objection handling', 'laer', 'sales objection', 'response script', 'pushback'],
    tags: ['business', 'sales', 'copywriting'],
    aliases: [
      'how do I respond to a customer objection',
      'handle the it is too expensive objection',
      'write a reply to a sales pushback',
      'build a response to customer resistance',
    ],
    featured: false,
    popular: false,
    load: () => import('./customer-objection-handler'),
  },
])
