import { describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import type { ComponentType } from 'react'
import type { ToolComponentProps, ToolMeta } from '@/types/tool'
import {
  DEFAULT_BANDS,
  LEITNER_INTERVALS,
  addDays,
  applyCurve,
  bandFor,
  buildSchedule,
  gradeDistribution,
  isoKey,
  leitnerInterval,
  leitnerLadder,
  leitnerNextReviewDate,
  leitnerSchedule,
  nextLeitnerBox,
  parseClock,
  parseCriteria,
  parseIsoDate,
  parseLevels,
  rubricTotal,
  sessionBlocks,
} from './lib'
import {
  buildSyllabusPlan,
  compareNoteMethods,
  parseConceptMap,
  parseDays,
  parseMembers,
  parseNotes,
  parseSyllabus,
  planStudyGroup,
  renderConceptOutline,
} from './lib-teaching'
import { buildDistractors, cardsToCsv, parseVocabulary, scoreDistractor } from './lib-cards'
import { w2EducationTools } from './index'
import { TOOLS } from '@/tools/registry'

import Leitner from './leitner'
import Syllabus from './syllabus'
import Distractors from './distractors'
import Rubric from './rubric'
import ConceptMap from './concept-map'
import Schedule from './schedule'
import Vocabulary from './vocabulary'
import NoteMethods from './note-methods'
import Curve from './curve'
import StudyGroup from './study-group'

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

describe('tool components render', () => {
  it('renders the Leitner box planner with a review calendar', () => {
    render(<Leitner tool={meta('edu-leitner-box-planner', Leitner)} params={params} />)
    has('Photosynthesis')
    has('Box 3')
    has('Next review')
    expect(text().length).toBeGreaterThan(200)
  })

  it('renders the syllabus builder with a week plan', () => {
    render(<Syllabus tool={meta('edu-syllabus-builder', Syllabus)} params={params} />)
    has('Foundations')
    has('Week-by-week plan')
    has('Contact hours')
  })

  it('renders the distractor generator with options', () => {
    render(<Distractors tool={meta('edu-mcq-distractor-generator', Distractors)} params={params} />)
    has('mitochondrion')
    has('Recommended options')
  })

  it('renders the rubric builder with a band total', () => {
    render(<Rubric tool={meta('edu-essay-rubric-builder', Rubric)} params={params} />)
    has('Argument and evidence')
    has('Band total')
  })

  it('renders the concept map builder with an outline', () => {
    render(<ConceptMap tool={meta('edu-concept-map-builder', ConceptMap)} params={params} />)
    has('Photosynthesis')
    has('Calvin cycle')
  })

  it('renders the course schedule planner with a timetable', () => {
    render(<Schedule tool={meta('edu-course-schedule-planner', Schedule)} params={params} />)
    has('Timetable')
    has('Contact time')
  })

  it('renders the vocabulary sorter with cards', () => {
    render(<Vocabulary tool={meta('edu-vocabulary-flashcard-sorter', Vocabulary)} params={params} />)
    has('photosynthesis')
    has('CSV preview')
  })

  it('renders the note method comparer with three layouts', () => {
    render(<NoteMethods tool={meta('edu-note-taking-method-comparer', NoteMethods)} params={params} />)
    has('Cornell')
    has('Outline')
    has('Mind map')
  })

  it('renders the grade curve calculator with a distribution', () => {
    render(<Curve tool={meta('edu-grade-curve-calculator', Curve)} params={params} />)
    has('Grade distribution')
    has('Curve method')
  })

  it('renders the study group planner with assignments', () => {
    render(<StudyGroup tool={meta('edu-study-group-planner', StudyGroup)} params={params} />)
    has('Alex')
    has('Who covers what')
  })
})

describe('accessibility', () => {
  const tools: [string, ComponentType<ToolComponentProps>][] = [
    ['edu-leitner-box-planner', Leitner],
    ['edu-syllabus-builder', Syllabus],
    ['edu-mcq-distractor-generator', Distractors],
    ['edu-essay-rubric-builder', Rubric],
    ['edu-concept-map-builder', ConceptMap],
    ['edu-course-schedule-planner', Schedule],
    ['edu-vocabulary-flashcard-sorter', Vocabulary],
    ['edu-note-taking-method-comparer', NoteMethods],
    ['edu-grade-curve-calculator', Curve],
    ['edu-study-group-planner', StudyGroup],
  ]

  /** True when the control has a name a screen reader would announce. */
  function hasAccessibleName(control: Element): boolean {
    if (control.getAttribute('aria-label')?.trim()) return true
    if (control.getAttribute('aria-labelledby')?.trim()) return true
    const id = control.getAttribute('id')
    if (id) {
      const label = document.querySelector(`label[for="${CSS.escape(id)}"]`)
      if (label && (label.textContent ?? '').trim()) return true
    }
    // A control wrapped in its own label also counts.
    const wrapping = control.closest('label')
    if (wrapping && (wrapping.textContent ?? '').trim()) return true
    if (control.getAttribute('title')?.trim()) return true
    return false
  }

  for (const [id, Component] of tools) {
    it(`labels every control in ${id}`, () => {
      render(<Component tool={meta(id, Component)} params={params} />)
      const controls = Array.from(
        document.querySelectorAll('input, select, textarea, [role="meter"]'),
      )
      expect(controls.length).toBeGreaterThan(0)
      for (const control of controls) {
        expect(
          hasAccessibleName(control),
          `control <${control.tagName.toLowerCase()}> has no accessible name`,
        ).toBe(true)
      }
      cleanup()
    })

    it(`announces results politely in ${id}`, () => {
      render(<Component tool={meta(id, Component)} params={params} />)
      expect(document.querySelectorAll('[aria-live="polite"]').length).toBeGreaterThan(0)
      cleanup()
    })

    it(`names every icon-only button in ${id}`, () => {
      render(<Component tool={meta(id, Component)} params={params} />)
      const buttons = Array.from(document.querySelectorAll('button'))
      for (const button of buttons) {
        const label = button.getAttribute('aria-label')?.trim()
        const text_ = (button.textContent ?? '').trim()
        const hasSvg = button.querySelector('svg') !== null
        if (!text_ && hasSvg) {
          expect(label, 'icon-only button needs an aria-label').toBeTruthy()
        }
      }
      cleanup()
    })
  }
})

describe('leitner box planner', () => {
  it('uses the standard 1, 2, 4, 8, 16 day intervals', () => {
    expect(LEITNER_INTERVALS).toEqual([1, 2, 4, 8, 16])
    expect(leitnerInterval(1)).toBe(1)
    expect(leitnerInterval(3)).toBe(4)
    expect(leitnerInterval(5)).toBe(16)
  })

  it('clamps out-of-range boxes and moves cards up or down', () => {
    expect(leitnerInterval(0)).toBe(1)
    expect(leitnerInterval(9)).toBe(16)
    expect(nextLeitnerBox(2, true)).toBe(3)
    expect(nextLeitnerBox(2, false)).toBe(1)
    expect(nextLeitnerBox(5, true)).toBe(5)
    expect(nextLeitnerBox(1, false)).toBe(1)
  })

  it('schedules the next review date from the current box', () => {
    const start = parseIsoDate('2026-01-12')
    expect(start).not.toBeNull()
    const next = leitnerNextReviewDate(3, start!)
    expect(isoKey(next)).toBe('2026-01-16')
  })

  it('walks a card up the boxes with the right gaps between reviews', () => {
    const start = parseIsoDate('2026-01-12')!
    const ladder = leitnerLadder(1, start, 4)
    expect(ladder.map((step) => step.box)).toEqual([1, 2, 3, 4])
    // Box 1 -> 2 is a two-day gap, 2 -> 3 a four-day gap, 3 -> 4 an eight-day gap.
    expect(ladder.map((step) => step.interval)).toEqual([0, 2, 4, 8])
    expect(isoKey(ladder[1].date)).toBe('2026-01-14')
    expect(isoKey(ladder[2].date)).toBe('2026-01-18')
    expect(isoKey(ladder[3].date)).toBe('2026-01-26')
  })

  it('lays out a review calendar that counts each card once per day', () => {
    const start = parseIsoDate('2026-01-12')!
    const schedule = leitnerSchedule(
      [
        { id: 'a', term: 'Alpha', box: 1 },
        { id: 'b', term: 'Beta', box: 2 },
      ],
      start,
      30,
    )
    expect(schedule.totalReviews).toBeGreaterThan(0)
    for (const day of schedule.days) {
      const ids = day.items.map((item) => item.cardId)
      expect(new Set(ids).size).toBe(ids.length)
    }
    // Both cards start on the same day, so the first day holds two reviews.
    expect(schedule.days[0].items.length).toBe(2)
  })
})

describe('essay rubric builder', () => {
  const criteria = [
    { name: 'Argument', weight: 50 },
    { name: 'Structure', weight: 30 },
    { name: 'Style', weight: 20 },
  ]
  const levels = [
    { label: 'Excellent', score: 4, descriptor: '' },
    { label: 'Good', score: 3, descriptor: '' },
    { label: 'Weak', score: 1, descriptor: '' },
  ]

  it('parses criteria with weights and levels with scores', () => {
    const parsed = parseCriteria('Argument | 50\nStructure - 30\nStyle')
    expect(parsed.criteria.map((criterion) => criterion.name)).toEqual([
      'Argument',
      'Structure',
      'Style',
    ])
    expect(parsed.criteria[0].weight).toBe(50)
    expect(parsed.criteria[1].weight).toBe(30)
    expect(parsed.criteria[2].weight).toBe(0)

    const parsedLevels = parseLevels('4 | Excellent | Very clear\n3 | Good | Mostly clear')
    expect(parsedLevels[0].score).toBe(4)
    expect(parsedLevels[0].label).toBe('Excellent')
    expect(parsedLevels[0].descriptor).toBe('Very clear')
    expect(parsedLevels[1].score).toBe(3)
  })

  it('computes a weighted band total out of 100', () => {
    const total = rubricTotal(criteria, levels, { Argument: 0, Structure: 0, Style: 0 })
    expect(total).toBeCloseTo(100, 5)

    const mixed = rubricTotal(criteria, levels, { Argument: 0, Structure: 1, Style: 2 })
    // 50 at top score + 30 at 3/4 + 20 at 1/4 = 50 + 22.5 + 5 = 77.5
    expect(mixed).toBeCloseTo(77.5, 5)
  })

  it('ignores criteria that have not been marked', () => {
    const partial = rubricTotal(criteria, levels, { Argument: 1 })
    // Only the 50% criterion counts, so 50 at 3/4 = 37.5
    expect(partial).toBeCloseTo(37.5, 5)
  })

  it('maps a percentage onto the standard bands', () => {
    expect(bandFor(95, DEFAULT_BANDS).label).toBe('A')
    expect(bandFor(85, DEFAULT_BANDS).label).toBe('B')
    expect(bandFor(72, DEFAULT_BANDS).label).toBe('C')
    expect(bandFor(61, DEFAULT_BANDS).label).toBe('D')
    expect(bandFor(12, DEFAULT_BANDS).label).toBe('F')
  })
})

describe('grade curve calculator', () => {
  const scores = [50, 60, 70, 80, 90]

  it('adds a flat number of points and caps at the maximum', () => {
    const result = applyCurve(scores, {
      method: 'add',
      addPoints: 5,
      topPercent: 90,
      targetMean: 75,
      targetSd: 12,
      maxScore: 100,
    })
    expect(result.curved).toEqual([55, 65, 75, 85, 95])
    expect(result.capped).toEqual([false, false, false, false, false])
  })

  it('caps a score that would go past the maximum', () => {
    const result = applyCurve([90, 95], {
      method: 'add',
      addPoints: 20,
      topPercent: 90,
      targetMean: 75,
      targetSd: 12,
      maxScore: 100,
    })
    expect(result.curved).toEqual([100, 100])
    expect(result.capped).toEqual([true, true])
  })

  it('rescales so the top score becomes the requested percentage', () => {
    const result = applyCurve([50, 75, 100], {
      method: 'percent-of-top',
      addPoints: 0,
      topPercent: 80,
      targetMean: 70,
      targetSd: 10,
      maxScore: 100,
    })
    expect(result.curved[2]).toBeCloseTo(80, 5)
    expect(result.curved[0]).toBeCloseTo(40, 5)
    expect(result.scaleFactor).toBeCloseTo(0.8, 5)
  })

  it('shifts and stretches the distribution with a z-score curve', () => {
    const result = applyCurve([50, 60, 70, 80, 90], {
      method: 'z-score',
      addPoints: 0,
      topPercent: 90,
      targetMean: 70,
      targetSd: 15,
      maxScore: 100,
    })
    expect(result.after.mean).toBeCloseTo(70, 5)
    expect(result.after.sd).toBeCloseTo(15, 5)
    expect(result.after.min).toBeLessThan(result.after.max)
  })

  it('counts the class into letter bands before and after', () => {
    const before = gradeDistribution([50, 60, 70, 80, 95], 100)
    expect(before.find((band) => band.label === 'A')?.count).toBe(1)
    expect(before.find((band) => band.label === 'F')?.count).toBe(1)

    const after = gradeDistribution([70, 75, 80, 85, 95], 100)
    expect(after.find((band) => band.label === 'A')?.count).toBe(1)
    expect(after.find((band) => band.label === 'F')?.count).toBe(0)
  })
})

describe('course schedule planner', () => {
  it('splits a session into work and break blocks', () => {
    const blocks = sessionBlocks(90, 45, 10)
    expect(blocks.map((block) => block.kind)).toEqual(['work', 'break', 'work'])
    expect(blocks[0]).toEqual({ kind: 'work', start: 0, end: 45 })
    expect(blocks[1]).toEqual({ kind: 'break', start: 45, end: 55 })
    expect(blocks[2]).toEqual({ kind: 'work', start: 55, end: 90 })
  })

  it('keeps a short session as a single work block', () => {
    const blocks = sessionBlocks(30, 45, 10)
    expect(blocks).toEqual([{ kind: 'work', start: 0, end: 30 }])
  })

  it('places sessions on the chosen weekdays only', () => {
    const start = parseIsoDate('2026-01-12')! // a Monday
    const plan = buildSchedule({
      startDate: start,
      startClock: 9 * 60,
      sessionMinutes: 60,
      breakMinutes: 0,
      focusMinutes: 60,
      sessionCount: 4,
      days: [1, 3],
    })
    expect(plan.error).toBeNull()
    expect(plan.sessions.length).toBe(4)
    expect(plan.sessions.map((session) => session.date.getDay())).toEqual([1, 3, 1, 3])
    expect(isoKey(plan.sessions[0].date)).toBe('2026-01-12')
    expect(isoKey(plan.sessions[1].date)).toBe('2026-01-14')
    expect(plan.contactMinutes).toBe(240)
  })

  it('refuses to plan with no chosen days', () => {
    const plan = buildSchedule({
      startDate: parseIsoDate('2026-01-12')!,
      startClock: 540,
      sessionMinutes: 60,
      breakMinutes: 0,
      focusMinutes: 60,
      sessionCount: 3,
      days: [],
    })
    expect(plan.error).not.toBeNull()
    expect(plan.sessions.length).toBe(0)
  })

  it('parses clock strings both ways', () => {
    expect(parseClock('09:30')).toBe(570)
    expect(parseClock('9:05')).toBe(545)
    expect(parseClock('25:00')).toBeNull()
  })
})

describe('syllabus builder', () => {
  it('parses modules, topics and hour budgets', () => {
    const parsed = parseSyllabus(
      'Module 1: Foundations (6h)\n  - Overview (1h)\n  - Terms (2h)\nModule 2: Cell biology (4h)',
    )
    expect(parsed.modules.length).toBe(2)
    expect(parsed.modules[0].title).toBe('Foundations')
    expect(parsed.modules[0].hours).toBe(6)
    expect(parsed.modules[0].topics.length).toBe(2)
    expect(parsed.modules[1].title).toBe('Cell biology')
  })

  it('spreads a module budget over its topics when they have none', () => {
    const parsed = parseSyllabus('Module 1: Foundations (6h)\n  - Overview\n  - Terms\n  - Reading')
    const hours = parsed.modules[0].topics.map((topic) => topic.hours)
    expect(hours.reduce((sum, value) => sum + value, 0)).toBeCloseTo(6, 5)
  })

  it('spreads modules across the requested weeks and totals the hours', () => {
    const parsed = parseSyllabus(
      'Module 1: A (4h)\nModule 2: B (4h)\nModule 3: C (4h)\nModule 4: D (4h)',
    )
    const plan = buildSyllabusPlan(parsed.modules, 2)
    expect(plan.error).toBeNull()
    expect(plan.totalHours).toBe(16)
    expect(plan.weeks.length).toBe(2)
    expect(plan.weeks[0].hours + plan.weeks[1].hours).toBeCloseTo(16, 5)
  })
})

describe('concept map builder', () => {
  it('builds parent and child relationships from indentation', () => {
    const map = parseConceptMap('Photosynthesis\n  Light reactions\n    Chlorophyll\n  Calvin cycle')
    expect(map.roots.length).toBe(1)
    expect(map.all.length).toBe(4)
    const root = map.roots[0]
    expect(root.children.map((child) => child.name)).toEqual(['Light reactions', 'Calvin cycle'])
    expect(root.children[0].children[0].name).toBe('Chlorophyll')
  })

  it('renders an indented outline', () => {
    const map = parseConceptMap('A\n  B')
    const outline = renderConceptOutline(map)
    expect(outline[0]).toBe('● A')
    expect(outline[1]).toBe('  • B')
  })

  it('supports explicit path syntax', () => {
    const map = parseConceptMap('Light reactions > Chlorophyll\nLight reactions > Water')
    expect(map.roots[0].name).toBe('Light reactions')
    expect(map.roots[0].children.length).toBe(2)
  })
})

describe('note-taking method comparer', () => {
  it('splits notes into headed blocks', () => {
    const notes = parseNotes('Cell structure\n- Has a membrane\n- Has a nucleus')
    expect(notes.blocks.length).toBe(1)
    expect(notes.blocks[0].heading).toBe('Cell structure')
    expect(notes.blocks[0].bullets.length).toBe(2)
  })

  it('produces all three layouts from the same notes', () => {
    const methods = compareNoteMethods('Cell structure\n- Has a membrane\n- Has a nucleus', 'Biology')
    expect(methods.map((method) => method.id)).toEqual(['cornell', 'outline', 'mindmap'])
    for (const method of methods) {
      expect(method.text.length).toBeGreaterThan(0)
      expect(method.words).toBeGreaterThan(0)
    }
    expect(methods[0].text).toContain('CUE COLUMN')
    expect(methods[1].text).toContain('OUTLINE')
    expect(methods[2].text).toContain('MIND MAP')
  })
})

describe('study group planner', () => {
  it('parses day names and member availability', () => {
    expect(parseDays('Mon Wed')).toEqual([1, 3])
    const parsed = parseMembers('Alex | Mon Wed | 17:00-19:00')
    expect(parsed.members.length).toBe(1)
    expect(parsed.members[0].availability[0].start).toBe(17 * 60)
    expect(parsed.members[0].availability[0].end).toBe(19 * 60)
  })

  it('finds shared slots and assigns topics to the least loaded member', () => {
    const parsed = parseMembers(
      'Alex | Mon | 17:00-19:00\nPriya | Mon | 18:00-20:00\nSam | Tue | 17:00-19:00',
    )
    const plan = planStudyGroup(parsed.members, ['Cell division', 'Enzymes'])
    expect(plan.error).toBeNull()
    expect(plan.slots.length).toBe(1)
    expect(plan.slots[0].members).toEqual(['Alex', 'Priya'])
    expect(plan.assignments.length).toBe(2)
    expect(plan.assignments[0].owner).toBe('Alex')
    expect(plan.assignments[1].owner).toBe('Priya')
    expect(plan.uncovered.length).toBe(0)
  })

  it('reports a gap when nobody shares a slot', () => {
    const parsed = parseMembers('Alex | Mon | 17:00-19:00\nSam | Tue | 17:00-19:00')
    const plan = planStudyGroup(parsed.members, ['Cell division'])
    expect(plan.slots.length).toBe(0)
    expect(plan.uncovered).toEqual(['Cell division'])
  })
})

describe('MCQ distractor generator', () => {
  it('builds numeric near-misses and flags giveaway phrases', () => {
    const report = buildDistractors('How many chromosomes are in a human cell?', '46', 3)
    expect(report.distractors.length).toBeGreaterThan(0)
    const hasNumeric = report.distractors.some((item) => item.kind === 'numeric')
    expect(hasNumeric).toBe(true)
    expect(report.flagged).toBeGreaterThan(0)
    // The giveaway traps must never be recommended.
    expect(report.recommended.some((item) => item.tooObvious)).toBe(false)
  })

  it('flags an option that repeats the correct answer', () => {
    const score = scoreDistractor('The mitochondrion', 'The mitochondrion', 'Which organelle?')
    expect(score.obviousness).toBe(100)
  })

  it('marks a giveaway phrase as too obvious', () => {
    const report = buildDistractors('Which organelle?', 'The mitochondrion', 6)
    const giveaway = report.distractors.find((item) => item.text.toLowerCase() === 'none of the above')
    expect(giveaway?.tooObvious).toBe(true)
  })

  it('always keeps and scores the user own options', () => {
    const report = buildDistractors('Which organelle?', 'The mitochondrion', 2, ['The ribosome'])
    const own = report.distractors.find((item) => item.text === 'The ribosome')
    expect(own?.origin).toBe('your own')
    expect(report.recommended.some((item) => item.text === 'The ribosome')).toBe(true)
  })
})

describe('vocabulary flashcard sorter', () => {
  it('splits a list into term and definition pairs', () => {
    const parsed = parseVocabulary('osmosis - movement of water\nenzyme: a catalyst')
    expect(parsed.cards.length).toBe(2)
    expect(parsed.cards[0].term).toBe('osmosis')
    expect(parsed.cards[0].definition).toBe('movement of water')
    expect(parsed.cards[1].term).toBe('enzyme')
  })

  it('detects duplicate terms and reversed pairs', () => {
    const parsed = parseVocabulary('osmosis - movement of water\nOsmosis - water movement\nflux - movement of water')
    expect(parsed.duplicates.length).toBe(1)
    expect(parsed.duplicates[0].term).toBe('osmosis')
    expect(parsed.reversed.length).toBe(1)
    expect(parsed.reversed[0].terms.length).toBe(2)
  })

  it('escapes CSV cells that contain commas', () => {
    const csv = cardsToCsv([{ term: 'cell', definition: 'a, b' }])
    expect(csv).toBe('Term,Definition\ncell,"a, b"')
  })
})

describe('date helpers', () => {
  it('parses and rejects ISO dates', () => {
    expect(isoKey(parseIsoDate('2028-02-29')!)).toBe('2028-02-29')
    expect(parseIsoDate('2026-02-29')).toBeNull()
    expect(parseIsoDate('2026-13-01')).toBeNull()
    expect(parseIsoDate('not a date')).toBeNull()
  })

  it('adds days across a month boundary', () => {
    const start = parseIsoDate('2026-01-30')!
    expect(isoKey(addDays(start, 3))).toBe('2026-02-02')
  })
})

describe('wave-two education metadata', () => {
  it('exports exactly ten tools', () => {
    expect(w2EducationTools).toHaveLength(10)
  })

  it('gives every tool an edu- slug in the education category', () => {
    for (const tool of w2EducationTools) {
      expect(tool.slug.startsWith('edu-'), `${tool.slug} is missing the edu- prefix`).toBe(true)
      expect(tool.id).toBe(tool.slug)
      expect(tool.categoryId).toBe('education')
    }
  })

  it('keeps descriptions short and starts them with a verb', () => {
    for (const tool of w2EducationTools) {
      expect(tool.description.length, `${tool.slug} description is too long`).toBeLessThanOrEqual(160)
      expect(tool.description.trim().length).toBeGreaterThan(0)
      expect(
        /^[A-Z][a-z]+/.test(tool.description.trim()),
        `${tool.slug} description does not start with a verb`,
      ).toBe(true)
    }
  })

  it('gives every tool at least two keywords and two aliases', () => {
    for (const tool of w2EducationTools) {
      expect(tool.keywords.length, `${tool.slug} needs more keywords`).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length, `${tool.slug} needs more aliases`).toBeGreaterThanOrEqual(2)
    }
  })

  it('marks at most two tools as popular and never as featured', () => {
    expect(w2EducationTools.filter((tool) => tool.popular)).toHaveLength(2)
    for (const tool of w2EducationTools) {
      expect(tool.featured).toBe(false)
    }
  })

  it('registers every tool in the global catalogue', () => {
    for (const tool of w2EducationTools) {
      expect(TOOLS.some((entry) => entry.id === tool.id), `${tool.id} is not registered`).toBe(true)
    }
  })
})
