/**
 * Pure scheduling maths for the project timeline builder.
 *
 * Tasks have a duration and a list of dependencies; the scheduler works out
 * the earliest and latest dates for every task, the length of the whole
 * project and which tasks sit on the critical path.
 */
import { addDays, differenceInCalendarDays, format, isWeekend, parseISO } from 'date-fns'

/** A task with a duration and dependencies. */
export interface TimelineTask {
  name: string
  /** Length of the task in working days. */
  days: number
  /** Names of the tasks that must finish first. */
  dependsOn: string[]
  /** Optional phase the task belongs to. */
  phase?: string
}

/** A scheduled task with all of its dates. */
export interface ScheduledTask extends TimelineTask {
  /** Earliest start, as a day offset from the project start. */
  earliestStart: number
  /** Earliest finish (inclusive). */
  earliestFinish: number
  /** Latest start that will not delay the project. */
  latestStart: number
  /** Latest finish that will not delay the project. */
  latestFinish: number
  /** How many days this task can slip without delaying the project. */
  slack: number
  /** True when the task is on the critical path. */
  critical: boolean
  /** The task's start date. */
  startDate: Date
  /** The task's end date. */
  endDate: Date
  /** Names of dependencies that could not be found. */
  missingDependencies: string[]
}

/** One phase of the project. */
export interface ProjectPhase {
  name: string
  startDate: Date
  endDate: Date
  days: number
  tasks: string[]
}

/** The whole schedule. */
export interface ProjectSchedule {
  tasks: ScheduledTask[]
  phases: ProjectPhase[]
  /** Total length of the project in working days. */
  duration: number
  /** The project start date. */
  startDate: Date
  /** The project end date. */
  endDate: Date
  /** The tasks on the critical path, in order. */
  criticalPath: string[]
  /** Tasks whose dependencies could not be found. */
  warnings: string[]
  /** True when the dependencies contain a cycle. */
  hasCycle: boolean
}

/** Read tasks as `Task name | 5 | Design | task a, task b`. */
export function parseTimelineTasks(text: string): {
  tasks: TimelineTask[]
  invalid: string[]
} {
  const tasks: TimelineTask[] = []
  const invalid: string[] = []

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const parts = line.split('|').map((part) => part.trim())
    const name = parts[0]
    if (!name) continue

    const days = parts[1] ? Number(parts[1]) : Number.NaN
    if (!Number.isFinite(days) || days <= 0) {
      invalid.push(`"${line}" needs a duration in days — use "Task name | 5".`)
      continue
    }

    const phase = parts[2] && parts[2].length > 0 ? parts[2] : undefined
    const dependsOn =
      parts[3] && parts[3].length > 0
        ? parts[3]
            .split(',')
            .map((dep) => dep.trim())
            .filter((dep) => dep.length > 0)
        : []

    tasks.push({ name, days, dependsOn, phase })
  }

  return { tasks, invalid }
}

/** Add `count` working days to a date, skipping Saturdays and Sundays. */
export function addWorkingDays(date: Date, count: number): Date {
  let result = new Date(date)
  let remaining = Math.max(0, Math.round(count))
  while (remaining > 0) {
    result = addDays(result, 1)
    if (!isWeekend(result)) remaining -= 1
  }
  return result
}

/**
 * Schedule a set of tasks.
 *
 * The forward pass works out the earliest each task can start; the backward
 * pass finds the latest it can start without pushing the project end date.
 * Tasks with zero slack form the critical path.
 */
export function scheduleProject(
  tasks: TimelineTask[],
  startDate: Date,
): ProjectSchedule {
  const warnings: string[] = []
  const byName = new Map<string, TimelineTask>()
  for (const task of tasks) {
    if (!byName.has(task.name)) byName.set(task.name, task)
  }

  // Resolve dependencies to indexes, and record the ones we cannot find.
  const index = new Map<string, number>()
  tasks.forEach((task, i) => index.set(task.name, i))

  const resolved: number[][] = tasks.map((task) => {
    const found: number[] = []
    const missing: string[] = []
    for (const dep of task.dependsOn) {
      const depIndex = index.get(dep)
      if (depIndex === undefined) {
        missing.push(dep)
      } else {
        found.push(depIndex)
      }
    }
    if (missing.length > 0) {
      warnings.push(`"${task.name}" depends on unknown task(s): ${missing.join(', ')}.`)
    }
    return found
  })

  // Topological order (Kahn's algorithm). A leftover set means a cycle.
  const indegree = resolved.map((deps) => deps.length)
  const successors: number[][] = tasks.map(() => [])
  resolved.forEach((deps, from) => {
    for (const dep of deps) successors[dep].push(from)
  })

  const queue: number[] = []
  indegree.forEach((degree, i) => {
    if (degree === 0) queue.push(i)
  })

  const order: number[] = []
  while (queue.length > 0) {
    const current = queue.shift() as number
    order.push(current)
    for (const next of successors[current]) {
      indegree[next] -= 1
      if (indegree[next] === 0) queue.push(next)
    }
  }

  const hasCycle = order.length !== tasks.length
  if (hasCycle) {
    const stuck = tasks
      .map((task, i) => ({ task, i }))
      .filter(({ i }) => !order.includes(i))
      .map(({ task }) => task.name)
    warnings.push(`These tasks depend on each other in a loop: ${stuck.join(', ')}.`)
  }

  // Forward pass.
  const earliestStart = new Array<number>(tasks.length).fill(0)
  const earliestFinish = new Array<number>(tasks.length).fill(0)

  for (const i of order) {
    let start = 0
    for (const dep of resolved[i]) {
      start = Math.max(start, earliestFinish[dep] + 1)
    }
    earliestStart[i] = start
    earliestFinish[i] = start + tasks[i].days - 1
  }

  // Any task caught in a cycle is scheduled as if it had no dependencies.
  for (let i = 0; i < tasks.length; i += 1) {
    if (!order.includes(i)) {
      earliestStart[i] = 0
      earliestFinish[i] = tasks[i].days - 1
    }
  }

  const duration = tasks.length > 0 ? Math.max(...earliestFinish) + 1 : 0

  // Backward pass.
  const latestFinish = new Array<number>(tasks.length).fill(duration - 1)
  const latestStart = new Array<number>(tasks.length).fill(0)

  for (let k = order.length - 1; k >= 0; k -= 1) {
    const i = order[k]
    let finish = duration - 1
    if (successors[i].length > 0) {
      finish = Math.min(...successors[i].map((s) => latestStart[s])) - 1
    }
    latestFinish[i] = finish
    latestStart[i] = finish - tasks[i].days + 1
  }

  for (let i = 0; i < tasks.length; i += 1) {
    if (!order.includes(i)) {
      latestFinish[i] = duration - 1
      latestStart[i] = duration - tasks[i].days
    }
  }

  const scheduled: ScheduledTask[] = tasks.map((task, i) => {
    const slack = Math.max(0, latestStart[i] - earliestStart[i])
    const missingDependencies = task.dependsOn.filter((dep) => !index.has(dep))
    return {
      ...task,
      earliestStart: earliestStart[i],
      earliestFinish: earliestFinish[i],
      latestStart: latestStart[i],
      latestFinish: latestFinish[i],
      slack,
      critical: slack === 0,
      startDate: addWorkingDays(startDate, earliestStart[i]),
      endDate: addWorkingDays(startDate, earliestFinish[i]),
      missingDependencies,
    }
  })

  // Critical path in project order.
  const criticalPath = scheduled
    .filter((task) => task.critical)
    .sort((a, b) => a.earliestStart - b.earliestStart)
    .map((task) => task.name)

  // Phases.
  const phaseMap = new Map<string, ScheduledTask[]>()
  for (const task of scheduled) {
    const key = task.phase && task.phase.length > 0 ? task.phase : 'General'
    const list = phaseMap.get(key) ?? []
    list.push(task)
    phaseMap.set(key, list)
  }

  const phases: ProjectPhase[] = [...phaseMap.entries()]
    .map(([name, list]) => {
      const sorted = [...list].sort((a, b) => a.earliestStart - b.earliestStart)
      const first = sorted[0]
      const last = sorted[sorted.length - 1]
      return {
        name,
        startDate: first.startDate,
        endDate: last.endDate,
        days: last.earliestFinish - first.earliestStart + 1,
        tasks: list.map((task) => task.name),
      }
    })
    .sort((a, b) => differenceInCalendarDays(a.startDate, b.startDate))

  return {
    tasks: scheduled,
    phases,
    duration,
    startDate,
    endDate: addWorkingDays(startDate, Math.max(0, duration - 1)),
    criticalPath,
    warnings,
    hasCycle,
  }
}

/** Format a date as `Mon 8 Dec`. */
export function formatShortDate(date: Date): string {
  return format(date, 'EEE d MMM')
}

/** Parse a `YYYY-MM-DD` string into a local date, or null. */
export function parseStartDate(text: string): Date | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  const parsed = parseISO(trimmed)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}
