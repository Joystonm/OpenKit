import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ComponentType } from 'react'

import {
  DEFAULT_VOICE_PROFILE,
  buildCommunityNames,
  buildContentCalendar,
  buildHashtagMix,
  buildHooks,
  buildLinkedinPost,
  buildThreadOutline,
  buildVideoScript,
  countCharacters,
  countPostCharacters,
  daysBetween,
  dedupeHashtags,
  findReservedWord,
  fitToLimit,
  groupHashtags,
  hashtagGuard,
  jargonDensity,
  projectFollowerGrowth,
  scoreVoice,
  splitHashtagMix,
  weeksToReachTarget,
  type VoiceProfile,
} from './lib'
import { w2SocialTools } from './index'
import SocialCopyTool from './hook-cta'
import SocialPlanningTool from './calendar-hashtag'
import SocialPostTool from './linkedin-thread'
import SocialCommunityTool from './community-growth'
import SocialBrandTool from './voice-video'
import type { ToolComponentProps, ToolMeta } from '@/types/tool'

describe('w2 social tool metadata', () => {
  it('registers exactly 10 tools with soc- slugs and unique ids', () => {
    expect(w2SocialTools).toHaveLength(10)

    const slugs = w2SocialTools.map((tool) => tool.slug)
    const ids = w2SocialTools.map((tool) => tool.id)

    expect(new Set(slugs).size).toBe(10)
    expect(new Set(ids).size).toBe(10)
    slugs.forEach((slug) => expect(slug.startsWith('soc-')).toBe(true))
  })

  it('gives every tool enough keywords, aliases and a short description', () => {
    for (const tool of w2SocialTools) {
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.categoryId).toBe('social')
      expect(tool.featured).toBe(false)
    }
  })

  it('marks at most two tools as popular', () => {
    expect(w2SocialTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)
  })
})

describe('character counting', () => {
  it('counts every character, spaces included', () => {
    expect(countCharacters('cold brew')).toBe(9)
    expect(countCharacters('')).toBe(0)
    expect(countCharacters('a\nb')).toBe(3)
  })

  it('charges a flat 23 characters for links on X only', () => {
    const withLink = 'look at this https://example.com/a/very/long/path'

    expect(countPostCharacters(withLink, 'x')).toBe(
      'look at this '.length + 23,
    )
    expect(countPostCharacters(withLink, 'instagram')).toBe(withLink.length)
  })

  it('cuts text down to a limit on a word boundary', () => {
    const result = fitToLimit('the quick brown fox jumps', 12)

    expect(result.trimmed).toBe(true)
    expect(result.text.length).toBeLessThanOrEqual(12)
    expect(result.text.startsWith('the quick')).toBe(true)
  })
})

describe('hashtag helpers', () => {
  it('removes duplicates regardless of the hash and the case', () => {
    const deduped = dedupeHashtags([
      { tag: '#Espresso', kind: 'niche' },
      { tag: 'espresso', kind: 'broad' },
      { tag: '# espresso ', kind: 'niche' },
      { tag: 'pourover', kind: 'niche' },
    ])

    expect(deduped).toHaveLength(2)
    expect(deduped[0]).toEqual({ tag: '#espresso', kind: 'niche' })
    expect(deduped[1].tag).toBe('#pourover')
  })

  it('groups tags by their kind', () => {
    const groups = groupHashtags([
      { tag: '#tips', kind: 'broad' },
      { tag: '#espresso', kind: 'niche' },
      { tag: '#tips', kind: 'broad' },
    ])

    expect(groups.broad).toEqual(['#tips', '#tips'])
    expect(groups.niche).toEqual(['#espresso'])
    expect(groups.brand).toEqual([])
  })

  it('splits a total into broad and niche counts that add back up', () => {
    const split = splitHashtagMix(15, 40)

    expect(split.broad).toBe(6)
    expect(split.niche).toBe(9)
    expect(split.broad + split.niche).toBe(15)
  })

  it('builds a mix and reports how many duplicates it removed', () => {
    const mix = buildHashtagMix({
      topic: 'espresso',
      keywords: ['espresso', 'pourover'],
      brand: 'Acme Coffee',
      broadCount: 3,
      nicheCount: 4,
      brandCount: 2,
    })

    // The keyword "espresso" repeats the topic tag, so it is dropped.
    expect(mix.duplicatesRemoved).toBe(1)
    expect(mix.all.length).toBe(mix.generated)
    expect(new Set(mix.all).size).toBe(mix.all.length)
    expect(mix.groups.broad).toHaveLength(3)
    expect(mix.groups.brand).toHaveLength(2)
  })

  it('flags a hashtag set that is too long for the platform', () => {
    const guard = hashtagGuard(['#a'.padEnd(400, 'a')], 'instagram')

    expect(guard.used).toBe(400)
    expect(guard.remaining).toBe(guard.platform.limit - 400)
    expect(guard.fits).toBe(true)
  })

  it('applies the 30 tag limit on Instagram', () => {
    const tags = Array.from({ length: 31 }, (_unused, index) => `#tag${index}`)
    const guard = hashtagGuard(tags, 'instagram')

    expect(guard.maxTags).toBe(30)
    expect(guard.overTagLimit).toBe(true)
    expect(guard.fits).toBe(false)
  })
})

describe('follower growth projection', () => {
  it('compounds the weekly rate', () => {
    const rows = projectFollowerGrowth({ start: 1000, weeklyRatePercent: 10, weeks: 3 })

    expect(rows).toHaveLength(3)
    expect(rows[0].followers).toBe(1100)
    expect(rows[1].followers).toBe(1210)
    expect(rows[2].followers).toBe(1331)
    expect(rows[2].cumulativeGain).toBe(331)
  })

  it('shows the weekly gain growing as the base grows', () => {
    const rows = projectFollowerGrowth({ start: 500, weeklyRatePercent: 5, weeks: 4 })

    expect(rows[0].weeklyGain).toBe(25)
    expect(rows[3].weeklyGain).toBeGreaterThan(rows[0].weeklyGain)
  })

  it('works out how many weeks a goal needs', () => {
    expect(weeksToReachTarget(1000, 10, 1210)).toBe(2)
    expect(weeksToReachTarget(1000, 10, 1000)).toBeNull()
    expect(weeksToReachTarget(1000, 0, 2000)).toBeNull()
  })

  it('counts the days between two dates', () => {
    expect(daysBetween('2026-01-05', '2026-04-06')).toBe(91)
    expect(daysBetween('2026-01-05', 'not-a-date')).toBeNull()
  })
})

describe('voice scoring', () => {
  const profile: VoiceProfile = {
    ...DEFAULT_VOICE_PROFILE,
    doWords: ['help'],
    dontWords: ['utilize'],
    maxSentenceWords: 20,
    targetGrade: 8,
  }

  it('punishes a banned word and reports where it appears', () => {
    const report = scoreVoice('We utilize the tool every day.', profile)

    expect(report.score).toBeLessThan(100)
    expect(report.findings.some((finding) => finding.kind === 'dont-word')).toBe(true)
  })

  it('gives a plain, short, friendly line a high score', () => {
    const report = scoreVoice(
      'This will help you get started. It is simple and it works.',
      { ...profile, formality: 30, friendliness: 70, energy: 40, jargon: 5 },
    )

    expect(report.score).toBeGreaterThan(70)
    expect(report.verdict).toBe('On voice')
  })

  it('flags sentences that run over the length limit', () => {
    const long = 'word '.repeat(30).trim() + '.'
    const report = scoreVoice(long, { ...profile, maxSentenceWords: 10 })

    expect(report.findings.some((finding) => finding.kind === 'long-sentence')).toBe(true)
  })

  it('reports the reading grade and flags a mismatch', () => {
    const report = scoreVoice(
      'The implementation of our methodology necessitates comprehensive documentation.',
      { ...profile, targetGrade: 5 },
    )

    expect(report.grade).toBeGreaterThan(5)
    expect(report.findings.some((finding) => finding.kind === 'reading-level')).toBe(true)
  })

  it('returns an empty finding set when there is no copy', () => {
    const report = scoreVoice('   ', profile)

    expect(report.words).toBe(0)
    expect(report.score).toBe(0)
    expect(report.findings[0].kind).toBe('empty')
  })

  it('measures the share of jargon words', () => {
    // Three jargon terms in six words.
    expect(jargonDensity('We utilize leverage synergy every day')).toBe(50)
    expect(jargonDensity('We use the machine every day')).toBe(0)
  })
})

describe('copy builders', () => {
  it('fills the topic into every hook and keeps a number placeholder', () => {
    const hooks = buildHooks('question', 'cold brew', '', 3)

    expect(hooks).toHaveLength(3)
    hooks.forEach((hook) => expect(hook).toContain('Cold brew'))

    const statistic = buildHooks('statistic', 'cold brew', '', 1)
    expect(statistic[0]).toContain('[your number]')

    const withNumber = buildHooks('statistic', 'cold brew', '68', 1)
    expect(withNumber[0]).toContain('68')
  })

  it('returns nothing when there is no topic', () => {
    expect(buildHooks('question', '  ', '', 3)).toEqual([])
  })

  it('assembles a LinkedIn post and keeps it inside the limit', () => {
    const post = buildLinkedinPost({
      topic: 'remote onboarding',
      tone: 'conversational',
      keyPoints: ['Ship a kit', 'Book a call'],
      hashtags: ['#remotework', '#remotework'],
      limit: 3000,
    })

    expect(post.hook.length).toBeGreaterThan(0)
    expect(post.body).toContain('• Ship a kit')
    expect(post.hashtags).toEqual(['#remotework'])
    expect(post.characters).toBe(post.full.length)
    expect(post.fits).toBe(true)
  })

  it('trims a post that is over the limit', () => {
    const post = buildLinkedinPost({
      topic: 'remote onboarding',
      tone: 'conversational',
      keyPoints: ['a'.repeat(200), 'b'.repeat(200), 'c'.repeat(200)],
      hashtags: [],
      limit: 300,
    })

    expect(post.fits).toBe(true)
    expect(post.trimmed).toBe(true)
    expect(post.characters).toBeLessThanOrEqual(300)
  })

  it('numbers a thread outline and gives each post a length target', () => {
    const outline = buildThreadOutline({
      topic: 'remote onboarding',
      posts: 5,
      points: ['Nobody owns the first week'],
      limit: 280,
    })

    expect(outline).toHaveLength(5)
    expect(outline[0].index).toBe(1)
    expect(outline[0].preview.startsWith('1/5 ')).toBe(true)
    expect(outline[0].lengthTarget).toBe(276)
    expect(outline.every((post) => post.characters <= post.lengthTarget + 4)).toBe(true)
  })

  it('plans a calendar with one slot per post per week', () => {
    const slots = buildContentCalendar({
      startDate: '2026-01-05',
      weeks: 3,
      postsPerWeek: 3,
      pillars: ['Tips', 'Reviews'],
      platform: 'instagram',
      formats: ['Image', 'Short video'],
      topic: 'home espresso',
    })

    expect(slots).toHaveLength(9)
    expect(slots.filter((slot) => slot.week === 2)).toHaveLength(3)
    expect(slots[0].date).toBe('2026-01-05')
    expect(slots[1].day).toBe('Wednesday')
    expect(slots.some((slot) => slot.fit === 'good')).toBe(true)
  })
})

describe('community names', () => {
  it('combines the supplied words and checks length and reserved words', () => {
    const names = buildCommunityNames({
      words: ['espresso', 'morning', 'support'],
      count: 8,
      maxLength: 24,
      topic: 'home espresso',
    })

    expect(names.length).toBeGreaterThan(0)
    names.forEach((name) => {
      expect(name.description).toContain('home espresso')
      expect(name.length).toBe(name.name.length)
    })
    expect(names.some((name) => name.reserved)).toBe(true)
  })

  it('finds a reserved word inside a name', () => {
    expect(findReservedWord('The Morning Support Crew')).toBe('support')
    expect(findReservedWord('Morning Roast Club')).toBeNull()
  })

  it('returns nothing without words', () => {
    expect(buildCommunityNames({ words: [], count: 5, maxLength: 20, topic: 'x' })).toEqual([])
  })
})

describe('video script', () => {
  it('splits the runtime between the hook and the beats', () => {
    const script = buildVideoScript({
      hook: 'Three mistakes everyone makes brewing espresso',
      beats: ['Grind first', 'Weigh it', 'Rest the tamp'],
      duration: 45,
      wordsPerMinute: 140,
    })

    expect(script.beats).toHaveLength(4)
    expect(script.beats[0].label).toBe('Hook')
    expect(script.totalSeconds).toBeLessThanOrEqual(45)
    expect(script.beats[0].onScreen.length).toBeGreaterThan(0)
    expect(script.beats[1].shot.length).toBeGreaterThan(0)
  })

  it('warns when the script is longer than the runtime allows', () => {
    const script = buildVideoScript({
      hook: 'word '.repeat(40).trim(),
      beats: [],
      duration: 10,
      wordsPerMinute: 140,
    })

    expect(script.fits).toBe(false)
    expect(script.warning).not.toBeNull()
  })
})

describe('tool components', () => {
  /** The registry entry for a tool id. */
  function meta(id: string): ToolMeta {
    const found = w2SocialTools.find((tool) => tool.id === id)
    if (!found) throw new Error(`no tool registered under "${id}"`)
    return found
  }

  /** Which implementation file serves each tool id. */
  const components: Record<string, ComponentType<ToolComponentProps>> = {
    'soc-hook-generator': SocialCopyTool,
    'soc-cta-generator': SocialCopyTool,
    'soc-content-calendar-planner': SocialPlanningTool,
    'soc-hashtag-mix-generator': SocialPlanningTool,
    'soc-linkedin-post-generator': SocialPostTool,
    'soc-thread-outline-builder': SocialPostTool,
    'soc-community-name-generator': SocialCommunityTool,
    'soc-follower-growth-calculator': SocialCommunityTool,
    'soc-brand-voice-checker': SocialBrandTool,
    'soc-short-video-script-writer': SocialBrandTool,
  }

  /** A fragment each tool's output must contain, proving it computed something. */
  const expectedOutput: Record<string, string[]> = {
    'soc-hook-generator': ['Cold brew coffee'],
    'soc-cta-generator': ['Cold brew coffee'],
    'soc-content-calendar-planner': ['Week 1', 'Monday'],
    'soc-hashtag-mix-generator': ['#'],
    'soc-linkedin-post-generator': ['remote onboarding'],
    'soc-thread-outline-builder': ['1/'],
    'soc-community-name-generator': ['espresso'],
    'soc-follower-growth-calculator': ['Week 1'],
    'soc-brand-voice-checker': ['Voice score', 'Formality'],
    'soc-short-video-script-writer': ['Hook'],
  }

  for (const id of Object.keys(components)) {
    it(`renders ${id} with labelled inputs and a computed result`, () => {
      const Component = components[id]
      const { container } = render(<Component tool={meta(id)} />)
      const text = container.textContent ?? ''
      expect(text.length).toBeGreaterThan(40)

      // Every input needs a label bound to it through htmlFor.
      const controls = Array.from(container.querySelectorAll('input, textarea, select'))
      expect(controls.length).toBeGreaterThan(0)
      for (const control of controls) {
        const controlId = control.getAttribute('id')
        expect(controlId).toBeTruthy()
        expect(container.querySelector(`label[for="${controlId}"]`)).not.toBeNull()
      }

      // Icon-only buttons still need an accessible name.
      for (const button of Array.from(container.querySelectorAll('button'))) {
        const name = button.getAttribute('aria-label') ?? button.textContent?.trim() ?? ''
        expect(name.length).toBeGreaterThan(0)
      }

      // No fixed pixel width wide enough to overflow a phone.
      const wide = Array.from(container.querySelectorAll('*')).filter((element) =>
        (element.getAttribute('class') ?? '').includes('w-[9'),
      )
      expect(wide.length).toBe(0)

      for (const fragment of expectedOutput[id]) {
        expect(text).toContain(fragment)
      }
    })
  }
})
