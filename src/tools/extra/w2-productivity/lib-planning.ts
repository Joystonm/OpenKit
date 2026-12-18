/**
 * Pure planning maths for the wave-two productivity tools.
 *
 * Sprint fitting, priority scoring and time blocking all live here so the
 * behaviour can be unit-tested without React. Nothing in this file touches
 * the network or the DOM.
 */

/* ------------------------------------------------------------------ */
/* Shared parsing                                                      */
/* ------------------------------------------------------------------ */

/** Split a line on `|` and drop empty parts. */
export function splitFields(line: string): string[] {
  return line
    .split('|')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
}

/** Parse a number, returning null when the text is not a number. */
export function toNumber(text: string): number | null {
  const cleaned = text.replace(/,/g, '').trim()
  if (!cleaned) return null
  const value = Number(cleaned)
  return Number.isFinite(value) ? value : null
}

/**
 * Read a duration written as minutes (`90m`), hours (`1.5h`) or bare minutes
 * (`90`). Returns null when the text cannot be read.
 */
export function toMinutes(text: string): number | null {
  const cleaned = text.trim().toLowerCase()
  if (!cleaned) return null

  const hours = cleaned.match(/^([\d.]+)\s*h(?:ours?|rs?)?$/)
  if (hours) {
    const value = Number(hours[1])
    return Number.isFinite(value) ? Math.round(value * 60) : null
  }

  const minutes = cleaned.match(/^([\d.]+)\s*m(?:in(?:utes?)?)?$/)
  if (minutes) {
    const value = Number(minutes[1])
    return Number.isFinite(value) ? Math.round(value) : null
  }

  const bare = toNumber(cleaned)
  return bare === null ? null : Math.round(bare)
}

/** Format minutes past midnight as `HH:MM`. */
export function formatClock(minutes: number): string {
  const total = Math.max(0, Math.round(minutes))
  const hours = Math.floor(total / 60) % 24
  const mins = total % 60
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`
}

/** Read `HH:MM` into minutes past midnight. */
export function parseClock(text: string): number | null {
  const match = text.trim().match(/^(\d{1,2})[:.h](\d{2})$/)
  if (!match) return null
  const hours = Number(match[1])
  const mins = Number(match[2])
  if (!Number.isFinite(hours) || !Number.isFinite(mins) || mins > 59) return null
  return hours * 60 + mins
}

/* ------------------------------------------------------------------ */
/* Sprint planning                                                     */
/* ------------------------------------------------------------------ */

/** One task on the sprint backlog. */
export interface SprintTask {
  name: string
  /** Estimated effort in story points (or hours — whatever the team uses). */
  estimate: number
}

/** The result of fitting a backlog into a sprint. */
export interface SprintPlan {
  /** Tasks that fit, in priority order. */
  committed: SprintTask[]
  /** Tasks that did not fit. */
  deferred: SprintTask[]
  /** Total estimate of the committed tasks. */
  committedPoints: number
  /** Total estimate of the deferred tasks. */
  deferredPoints: number
  /** The sprint capacity. */
  capacity: number
  /** Capacity used as a percentage. */
  utilisation: number
  /** Capacity left over. */
  remaining: number
  /** The largest pack of tasks that fits — often bigger than the greedy one. */
  optimal: { tasks: SprintTask[]; points: number; count: number } | null
  /** True when the optimal pack differs from the priority-order pack. */
  optimalDiffers: boolean
  /** The single swap that would pull in the most deferred work. */
  bestSwap: {
    drop: SprintTask
    add: SprintTask
    freed: number
    newPoints: number
  } | null
}

/** Read a backlog: one task per line as `Task name | estimate`. */
export function parseSprintTasks(text: string): { tasks: SprintTask[]; invalid: string[] } {
  const tasks: SprintTask[] = []
  const invalid: string[] = []

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const fields = splitFields(line)
    const name = fields[0]
    if (!name) continue

    if (fields.length < 2) {
      invalid.push(`"${line}" has no estimate — use "Task name | 5".`)
      continue
    }

    const estimate = toNumber(fields[1])
    if (estimate === null || estimate <= 0) {
      invalid.push(`"${line}" has an estimate that is not a positive number.`)
      continue
    }

    tasks.push({ name, estimate })
  }

  return { tasks, invalid }
}

/**
 * The largest set of tasks that fits the capacity, maximising the number of
 * tasks and then how full the sprint is.
 *
 * A 0/1 knapsack over half-point units, so estimates such as 2.5 still work.
 */
export function optimalSprintPack(tasks: SprintTask[], capacity: number): {
  tasks: SprintTask[]
  points: number
  count: number
} {
  const cap = Math.floor(Math.max(0, capacity) * 2)
  if (cap <= 0 || tasks.length === 0) return { tasks: [], points: 0, count: 0 }

  const weights = tasks.map((task) => Math.max(1, Math.round(task.estimate * 2)))
  const itemCount = tasks.length

  // dp[w] = best { count, points } using at most w half-points.
  const counts = new Int32Array(cap + 1)
  const points = new Int32Array(cap + 1)
  // take[i][w] records whether item i was taken to reach dp[w].
  const take: Uint8Array[] = []

  for (let i = 0; i < itemCount; i += 1) {
    const row = new Uint8Array(cap + 1)
    for (let w = cap; w >= weights[i]; w -= 1) {
      const prev = w - weights[i]
      const count = counts[prev] + 1
      const used = points[prev] + weights[i]
      if (count > counts[w] || (count === counts[w] && used > points[w])) {
        counts[w] = count
        points[w] = used
        row[w] = 1
      }
    }
    take.push(row)
  }

  // Rebuild the chosen set.
  const chosen: SprintTask[] = []
  let w = cap
  for (let i = itemCount - 1; i >= 0; i -= 1) {
    if (take[i][w] === 1 && weights[i] <= w) {
      chosen.push(tasks[i])
      w -= weights[i]
    }
  }

  const selected = chosen.reverse()
  return {
    tasks: selected,
    points: selected.reduce((total, task) => total + task.estimate, 0),
    count: selected.length,
  }
}

/**
 * Fit a backlog into a sprint.
 *
 * The committed list follows the order you typed — that order is the
 * priority order — and the tool also reports the biggest pack that would
 * fit, which sometimes squeezes in more work than strict priority does.
 */
export function planSprint(tasks: SprintTask[], capacity: number): SprintPlan {
  const safeCapacity = Math.max(0, capacity)

  const committed: SprintTask[] = []
  const deferred: SprintTask[] = []
  let committedPoints = 0

  for (const task of tasks) {
    if (committedPoints + task.estimate <= safeCapacity) {
      committed.push(task)
      committedPoints += task.estimate
    } else {
      deferred.push(task)
    }
  }

  const deferredPoints = deferred.reduce((total, task) => total + task.estimate, 0)
  const optimal = optimalSprintPack(tasks, safeCapacity)
  const optimalDiffers =
    optimal.count !== committed.length ||
    optimal.tasks.some((task) => !committed.includes(task))

  // Best single swap: drop one committed task and take on one deferred task.
  // The swap has to keep the sprint inside its capacity, so the largest
  // deferred task that can be bought in wins, using the cheapest drop.
  let bestSwap: SprintPlan['bestSwap'] = null
  for (const add of deferred) {
    for (const drop of committed) {
      const newPoints = committedPoints - drop.estimate + add.estimate
      if (newPoints > safeCapacity) continue
      const better =
        !bestSwap ||
        add.estimate > bestSwap.add.estimate ||
        (add.estimate === bestSwap.add.estimate && drop.estimate < bestSwap.drop.estimate)
      if (better) {
        bestSwap = {
          drop,
          add,
          freed: committedPoints - drop.estimate,
          newPoints,
        }
      }
    }
  }

  return {
    committed,
    deferred,
    committedPoints,
    deferredPoints,
    capacity: safeCapacity,
    utilisation: safeCapacity > 0 ? (committedPoints / safeCapacity) * 100 : 0,
    remaining: safeCapacity - committedPoints,
    optimal: optimal.tasks.length > 0 ? optimal : null,
    optimalDiffers,
    bestSwap,
  }
}

/* ------------------------------------------------------------------ */
/* Priority scoring                                                    */
/* ------------------------------------------------------------------ */

/** Where a task sits on the urgent/important grid. */
export type Quadrant = 'do-first' | 'schedule' | 'delegate' | 'eliminate'

/** A task with its urgency and importance ratings. */
export interface PriorityTask {
  name: string
  /** 1 = not urgent, scale = very urgent. */
  urgency: number
  /** 1 = not important, scale = very important. */
  importance: number
}

/** A scored task. */
export interface ScoredTask extends PriorityTask {
  /** Weighted score, higher is more urgent and important. */
  score: number
  /** The quadrant the task falls in. */
  quadrant: Quadrant
  /** 1-based rank in the ordered list. */
  rank: number
  /** A short explanation of where the score comes from. */
  reason: string
}

/** Read tasks as `Task name | urgency | importance`. */
export function parsePriorityTasks(text: string): {
  tasks: PriorityTask[]
  invalid: string[]
} {
  const tasks: PriorityTask[] = []
  const invalid: string[] = []

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const fields = splitFields(line)
    const name = fields[0]
    if (!name) continue

    const urgency = fields.length > 1 ? toNumber(fields[1]) : null
    const importance = fields.length > 2 ? toNumber(fields[2]) : null

    if (urgency === null || importance === null) {
      invalid.push(`"${line}" needs both an urgency and an importance rating.`)
      continue
    }

    tasks.push({ name, urgency, importance })
  }

  return { tasks, invalid }
}

/** The quadrant a task belongs to for a given scale. */
export function quadrantFor(urgency: number, importance: number, scale: number): Quadrant {
  const threshold = Math.ceil(scale / 2)
  const urgent = urgency >= threshold
  const important = importance >= threshold

  if (urgent && important) return 'do-first'
  if (!urgent && important) return 'schedule'
  if (urgent && !important) return 'delegate'
  return 'eliminate'
}

/**
 * Score and rank tasks on urgency and importance.
 *
 * The weights are percentages of the total, so `60/40` means urgency counts
 * 1.5 times as much as importance.
 */
export function scorePriorities(
  tasks: PriorityTask[],
  urgencyWeight: number,
  importanceWeight: number,
  scale: number,
): ScoredTask[] {
  const totalWeight = Math.max(1, urgencyWeight + importanceWeight)
  const safeScale = Math.max(1, scale)

  const scored = tasks.map((task) => {
    const score =
      (task.urgency * urgencyWeight + task.importance * importanceWeight) / totalWeight
    const quadrant = quadrantFor(task.urgency, task.importance, safeScale)
    const reason =
      task.urgency * urgencyWeight + task.importance * importanceWeight === 0
        ? 'no ratings yet'
        : `${task.urgency} × ${urgencyWeight}% + ${task.importance} × ${importanceWeight}%`
    return { ...task, score, quadrant, rank: 0, reason }
  })

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.urgency - a.urgency ||
      b.importance - a.importance ||
      a.name.localeCompare(b.name),
  )

  return scored.map((task, index) => ({ ...task, rank: index + 1 }))
}

/* ------------------------------------------------------------------ */
/* Time blocking                                                       */
/* ------------------------------------------------------------------ */

/** A task that needs a slot in the day. */
export interface BlockTask {
  name: string
  minutes: number
}

/** A break inside the working day. */
export interface DayBreak {
  label: string
  /** Minutes past midnight when the break starts. */
  start: number
  /** How long the break lasts. */
  minutes: number
}

/** One block on the timeline. */
export interface ScheduleBlock {
  name: string
  start: number
  end: number
  minutes: number
  /** 1-based index of the task this block belongs to. */
  taskIndex: number
  /** 1-based part number when a task was split by a break. */
  part: number
  /** How many parts the task was split into. */
  parts: number
}

/** The whole day, laid out. */
export interface DaySchedule {
  blocks: ScheduleBlock[]
  /** Tasks that could not be placed before the day ended. */
  unplaced: BlockTask[]
  /** Minutes actually given to work. */
  scheduledMinutes: number
  /** Minutes left free in the working day. */
  freeMinutes: number
  /** Total minutes in the working day, breaks included. */
  totalMinutes: number
  /** Minutes taken by breaks. */
  breakMinutes: number
}

/** Read tasks as `Task name | 90m`. */
export function parseBlockTasks(text: string): { tasks: BlockTask[]; invalid: string[] } {
  const tasks: BlockTask[] = []
  const invalid: string[] = []

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const fields = splitFields(line)
    const name = fields[0]
    if (!name) continue

    if (fields.length < 2) {
      invalid.push(`"${line}" has no duration — use "Deep work | 90m".`)
      continue
    }

    const minutes = toMinutes(fields[1])
    if (minutes === null || minutes <= 0) {
      invalid.push(`"${line}" needs a duration such as 90m or 1.5h.`)
      continue
    }

    tasks.push({ name, minutes })
  }

  return { tasks, invalid }
}

/**
 * Lay tasks out across a working day.
 *
 * A task never runs through a break: if one would, it is split in two and
 * the second part starts when the break ends. Tasks that will not fit before
 * the day ends are reported separately instead of being silently dropped.
 */
export function buildDaySchedule(options: {
  tasks: BlockTask[]
  dayStart: number
  dayEnd: number
  breaks: DayBreak[]
}): DaySchedule {
  const { tasks, breaks, dayStart, dayEnd } = options
  const blocks: ScheduleBlock[] = []
  const unplaced: BlockTask[] = []

  const usableBreaks = breaks
    .filter((dayBreak) => dayBreak.minutes > 0)
    .map((dayBreak) => ({
      ...dayBreak,
      start: Math.max(dayStart, Math.min(dayEnd, dayBreak.start)),
      end: Math.max(dayStart, Math.min(dayEnd, dayBreak.start + dayBreak.minutes)),
    }))
    .sort((a, b) => a.start - b.start)

  const breakMinutes = usableBreaks.reduce((total, dayBreak) => total + (dayBreak.end - dayBreak.start), 0)
  const totalMinutes = Math.max(0, dayEnd - dayStart)

  let cursor = dayStart
  let scheduledMinutes = 0

  tasks.forEach((task, taskIndex) => {
    let remaining = task.minutes
    const parts: ScheduleBlock[] = []

    while (remaining > 0) {
      // Jump over a break we are sitting inside.
      const inside = usableBreaks.find(
        (dayBreak) => cursor >= dayBreak.start && cursor < dayBreak.end,
      )
      if (inside) {
        cursor = inside.end
        continue
      }

      const next = usableBreaks.find((dayBreak) => dayBreak.start >= cursor)
      const limit = Math.min(next ? next.start : dayEnd, dayEnd)
      const available = limit - cursor

      if (available <= 0) {
        if (next && next.start <= dayEnd && next.end < dayEnd) {
          cursor = next.end
          continue
        }
        break
      }

      const take = Math.min(remaining, available)
      parts.push({
        name: task.name,
        start: cursor,
        end: cursor + take,
        minutes: take,
        taskIndex,
        part: 0,
        parts: 0,
      })
      remaining -= take
      cursor += take
      scheduledMinutes += take

      if (remaining > 0 && next && next.end < dayEnd) {
        cursor = next.end
      }
    }

    if (parts.length === 0) {
      unplaced.push(task)
      return
    }

    parts.forEach((part, index) => {
      blocks.push({ ...part, part: index + 1, parts: parts.length })
    })
  })

  return {
    blocks,
    unplaced,
    scheduledMinutes,
    freeMinutes: Math.max(0, totalMinutes - breakMinutes - scheduledMinutes),
    totalMinutes,
    breakMinutes,
  }
}
