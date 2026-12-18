import { describe, expect, it } from 'vitest'
import { computeStreaks, MILESTONES, nextMilestoneFor, parseHabitLog } from './lib-habit'
import {
  optimalSprintPack,
  parsePriorityTasks,
  parseSprintTasks,
  planSprint,
  quadrantFor,
  scorePriorities,
  type PriorityTask,
  type SprintTask,
} from './lib-planning'
import { scheduleProject, type TimelineTask } from './lib-timeline'
import { parseCriteria, parseOptions, scoreMatrix } from './lib-decision'
import { estimateEffort } from './lib-estimate'
import { buildReview, parseLog } from './lib-review'
import { classifyInbox, extractActionItems, parseRules } from './lib-capture'
import { w2ProductivityTools } from './index'

/** A date `offset` days from `base`, at local midnight. */
function dayOffset(base: Date, offset: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset)
}

/** Build habit entries for the given day offsets. */
function habitEntries(base: Date, offsets: number[]): { date: Date }[] {
  return offsets.map((offset) => ({ date: dayOffset(base, offset) }))
}

describe('habit streak maths', () => {
  it('counts a run of consecutive days as the current streak', () => {
    const today = new Date(2026, 0, 15)
    const report = computeStreaks(habitEntries(today, [-9, -8, -7, -6, -5, -4, -3, -2, -1, 0]), today)

    expect(report.currentStreak).toBe(10)
    expect(report.longestStreak).toBe(10)
    expect(report.totalEntries).toBe(10)
    expect(report.spanDays).toBe(10)
    expect(report.completionRate).toBeCloseTo(100)
  })

  it('keeps a streak alive when today has not been logged yet', () => {
    const today = new Date(2026, 0, 15)
    const report = computeStreaks(habitEntries(today, [-3, -2, -1]), today)

    expect(report.currentStreak).toBe(3)
    expect(report.longestStreak).toBe(3)
  })

  it('breaks the current streak on a missed day but keeps the best run', () => {
    const today = new Date(2026, 0, 15)
    const report = computeStreaks(habitEntries(today, [-6, -5, -4, -1, 0]), today)

    expect(report.currentStreak).toBe(2)
    expect(report.longestStreak).toBe(3)
  })

  it('counts a repeated date once and reports it', () => {
    const today = new Date(2026, 0, 15)
    const report = computeStreaks(habitEntries(today, [-1, 0, 0]), today)

    expect(report.totalEntries).toBe(2)
    expect(report.currentStreak).toBe(2)
    expect(report.duplicates).toEqual(['2026-01-15'])
  })

  it('works out the completion rate over the span of the log', () => {
    const today = new Date(2026, 0, 15)
    const report = computeStreaks(habitEntries(today, [-9, -6, -3, 0]), today)

    expect(report.spanDays).toBe(10)
    expect(report.totalEntries).toBe(4)
    expect(report.completionRate).toBeCloseTo(40)
  })

  it('points at the next milestone above the current streak', () => {
    const today = new Date(2026, 0, 15)
    const report = computeStreaks(habitEntries(today, [-5, -4, -3, -2, -1, 0]), today)

    expect(report.currentStreak).toBe(6)
    expect(report.nextMilestone).toBe(7)
    expect(report.daysToMilestone).toBe(1)
    expect(nextMilestoneFor(0)).toBe(7)
    expect(nextMilestoneFor(7)).toBe(14)
    expect(MILESTONES[MILESTONES.length - 1]).toBe(365)
  })

  it('reads a dated log and reports unreadable lines', () => {
    const parsed = parseHabitLog('2026-01-05\n6 Jan 2026\nnot a date')

    expect(parsed.entries).toHaveLength(2)
    expect(parsed.invalid).toHaveLength(1)
    expect(parsed.invalid[0]).toContain('not a date')
  })
})

describe('weighted priority scoring', () => {
  const tasks: PriorityTask[] = [
    { name: 'Fix the outage', urgency: 5, importance: 1 },
    { name: 'Pay the invoice', urgency: 2, importance: 5 },
  ]

  it('weights urgency and importance by the percentages given', () => {
    const scored = scorePriorities(tasks, 60, 40, 5)

    expect(scored[0].name).toBe('Fix the outage')
    expect(scored[0].score).toBeCloseTo(3.4)
    expect(scored[1].name).toBe('Pay the invoice')
    expect(scored[1].score).toBeCloseTo(3.2)
    expect(scored[0].rank).toBe(1)
    expect(scored[1].rank).toBe(2)
  })

  it('changes the ranking when the weights change', () => {
    const scored = scorePriorities(tasks, 0, 100, 5)

    expect(scored[0].name).toBe('Pay the invoice')
    expect(scored[0].score).toBeCloseTo(5)
    expect(scored[1].score).toBeCloseTo(1)
  })

  it('sorts tasks into the four quadrants', () => {
    expect(quadrantFor(5, 5, 5)).toBe('do-first')
    expect(quadrantFor(1, 5, 5)).toBe('schedule')
    expect(quadrantFor(5, 1, 5)).toBe('delegate')
    expect(quadrantFor(1, 1, 5)).toBe('eliminate')
  })

  it('reads tasks and rejects lines that are missing a rating', () => {
    const parsed = parsePriorityTasks('Ship it | 5 | 4\nShip it later')

    expect(parsed.tasks).toHaveLength(1)
    expect(parsed.tasks[0].urgency).toBe(5)
    expect(parsed.invalid).toHaveLength(1)
  })
})

describe('timeline scheduling', () => {
  const tasks: TimelineTask[] = [
    { name: 'Design', days: 2, dependsOn: [], phase: 'Design' },
    { name: 'Build', days: 3, dependsOn: ['Design'], phase: 'Build' },
    { name: 'Polish', days: 1, dependsOn: [], phase: 'Design' },
  ]

  it('starts a task after everything it depends on', () => {
    const schedule = scheduleProject(tasks, new Date(2026, 0, 5))

    const design = schedule.tasks.find((task) => task.name === 'Design')
    const build = schedule.tasks.find((task) => task.name === 'Build')

    expect(design?.earliestStart).toBe(0)
    expect(design?.earliestFinish).toBe(1)
    expect(build?.earliestStart).toBe(2)
    expect(build?.earliestFinish).toBe(4)
    expect(schedule.duration).toBe(5)
  })

  it('marks the tasks with no slack as the critical path', () => {
    const schedule = scheduleProject(tasks, new Date(2026, 0, 5))

    expect(schedule.criticalPath).toEqual(['Design', 'Build'])
    expect(schedule.tasks.find((task) => task.name === 'Polish')?.slack).toBe(4)
    expect(schedule.tasks.find((task) => task.name === 'Polish')?.critical).toBe(false)
  })

  it('skips weekends when turning offsets into dates', () => {
    const schedule = scheduleProject(tasks, new Date(2026, 0, 5))
    const build = schedule.tasks.find((task) => task.name === 'Build')

    expect(build?.startDate.getDate()).toBe(7)
    expect(build?.endDate.getDate()).toBe(9)
    expect(schedule.endDate.getDate()).toBe(9)
  })

  it('reports a loop in the dependencies instead of hanging', () => {
    const schedule = scheduleProject(
      [
        { name: 'A', days: 1, dependsOn: ['B'] },
        { name: 'B', days: 1, dependsOn: ['A'] },
      ],
      new Date(2026, 0, 5),
    )

    expect(schedule.hasCycle).toBe(true)
    expect(schedule.warnings.join(' ')).toContain('loop')
  })

  it('warns about a dependency that does not exist', () => {
    const schedule = scheduleProject(
      [{ name: 'A', days: 1, dependsOn: ['Ghost'] }],
      new Date(2026, 0, 5),
    )

    expect(schedule.warnings.join(' ')).toContain('Ghost')
  })

  it('groups tasks into phases', () => {
    const schedule = scheduleProject(tasks, new Date(2026, 0, 5))

    expect(schedule.phases.map((phase) => phase.name)).toEqual(['Design', 'Build'])
  })
})

describe('sprint fitting', () => {
  const backlog: SprintTask[] = [
    { name: 'a', estimate: 5 },
    { name: 'b', estimate: 8 },
    { name: 'c', estimate: 3 },
    { name: 'd', estimate: 5 },
    { name: 'e', estimate: 3 },
    { name: 'f', estimate: 8 },
  ]

  it('commits tasks in priority order until the capacity runs out', () => {
    const plan = planSprint(backlog, 21)

    expect(plan.committed.map((task) => task.name)).toEqual(['a', 'b', 'c', 'd'])
    expect(plan.committedPoints).toBe(21)
    expect(plan.deferred.map((task) => task.name)).toEqual(['e', 'f'])
    expect(plan.deferredPoints).toBe(11)
    expect(plan.remaining).toBe(0)
    expect(plan.utilisation).toBeCloseTo(100)
  })

  it('defers everything when the capacity is tiny', () => {
    const plan = planSprint(backlog, 2)

    expect(plan.committed).toHaveLength(0)
    expect(plan.deferred).toHaveLength(6)
    expect(plan.remaining).toBe(2)
  })

  it('finds a larger pack than the strict priority order', () => {
    const pack = optimalSprintPack(backlog, 21)

    expect(pack.count).toBe(4)
    expect(pack.points).toBeLessThanOrEqual(21)
    expect(pack.points).toBe(21)
  })

  it('suggests a swap that stays inside the capacity', () => {
    const plan = planSprint(backlog, 21)

    expect(plan.bestSwap).not.toBeNull()
    expect(plan.bestSwap?.add.name).toBe('f')
    expect(plan.bestSwap?.drop.name).toBe('b')
    expect(plan.bestSwap?.newPoints).toBeLessThanOrEqual(21)
  })

  it('reads a backlog and rejects lines without an estimate', () => {
    const parsed = parseSprintTasks('Fix bug | 5\nNo estimate here\n')

    expect(parsed.tasks).toHaveLength(1)
    expect(parsed.tasks[0].estimate).toBe(5)
    expect(parsed.invalid).toHaveLength(1)
  })
})

describe('decision matrix scoring', () => {
  it('multiplies each score by its criterion weight and adds them up', () => {
    const criteria = parseCriteria('Cost | 30\nQuality | 70')
    const options = parseOptions('Vendor A | 2 | 10\nVendor B | 10 | 2', 2)
    const result = scoreMatrix(criteria.criteria, options.options, 10)

    expect(result.winner?.name).toBe('Vendor A')
    expect(result.winner?.total).toBe(760)
    expect(result.runnerUp?.total).toBe(440)
    expect(result.gap).toBe(320)
    expect(result.gapPercent).toBeCloseTo(42.1, 1)
    expect(result.maxPossible).toBe(1000)
  })

  it('flags a narrow win as a close call', () => {
    const criteria = parseCriteria('Cost | 100')
    const options = parseOptions('A | 7.6\nB | 7.4', 1)
    const result = scoreMatrix(criteria.criteria, options.options, 10)

    expect(result.closeCall).toBe(true)
    expect(result.gap).toBeCloseTo(20)
  })

  it('reports an option with the wrong number of scores', () => {
    const options = parseOptions('A | 1 | 2\nB | 3', 2)

    expect(options.options).toHaveLength(1)
    expect(options.invalid).toHaveLength(1)
    expect(options.invalid[0]).toContain('criteria')
  })
})

describe('effort estimates', () => {
  it('applies the complexity, overhead and contingency multipliers in order', () => {
    const estimate = estimateEffort([{ name: 'Task', baseHours: 10, complexity: 1 }], 8, 1.15, 1.2)

    expect(estimate.baseHours).toBe(10)
    expect(estimate.adjustedHours).toBe(10)
    expect(estimate.likelyHours).toBeCloseTo(13.8)
    expect(estimate.lowHours).toBeCloseTo(9.2)
    expect(estimate.highHours).toBeCloseTo(19.32)
    expect(estimate.likelyDays).toBeCloseTo(1.725)
  })

  it('widens the range for an unknown task', () => {
    const estimate = estimateEffort([{ name: 'Task', baseHours: 10, complexity: 5 }], 8, 1.15, 1.2)

    expect(estimate.highHours).toBeGreaterThan(estimate.likelyHours * 1.5)
    expect(estimate.wideRange).toBe(true)
  })
})

describe('review, inbox and action helpers', () => {
  it('marks blocked and open-question lines in the log', () => {
    const items = parseLog('Shipped the release\n! Waiting on legal\n? Should we launch')

    expect(items).toHaveLength(3)
    expect(items[0].blocked).toBe(false)
    expect(items[1].blocked).toBe(true)
    expect(items[2].question).toBe(true)
  })

  it('fills four prompts from the log and leaves two blank', () => {
    const review = buildReview(parseLog('Shipped the release\n! Waiting on legal'))

    expect(review.done).toHaveLength(1)
    expect(review.blocked).toHaveLength(1)
    expect(review.prompts.filter((prompt) => prompt.filled)).toHaveLength(4)
    expect(review.prompts.filter((prompt) => !prompt.filled)).toHaveLength(2)
    expect(review.summary).toContain('no AI wrote it')
  })

  it('files captured lines into the bucket their rule names', () => {
    const rules = parseRules('call = action\nread = reference').rules
    const result = classifyInbox('Call the landlord\nRead the lease\nhttps://example.com', rules, new Date())

    expect(result.items.map((item) => item.bucket)).toEqual(['action', 'reference', 'reference'])
    expect(result.items[0].rule).toBe('rule: call')
  })

  it('pulls owners and due dates out of meeting notes', () => {
    const items = extractActionItems('Sarah will send the numbers by Friday.\n[ ] Marcus to book the venue', new Date())

    expect(items).toHaveLength(2)
    expect(items[0].owner).toBe('Sarah')
    expect(items[0].due?.label).toBe('friday')
    expect(items[1].kind).toBe('checklist')
    expect(items[1].owner).toBe('Marcus')
  })
})

describe('catalogue', () => {
  it('registers ten tools with unique prod- slugs', () => {
    expect(w2ProductivityTools).toHaveLength(10)
    const slugs = w2ProductivityTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(10)
    expect(slugs.every((slug) => slug.startsWith('prod-'))).toBe(true)
  })

  it('gives every tool a description, keywords and aliases', () => {
    for (const tool of w2ProductivityTools) {
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.description.length).toBeGreaterThan(0)
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.categoryId).toBe('productivity')
      expect(tool.featured).toBe(false)
    }
  })

  it('marks at most two tools as popular', () => {
    const popular = w2ProductivityTools.filter((tool) => tool.popular)
    expect(popular.length).toBeLessThanOrEqual(2)
  })
})
