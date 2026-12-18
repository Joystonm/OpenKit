/**
 * On-page audit checklist.
 *
 * Each entry below is a real check that can be carried out on a page, with
 * the impact it usually has and the effort it usually takes. The impact and
 * effort ratings are this tool's own judgement based on how strongly each
 * item is connected to how a page is crawled, indexed and rendered — they
 * are not measured by a search engine.
 */

export type PageType = 'blog' | 'product' | 'landing' | 'category' | 'local' | 'docs'

export type ImpactLevel = 'High' | 'Medium' | 'Low'
export type EffortLevel = 'Low' | 'Medium' | 'High'

export interface ChecklistItem {
  id: string
  title: string
  area: string
  impact: ImpactLevel
  effort: EffortLevel
  /** How to carry out the check. */
  how: string
  /** What to do when the check fails. */
  fix: string
  /** The page types the check applies to. */
  appliesTo: PageType[]
}

const ALL: PageType[] = ['blog', 'product', 'landing', 'category', 'local', 'docs']

/** The page types this tool can build a checklist for. */
export const PAGE_TYPES: { id: PageType; label: string; description: string }[] = [
  {
    id: 'blog',
    label: 'Blog post',
    description: 'An article, guide or news post.',
  },
  {
    id: 'product',
    label: 'Product page',
    description: 'A single product or service detail page.',
  },
  {
    id: 'landing',
    label: 'Landing page',
    description: 'A campaign or signup page.',
  },
  {
    id: 'category',
    label: 'Category page',
    description: 'A listing page such as /products or /blog.',
  },
  {
    id: 'local',
    label: 'Local service page',
    description: 'A page for a business at a physical location.',
  },
  {
    id: 'docs',
    label: 'Documentation page',
    description: 'Product documentation or a knowledge base article.',
  },
]

/** Every check, with the page types it applies to. */
export const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: 'title-unique',
    title: 'The page has a unique title tag',
    area: 'Metadata',
    impact: 'High',
    effort: 'Low',
    how: 'Read the title tag and compare it with the titles of the other pages in the same section.',
    fix: 'Give each page its own title that names the page topic and the brand.',
    appliesTo: ALL,
  },
  {
    id: 'title-length',
    title: 'The title is 30–60 characters',
    area: 'Metadata',
    impact: 'Medium',
    effort: 'Low',
    how: 'Count the characters in the title tag.',
    fix: 'Trim the title to the most important words and move the rest into the description.',
    appliesTo: ALL,
  },
  {
    id: 'description-unique',
    title: 'The page has a unique meta description',
    area: 'Metadata',
    impact: 'Medium',
    effort: 'Low',
    how: 'Read the meta description and compare it with the other pages in the section.',
    fix: 'Write a description that states what the page offers in one or two sentences.',
    appliesTo: ALL,
  },
  {
    id: 'canonical',
    title: 'The page declares a canonical URL',
    area: 'Metadata',
    impact: 'Medium',
    effort: 'Low',
    how: 'Look for a link element with rel="canonical" in the head of the page.',
    fix: 'Add a canonical link that points at the preferred address of this page.',
    appliesTo: ALL,
  },
  {
    id: 'canonical-self',
    title: 'The canonical URL points at this page',
    area: 'Metadata',
    impact: 'High',
    effort: 'Low',
    how: 'Compare the canonical link with the address of the page itself.',
    fix: 'Point the canonical at the page you want ranked, not at a variation of it.',
    appliesTo: ALL,
  },
  {
    id: 'one-h1',
    title: 'The page has exactly one H1',
    area: 'Content',
    impact: 'Medium',
    effort: 'Low',
    how: 'Count the H1 elements on the page.',
    fix: 'Keep one H1 that names the page and turn the other headings into H2s.',
    appliesTo: ALL,
  },
  {
    id: 'heading-order',
    title: 'The headings run in order without skipping levels',
    area: 'Content',
    impact: 'Low',
    effort: 'Low',
    how: 'Read the heading outline from H1 to H2 to H3.',
    fix: 'Change the heading levels so each one follows the level above it.',
    appliesTo: ALL,
  },
  {
    id: 'indexable',
    title: 'The page is not blocked from indexing',
    area: 'Crawlability',
    impact: 'High',
    effort: 'Low',
    how: 'Check the robots meta tag and the X-Robots-Tag response header.',
    fix: 'Remove the noindex directive if the page should appear in search results.',
    appliesTo: ALL,
  },
  {
    id: 'status-200',
    title: 'The page returns a 200 response',
    area: 'Crawlability',
    impact: 'High',
    effort: 'Medium',
    how: 'Check the status code the server returns for the page address.',
    fix: 'Fix the redirect so the page is served directly rather than through a chain.',
    appliesTo: ALL,
  },
  {
    id: 'not-orphan',
    title: 'At least one other page links to this page',
    area: 'Links',
    impact: 'High',
    effort: 'Medium',
    how: 'Search the site for links pointing at this page address.',
    fix: 'Link to it from a related page, a category page or the navigation.',
    appliesTo: ALL,
  },
  {
    id: 'descriptive-links',
    title: 'The links pointing at this page use descriptive anchor text',
    area: 'Links',
    impact: 'Medium',
    effort: 'Medium',
    how: 'Read the anchor text of the internal links that lead here.',
    fix: 'Replace "click here" and "read more" with words that describe the target page.',
    appliesTo: ALL,
  },
  {
    id: 'outbound-links',
    title: 'The page links out to useful references',
    area: 'Links',
    impact: 'Low',
    effort: 'Low',
    how: 'Look for external links in the body content.',
    fix: 'Cite the sources a reader would want to check.',
    appliesTo: ALL,
  },
  {
    id: 'no-broken-links',
    title: 'Every link on the page works',
    area: 'Links',
    impact: 'Medium',
    effort: 'Medium',
    how: 'Check each link address for a 404 or 500 response.',
    fix: 'Remove or replace the broken links.',
    appliesTo: ALL,
  },
  {
    id: 'mobile-friendly',
    title: 'The page works on a phone',
    area: 'Mobile',
    impact: 'High',
    effort: 'Medium',
    how: 'Open the page at a narrow width and check for sideways scrolling and cramped text.',
    fix: 'Make the layout stack, keep tap targets large and let text wrap.',
    appliesTo: ALL,
  },
  {
    id: 'viewport',
    title: 'The page declares a viewport meta tag',
    area: 'Mobile',
    impact: 'Medium',
    effort: 'Low',
    how: 'Look for a meta name="viewport" tag in the head.',
    fix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.',
    appliesTo: ALL,
  },
  {
    id: 'image-alt',
    title: 'Every image has an alt attribute',
    area: 'Accessibility',
    impact: 'Medium',
    effort: 'Low',
    how: 'Look at each image and check that it has an alt attribute.',
    fix: 'Describe the image, or use an empty alt when it is purely decorative.',
    appliesTo: ALL,
  },
  {
    id: 'image-size',
    title: 'Images are served at a sensible size',
    area: 'Performance',
    impact: 'High',
    effort: 'Medium',
    how: 'Compare the width of each image file with the width it is displayed at.',
    fix: 'Resize and re-encode the image, and serve a modern format such as WebP or AVIF.',
    appliesTo: ALL,
  },
  {
    id: 'lazy-loading',
    title: 'Images below the fold are lazy loaded',
    area: 'Performance',
    impact: 'Medium',
    effort: 'Low',
    how: 'Check the loading attribute on the images further down the page.',
    fix: 'Add loading="lazy" to the images that are not in the first screen.',
    appliesTo: ALL,
  },
  {
    id: 'render-blocking',
    title: 'The page does not block the first render',
    area: 'Performance',
    impact: 'High',
    effort: 'Medium',
    how: 'Look at the stylesheets and scripts in the head of the page.',
    fix: 'Inline the critical CSS, defer the rest and load the scripts asynchronously.',
    appliesTo: ALL,
  },
  {
    id: 'font-loading',
    title: 'Web fonts load without blocking the text',
    area: 'Performance',
    impact: 'Medium',
    effort: 'Medium',
    how: 'Check whether the font files are preloaded and whether font-display is set.',
    fix: 'Preload the main font file, use font-display: swap and subset the character set.',
    appliesTo: ALL,
  },
  {
    id: 'caching',
    title: 'Static files are served with a long cache life',
    area: 'Performance',
    impact: 'Medium',
    effort: 'Low',
    how: 'Check the Cache-Control header on a CSS, JS or image file.',
    fix: 'Serve static assets with a max-age of a year and version the file name.',
    appliesTo: ALL,
  },
  {
    id: 'structured-data',
    title: 'The page has structured data that matches its type',
    area: 'Structured data',
    impact: 'Medium',
    effort: 'Medium',
    how: 'Check for a JSON-LD block in the page and confirm the properties are filled in.',
    fix: 'Add the type that fits the page — Article, Product, FAQPage or BreadcrumbList.',
    appliesTo: ALL,
  },
  {
    id: 'breadcrumbs',
    title: 'The page shows a breadcrumb trail',
    area: 'Structured data',
    impact: 'Low',
    effort: 'Low',
    how: 'Look for a breadcrumb navigation near the top of the page.',
    fix: 'Add a visible breadcrumb trail and mark it up as a BreadcrumbList.',
    appliesTo: ALL,
  },
  {
    id: 'content-depth',
    title: 'The page answers the question it is about',
    area: 'Content',
    impact: 'High',
    effort: 'High',
    how: 'Compare the page with what someone searching for this topic would need.',
    fix: 'Cover the sub-questions, add the missing detail and answer the question up front.',
    appliesTo: ['blog', 'docs', 'landing'],
  },
  {
    id: 'intro-answer',
    title: 'The main answer appears near the top of the page',
    area: 'Content',
    impact: 'Medium',
    effort: 'Low',
    how: 'Read the first screen of the page.',
    fix: 'Move the summary or answer above the fold.',
    appliesTo: ['blog', 'docs', 'landing'],
  },
  {
    id: 'readable-length',
    title: 'The page is long enough to cover the topic',
    area: 'Content',
    impact: 'Medium',
    effort: 'High',
    how: 'Count the words and compare them with the pages that already rank for the topic.',
    fix: 'Add the sections readers need, such as examples, steps and common questions.',
    appliesTo: ['blog', 'docs'],
  },
  {
    id: 'original-content',
    title: 'The page contains something of its own',
    area: 'Content',
    impact: 'High',
    effort: 'High',
    how: 'Compare the page with the other pages covering the same subject.',
    fix: 'Add original data, expert quotes, examples or a point of view that is not copied.',
    appliesTo: ['blog', 'docs', 'landing'],
  },
  {
    id: 'internal-links',
    title: 'The page links to the rest of the site',
    area: 'Links',
    impact: 'Medium',
    effort: 'Low',
    how: 'Count the internal links in the body of the page.',
    fix: 'Link to the related articles, products and pages a reader would want next.',
    appliesTo: ALL,
  },
  {
    id: 'faq',
    title: 'The page answers the questions people actually ask',
    area: 'Content',
    impact: 'Medium',
    effort: 'Medium',
    how: 'Look at the questions people ask about this topic and check each is covered.',
    fix: 'Add a question and answer section, and mark it up as an FAQPage.',
    appliesTo: ['blog', 'product', 'docs', 'local'],
  },
  {
    id: 'schema-price',
    title: 'Prices, ratings and reviews are marked up',
    area: 'Structured data',
    impact: 'High',
    effort: 'Medium',
    how: 'Check the Product markup includes the price, the currency and the availability.',
    fix: 'Add the offer and rating properties that match what the page shows.',
    appliesTo: ['product', 'category'],
  },
  {
    id: 'reviews-visible',
    title: 'Reviews on the page are visible without a click',
    area: 'Content',
    impact: 'Medium',
    effort: 'Low',
    how: 'Check that the review text is on the page rather than behind a tab.',
    fix: 'Render the reviews in the page HTML so that they can be indexed.',
    appliesTo: ['product', 'local'],
  },
  {
    id: 'product-variations',
    title: 'Product variations have their own pages or a canonical rule',
    area: 'Crawlability',
    impact: 'Medium',
    effort: 'Medium',
    how: 'Check how colour and size options are handled in the address.',
    fix: 'Give each real variation its own indexable page, or point every variation at the main product with a canonical.',
    appliesTo: ['product', 'category'],
  },
  {
    id: 'stock-and-shipping',
    title: 'Availability and delivery information are on the page',
    area: 'Content',
    impact: 'Medium',
    effort: 'Low',
    how: 'Check whether stock status and delivery times appear next to the price.',
    fix: 'Show the stock state and the delivery estimate in the page content.',
    appliesTo: ['product', 'local'],
  },
  {
    id: 'cta-above-fold',
    title: 'The main action is visible without scrolling',
    area: 'Conversion',
    impact: 'High',
    effort: 'Low',
    how: 'Load the page at a normal screen height and look for the primary button.',
    fix: 'Move the main call to action above the fold and give it a clear label.',
    appliesTo: ['product', 'landing', 'local'],
  },
  {
    id: 'conversion-path',
    title: 'The page removes friction from the main action',
    area: 'Conversion',
    impact: 'High',
    effort: 'Medium',
    how: 'Follow the form or checkout from the button to the confirmation.',
    fix: 'Cut the number of fields, ask only for what you need and keep the errors visible.',
    appliesTo: ['landing', 'product', 'local'],
  },
  {
    id: 'social-proof',
    title: 'The page shows proof that other people have used it',
    area: 'Trust',
    impact: 'Medium',
    effort: 'Medium',
    how: 'Look for customer logos, case studies, testimonials or numbers.',
    fix: 'Add real customer evidence near the main action.',
    appliesTo: ['landing', 'product', 'local'],
  },
  {
    id: 'trust-signals',
    title: 'The page shows who is behind it',
    area: 'Trust',
    impact: 'Medium',
    effort: 'Low',
    how: 'Check for a company name, an address, a contact route and a privacy policy link.',
    fix: 'Add the details a buyer needs to trust the business.',
    appliesTo: ['landing', 'product', 'local'],
  },
  {
    id: 'filtered-navigation',
    title: 'Category pages offer filters that work',
    area: 'Content',
    impact: 'Medium',
    effort: 'High',
    how: 'Try the filters and check that they narrow the results.',
    fix: 'Connect the filters to real queries and keep the filtered URLs crawlable.',
    appliesTo: ['category'],
  },
  {
    id: 'category-intro',
    title: 'The category page has an introduction',
    area: 'Content',
    impact: 'Medium',
    effort: 'Low',
    how: 'Read the text above the product list.',
    fix: 'Write a short introduction that explains what the category holds and helps people choose.',
    appliesTo: ['category'],
  },
  {
    id: 'category-pagination',
    title: 'The category pages can be crawled',
    area: 'Crawlability',
    impact: 'Medium',
    effort: 'Low',
    how: 'Follow the pagination links and check that each page returns a 200.',
    fix: 'Use real, crawlable links between pages rather than a JavaScript-only pager.',
    appliesTo: ['category'],
  },
  {
    id: 'nap-consistency',
    title: 'The name, address and phone number match the other listings',
    area: 'Trust',
    impact: 'High',
    effort: 'Low',
    how: 'Compare the details on the page with the listings on local directories.',
    fix: 'Use exactly the same spelling of the name, address and phone number everywhere.',
    appliesTo: ['local'],
  },
  {
    id: 'local-area',
    title: 'The page names the areas it serves',
    area: 'Content',
    impact: 'Medium',
    effort: 'Low',
    how: 'Check whether the towns and neighbourhoods served are named.',
    fix: 'List the areas covered and link to a page for each one.',
    appliesTo: ['local'],
  },
  {
    id: 'local-schema',
    title: 'The business details are marked up as a LocalBusiness',
    area: 'Structured data',
    impact: 'Medium',
    effort: 'Medium',
    how: 'Check the markup for the address, opening hours and telephone number.',
    fix: 'Add the LocalBusiness properties that match the page.',
    appliesTo: ['local'],
  },
  {
    id: 'docs-navigation',
    title: 'The documentation has a working table of contents',
    area: 'Navigation',
    impact: 'Medium',
    effort: 'Low',
    how: 'Check that the contents list links to each section.',
    fix: 'Anchor every contents entry to the heading it names.',
    appliesTo: ['docs'],
  },
  {
    id: 'docs-code-samples',
    title: 'The code samples can be copied',
    area: 'Content',
    impact: 'Low',
    effort: 'Low',
    how: 'Try to select and copy a code block.',
    fix: 'Make sure the sample is real text and not an image.',
    appliesTo: ['docs'],
  },
  {
    id: 'docs-version',
    title: 'The documentation states which version it covers',
    area: 'Content',
    impact: 'Low',
    effort: 'Low',
    how: 'Look for the version number near the top of the page.',
    fix: 'State the version and link to the other versions.',
    appliesTo: ['docs'],
  },
]

/** The impact order used when sorting. */
const IMPACT_ORDER: ImpactLevel[] = ['High', 'Medium', 'Low']
/** The effort order used when sorting. */
const EFFORT_ORDER: EffortLevel[] = ['Low', 'Medium', 'High']

/** Build the checklist for a page type, sorted by impact and then effort. */
export function buildChecklist(pageType: PageType): ChecklistItem[] {
  return CHECKLIST_ITEMS.filter((item) => item.appliesTo.includes(pageType)).sort((a, b) => {
    const impact = IMPACT_ORDER.indexOf(a.impact) - IMPACT_ORDER.indexOf(b.impact)
    if (impact !== 0) return impact
    return EFFORT_ORDER.indexOf(a.effort) - EFFORT_ORDER.indexOf(b.effort)
  })
}

/** Group a checklist by impact, keeping the sort order. */
export function groupByImpact(items: ChecklistItem[]): {
  impact: ImpactLevel
  items: ChecklistItem[]
}[] {
  return IMPACT_ORDER.map((impact) => ({
    impact,
    items: items.filter((item) => item.impact === impact),
  })).filter((group) => group.items.length > 0)
}

/** The items that give the most for the least work. */
export function quickWins(items: ChecklistItem[]): ChecklistItem[] {
  return items.filter((item) => item.impact === 'High' && item.effort === 'Low')
}

/** Render the checklist as Markdown. */
export function checklistToMarkdown(
  pageType: PageType,
  items: ChecklistItem[],
  done: string[] = [],
): string {
  const doneSet = new Set(done)
  const label = PAGE_TYPES.find((entry) => entry.id === pageType)?.label ?? pageType
  const lines: string[] = [`# On-page audit checklist — ${label}`, '']

  for (const group of groupByImpact(items)) {
    lines.push(`## ${group.impact} impact`)
    lines.push('')
    for (const item of group.items) {
      lines.push(`- [${doneSet.has(item.id) ? 'x' : ' '}] **${item.title}** (${item.area}, ${item.effort} effort)`)
      lines.push(`  - How: ${item.how}`)
      lines.push(`  - Fix: ${item.fix}`)
    }
    lines.push('')
  }

  return lines.join('\n')
}

/** Render the checklist as CSV. */
export function checklistToCsv(items: ChecklistItem[]): string {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`
  const lines = [['impact', 'effort', 'area', 'check', 'how', 'fix'].map(escape).join(',')]
  for (const item of items) {
    lines.push(
      [item.impact, item.effort, item.area, item.title, item.how, item.fix].map(escape).join(','),
    )
  }
  return lines.join('\n')
}
