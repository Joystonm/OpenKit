import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { w2SeoTools } from './index'
import { measurePixels, truncateToPixels } from './lib/text-measure'
import { checkTitle, findDuplicateTitles, suggestTitle } from './lib/title-tag'
import { checkDescription, clipToWords } from './lib/meta-description'
import { checkSlug, findStopWords, suggestSlug } from './lib/slug'
import { classifyIntent } from './lib/search-intent'
import { analyseRedirects, buildRedirectMap, parseRedirectRows, redirectsToCsv, resolveRedirect } from './lib/redirects'
import { buildHreflang, findReciprocityGaps, validateLocale } from './lib/hreflang'
import { validateStructuredData } from './lib/structured-data'
import { buildChecklist, checklistToCsv, groupByImpact } from './lib/audit-checklist'
import { scoreIssues } from './lib/page-speed'

describe('w2-seo registry', () => {
  it('publishes exactly 10 tools with unique seo- slugs', () => {
    expect(w2SeoTools).toHaveLength(10)
    const slugs = w2SeoTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(10)
    for (const tool of w2SeoTools) {
      expect(tool.slug.startsWith('seo-')).toBe(true)
      expect(tool.categoryId).toBe('seo')
      expect(tool.featured).toBe(false)
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.description.length).toBeGreaterThan(0)
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
    }
    expect(w2SeoTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)
  })

  it('loads every implementation as a component', async () => {
    for (const tool of w2SeoTools) {
      const module = await tool.load()
      expect(typeof module.default).toBe('function')
      const view = render(<module.default tool={tool} params={new URLSearchParams()} />)
      expect(view.container.textContent?.length).toBeGreaterThan(0)
      view.unmount()
    }
  })
})

describe('serp pixel measurement', () => {
  it('measures text with the published Arial glyph metrics', () => {
    // H 722, e 556, l 222, l 222, o 556 = 2278/1000 em.
    expect(measurePixels('Hello', 20)).toBeCloseTo(45.56, 2)
    expect(measurePixels('', 20)).toBe(0)
  })

  it('truncates on a word boundary to fit the pixel budget', () => {
    const result = truncateToPixels('the quick brown fox jumps over the lazy dog', 120, 20)
    expect(result.truncated).toBe(true)
    expect(measurePixels(result.text, 20)).toBeLessThanOrEqual(120)
    expect(result.text.endsWith('dog')).toBe(false)
  })
})

describe('title tag checks', () => {
  it('reports the length, the pixel width and the keyword position', () => {
    const result = checkTitle({
      title: 'How to Train for a Marathon: A 16-Week Plan for Beginners',
      keyword: 'marathon training',
      brand: '',
      otherTitles: [],
    })
    expect(result.chars).toBe(57)
    expect(result.pixels).toBeGreaterThan(0)
    expect(result.keywordFound).toBe(false)
    expect(result.checks.find((check) => check.id === 'keyword')?.level).toBe('error')
  })

  it('flags a title that is too long', () => {
    const result = checkTitle({
      title: 'The Complete And Definitive Guide To Training For Your First Half Marathon In 2026',
      keyword: 'half marathon',
      brand: '',
      otherTitles: [],
    })
    expect(result.chars).toBeGreaterThan(60)
    expect(result.checks.find((check) => check.id === 'length')?.level).toBe('warn')
  })

  it('finds duplicate titles on the same site', () => {
    const duplicates = findDuplicateTitles('How to train for a marathon', [
      { path: '/blog/a', title: 'How to train for a marathon' },
      { path: '/blog/b', title: 'Choosing running shoes' },
    ])
    expect(duplicates).toHaveLength(1)
    expect(duplicates[0].path).toBe('/blog/a')
  })

  it('rewrites a title so the keyword comes first', () => {
    const suggestion = suggestTitle({
      title: 'The 16-Week Plan | Marathon Training for Beginners',
      keyword: 'marathon training',
      brand: '',
      otherTitles: [],
    })
    expect(suggestion.title.startsWith('Marathon Training')).toBe(true)
    expect(suggestion.notes.length).toBeGreaterThan(0)
  })
})

describe('meta description checks', () => {
  it('finds the call to action and the missing keyword', () => {
    const result = checkDescription({
      description: 'Everything you need to know about marathon training. Learn more today.',
      keyword: 'marathon training plan',
      secondaryKeywords: ['race prep'],
      title: 'Marathon Training',
    })
    expect(result.hasCta).toBe(true)
    expect(result.ctaPhrase).toBe('learn more')
    expect(result.checks.find((check) => check.id === 'keyword')?.level).toBe('error')
    expect(result.secondaryCoverage[0].found).toBe(false)
  })

  it('previews the snippet the way it would be cut', () => {
    const long =
      'A meta description that keeps going and going and going until it runs well past the cut-off point for a desktop snippet, so nobody ever sees the end of it at all.'
    expect(long.length).toBeGreaterThan(155)
    const result = checkDescription({
      description: long,
      keyword: '',
      secondaryKeywords: [],
      title: '',
    })
    expect(result.desktopPreview.length).toBeLessThanOrEqual(156)
    expect(result.desktopPreview.endsWith('…')).toBe(true)
    expect(result.mobilePreview.length).toBeLessThanOrEqual(121)
    expect(result.mobilePreview.endsWith('…')).toBe(true)
  })

  it('clips on a word boundary', () => {
    expect(clipToWords('one two three four five', 10)).toBe('one two…')
  })
})

describe('slug checks', () => {
  it('lists the stop words in a slug', () => {
    expect(findStopWords('a-guide-to-marathon-training')).toEqual(['a', 'to'])
    const result = checkSlug({
      slug: '/blog/a-guide-to-marathon-training',
      keyword: 'marathon training',
    })
    expect(result.stopWords.length).toBe(2)
    expect(result.checks.find((check) => check.id === 'stop-words')?.level).toBe('warn')
  })

  it('rewrites a messy slug but keeps the section it lives in', () => {
    const suggestion = suggestSlug(
      '/blog/The_Ultimate Guide to Marathon Training!',
      'marathon training',
    )
    expect(suggestion.slug).toBe('/blog/ultimate-guide-marathon-training')
    expect(suggestion.notes.length).toBeGreaterThan(0)
  })

  it('warns about a slug that is far too long', () => {
    const result = checkSlug({
      slug: 'a-very-long-slug-that-keeps-going-and-going-and-going-well-past-any-sensible-limit',
      keyword: '',
    })
    expect(result.checks.find((check) => check.id === 'length')?.level).toBe('warn')
  })
})

describe('search intent classification', () => {
  it('picks the intent from the modifier patterns', () => {
    expect(classifyIntent('best running shoes for beginners').intent).toBe('commercial')
    expect(classifyIntent('how to train for a marathon').intent).toBe('informational')
    expect(classifyIntent('nike login').intent).toBe('navigational')
    expect(classifyIntent('buy marathon training plan').intent).toBe('transactional')
  })

  it('reports the signals that fired and says when nothing matched', () => {
    const result = classifyIntent('best running shoes for beginners')
    expect(result.signals.length).toBeGreaterThan(0)
    expect(result.signals[0].matched.toLowerCase()).toContain('best')

    const unclear = classifyIntent('shoes')
    expect(unclear.intent).toBeNull()
    expect(unclear.notes.length).toBeGreaterThan(0)
  })
})

describe('redirect map', () => {
  it('follows a chain to its final destination', () => {
    const analysis = analyseRedirects('/a | /b\n/b | /c\n/c | /d')
    const first = analysis.rules[0]
    expect(first.isChain).toBe(true)
    expect(first.hops).toBe(3)
    expect(first.finalUrl).toBe('/d')
  })

  it('detects a loop and a self redirect', () => {
    const loop = analyseRedirects('/a | /b\n/b | /a')
    expect(loop.rules[0].isLoop).toBe(true)
    expect(loop.issues.some((issue) => issue.code === 'redirect-loop')).toBe(true)

    const self = analyseRedirects('/a | /a')
    expect(self.rules[0].isSelf).toBe(true)
    expect(self.valid).toBe(false)
  })

  it('flags a temporary status on a permanent move', () => {
    const analysis = analyseRedirects('/old | /new | 302')
    expect(analysis.rules[0].status).toBe(302)
    expect(analysis.issues.some((issue) => issue.code === 'temporary-status')).toBe(true)
  })

  it('resolves a map and exports it as CSV', () => {
    const rows = parseRedirectRows('/a | /b\n/b | /c')
    const resolved = resolveRedirect('/a', buildRedirectMap(rows))
    expect(resolved.finalUrl).toBe('/c')
    expect(resolved.hops).toBe(2)

    const csv = redirectsToCsv(analyseRedirects('/a | /b | 301'))
    expect(csv.split('\n')[0]).toBe('"old_url","new_url","status","hops","final_url","flags"')
    expect(csv).toContain('"/a","/b","301"')
  })
})

describe('hreflang annotations', () => {
  it('checks the locale codes', () => {
    expect(validateLocale('en-GB')).toBeNull()
    expect(validateLocale('x-default')).toBeNull()
    expect(validateLocale('en')).toBeNull()
    expect(validateLocale('zz')).toContain('ISO 639-1')
    expect(validateLocale('en-XX')).toContain('ISO 3166-1')
  })

  it('finds a page that is missing a locale the other pages have', () => {
    const entries = [
      { page: 'home', locale: 'en-GB', url: 'https://example.com/en/' },
      { page: 'home', locale: 'de-DE', url: 'https://example.com/de/' },
      { page: 'pricing', locale: 'en-GB', url: 'https://example.com/en/pricing' },
    ]
    const result = buildHreflang(entries)
    const gaps = findReciprocityGaps(entries)
    expect(Object.keys(gaps)).toEqual(['pricing'])
    expect(gaps.pricing).toEqual(['de-DE'])
    expect(result.issues.some((issue) => issue.code === 'not-reciprocal')).toBe(true)
  })

  it('builds the link tags and spots two locales sharing a URL', () => {
    const result = buildHreflang([
      { page: 'home', locale: 'en-GB', url: 'https://example.com/en/' },
      { page: 'home', locale: 'de-DE', url: 'https://example.com/en/' },
    ])
    expect(result.pages[0].linkTags[0]).toContain('hreflang="en-GB"')
    expect(result.issues.some((issue) => issue.code === 'duplicate-url')).toBe(true)
  })
})

describe('structured data validation', () => {
  it('reports every missing required property', () => {
    const json = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'How to train for a marathon',
    })
    const result = validateStructuredData(json)
    expect(result.spec?.type).toBe('Article')
    const missing = result.required.filter((entry) => !entry.present).map((entry) => entry.spec.path)
    expect(missing).toEqual(['image', 'datePublished', 'author'])
  })

  it('spots a property of the wrong type and a complete FAQ page', () => {
    const bad = validateStructuredData(
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'x',
        image: 'y',
        datePublished: 12345,
        author: { name: 'Ada' },
      }),
    )
    expect(bad.required.find((entry) => entry.spec.path === 'datePublished')?.wrongType).toBe(true)

    const faq = validateStructuredData(
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          { '@type': 'Question', name: 'How long?', acceptedAnswer: { '@type': 'Answer', text: 'Six days.' } },
        ],
      }),
    )
    expect(faq.required.every((entry) => entry.present)).toBe(true)
    expect(faq.required.every((entry) => !entry.empty)).toBe(true)
  })

  it('reports invalid JSON instead of throwing', () => {
    const result = validateStructuredData('{ not json')
    expect(result.ok).toBe(false)
    expect(result.issues[0].level).toBe('error')
  })
})

describe('audit checklist', () => {
  it('builds a checklist for the page type and groups it by impact', () => {
    const items = buildChecklist('blog')
    expect(items.length).toBeGreaterThan(10)
    expect(items.every((item) => item.appliesTo.includes('blog'))).toBe(true)

    const groups = groupByImpact(items)
    expect(groups[0].impact).toBe('High')
    const high = groups[0].items
    const medium = groups[1].items
    expect(high[high.length - 1].impact).toBe('High')
    expect(medium[0].impact).toBe('Medium')
  })

  it('exports the checklist as CSV', () => {
    const csv = checklistToCsv(buildChecklist('product'))
    expect(csv.split('\n')[0]).toBe('"impact","effort","area","check","how","fix"')
    expect(csv.split('\n').length).toBe(buildChecklist('product').length + 1)
  })
})

describe('page speed scoring', () => {
  it('ranks the cheap fix above the expensive one', () => {
    const result = scoreIssues('cache-headers | Files missing headers | 4\nlarge-js | Application bundle | 400')
    expect(result.issues[0].key).toBe('cache-headers')
    expect(result.issues[0].priority).toBeGreaterThan(result.issues[1].priority)
  })

  it('scores an oversized image and reports the saving', () => {
    const result = scoreIssues('image-size | Hero and gallery images | 2400')
    expect(result.issues).toHaveLength(1)
    expect(result.issues[0].impact).toBe(45)
    expect(result.issues[0].saving).toContain('KB')
  })

  it('says which rows it could not read', () => {
    const result = scoreIssues('mystery-issue | Something | 3')
    expect(result.issues).toHaveLength(0)
    expect(result.unknown).toEqual(['mystery-issue'])
  })
})
