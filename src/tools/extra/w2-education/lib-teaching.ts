/**
 * Pure text-parsing helpers for the wave-two education tools.
 *
 * These take the plain text a teacher or student types and turn it into
 * structured data. Everything is deterministic and local — the output is
 * built by rules, not by a model, and the UI says so where that matters.
 */

/* --------------------------------------------------------------- general */

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'but', 'by', 'can', 'do', 'does', 'for',
  'from', 'had', 'has', 'have', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'may', 'more',
  'most', 'not', 'of', 'on', 'or', 'our', 'so', 'that', 'the', 'their', 'them', 'then', 'there',
  'these', 'they', 'this', 'to', 'was', 'we', 'were', 'what', 'when', 'which', 'who', 'will',
  'with', 'would', 'you', 'your', 'about', 'also', 'because', 'been', 'can', 'each', 'from',
  'get', 'give', 'just', 'like', 'make', 'many', 'much', 'need', 'only', 'other', 'over', 'same',
  'some', 'such', 'take', 'than', 'them', 'then', 'they', 'this', 'through', 'too', 'under',
  'up', 'use', 'very', 'well', 'were', 'while', 'will', 'with', 'your',
])

/** Split text into trimmed, non-empty lines. */
export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

/** Lower-cased word tokens. */
export function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9'-]+/)
    .map((word) => word.replace(/^[-']+|[-']+$/g, ''))
    .filter((word) => word.length > 0)
}

/** The most frequent meaningful words, most common first. */
export function keyTerms(text: string, limit = 6): string[] {
  const counts = new Map<string, number>()
  for (const word of toWords(text)) {
    if (word.length < 3) continue
    if (STOP_WORDS.has(word)) continue
    counts.set(word, (counts.get(word) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word)
}

/** How many tokens the two texts share, as a 0–1 Jaccard score. */
export function overlapScore(a: string, b: string): number {
  const left = new Set(toWords(a))
  const right = new Set(toWords(b))
  if (left.size === 0 || right.size === 0) return 0
  let shared = 0
  for (const word of left) if (right.has(word)) shared += 1
  return shared / (left.size + right.size - shared)
}

/** Shorten a line to `maxChars`, breaking on a word boundary. */
export function condense(text: string, maxChars = 120): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= maxChars) return clean
  const slice = clean.slice(0, maxChars)
  const lastSpace = slice.lastIndexOf(' ')
  return `${(lastSpace > maxChars * 0.6 ? slice.slice(0, lastSpace) : slice).trimEnd()}…`
}

/** The leading clause of a sentence, for building summaries. */
export function firstClause(text: string, maxChars = 110): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  const stop = clean.search(/[;:]|\b(?:because|which|that|although|whereas)\b/i)
  const cut = stop > 20 ? clean.slice(0, stop) : clean
  return condense(cut, maxChars)
}

/** A CSV cell, quoted when needed. */
export function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Build a CSV document from a header row and body rows. */
export function toCsv(head: string[], rows: string[][]): string {
  return [head.map(csvCell).join(','), ...rows.map((row) => row.map(csvCell).join(','))].join('\n')
}

/* -------------------------------------------------------------- syllabus */

export interface SyllabusTopic {
  name: string
  /** Contact hours budgeted for this topic. */
  hours: number
}

export interface SyllabusModule {
  title: string
  /** Contact hours for the whole module. */
  hours: number
  topics: SyllabusTopic[]
}

export interface SyllabusParse {
  modules: SyllabusModule[]
  errors: string[]
}

const MODULE_PATTERN = /^module\s*(\d+)?\s*[:.\-–—]?\s*(.*)$/i
const HOURS_PATTERN = /\(?\s*(\d+(?:\.\d+)?)\s*h(?:rs?|ours?)?\)?\s*$/i

/** Pull a trailing `(2h)` style budget off a line. */
function splitHours(line: string): { text: string; hours: number | null } {
  const match = HOURS_PATTERN.exec(line.trim())
  if (!match) return { text: line.trim(), hours: null }
  const text = line.trim().slice(0, match.index).replace(/[\s(]*$/, '')
  return { text, hours: Number(match[1]) }
}

/**
 * Parse a syllabus written as plain text.
 *
 * ```
 * Module 1: Foundations (6h)
 *   - Course overview (1h)
 *   - Key terminology (2h)
 * ```
 *
 * A module may declare its own budget, its topics may declare theirs, or
 * both. When only the module declares hours, the topics share them evenly.
 */
export function parseSyllabus(text: string): SyllabusParse {
  const modules: SyllabusModule[] = []
  const errors: string[] = []
  let current: SyllabusModule | null = null

  const closeModule = () => {
    if (!current) return
    const declared = current.topics.filter((topic) => topic.hours > 0)
    if (current.hours <= 0 && declared.length > 0) {
      current.hours = declared.reduce((sum, topic) => sum + topic.hours, 0)
    }
    if (current.hours <= 0) {
      const missing = current.topics.filter((topic) => topic.hours <= 0).length
      if (missing > 0) {
        errors.push(`"${current.title}" has topics with no time budget.`)
      }
    }
    modules.push(current)
    current = null
  }

  for (const raw of splitLines(text)) {
    const moduleMatch = MODULE_PATTERN.exec(raw)
    if (moduleMatch) {
      closeModule()
      const { text: title, hours } = splitHours(moduleMatch[2])
      current = {
        title: title.trim() || `Module ${modules.length + 1}`,
        hours: hours ?? 0,
        topics: [],
      }
      continue
    }

    if (!current) {
      // Content before the first module heading — treat it as a preamble module.
      const { text: title, hours } = splitHours(raw.replace(/^[-*•]\s*/, ''))
      current = { title: title.trim() || 'Introduction', hours: hours ?? 0, topics: [] }
      continue
    }

    const cleaned = raw.replace(/^[-*•]\s*/, '')
    const { text: name, hours } = splitHours(cleaned)
    if (name.trim().length === 0) continue
    current.topics.push({ name: name.trim(), hours: hours ?? 0 })
  }

  closeModule()

  // Distribute a module budget across its topics when they have none.
  for (const module of modules) {
    if (module.hours <= 0) continue
    const without = module.topics.filter((topic) => topic.hours <= 0)
    if (without.length === 0) continue
    const used = module.topics.reduce((sum, topic) => sum + topic.hours, 0)
    const remaining = Math.max(0, module.hours - used)
    const share = remaining / without.length
    for (const topic of without) topic.hours = Math.round(share * 100) / 100
  }

  return { modules, errors }
}

export interface WeekPlanEntry {
  module: SyllabusModule
  hours: number
}

export interface WeekPlan {
  week: number
  entries: WeekPlanEntry[]
  hours: number
  topics: string[]
}

export interface SyllabusPlan {
  weeks: WeekPlan[]
  totalHours: number
  error: string | null
}

/**
 * Spread modules across a fixed number of weeks, keeping each module whole
 * and giving each week roughly the same number of contact hours.
 */
export function buildSyllabusPlan(modules: SyllabusModule[], weekCount: number): SyllabusPlan {
  if (modules.length === 0) {
    return { weeks: [], totalHours: 0, error: 'Add at least one module to build a plan.' }
  }
  const weeks = Math.max(1, Math.floor(weekCount))
  const totalHours = modules.reduce((sum, module) => sum + module.hours, 0)
  if (totalHours <= 0) {
    return { weeks: [], totalHours: 0, error: 'Give at least one module a time budget.' }
  }

  const target = totalHours / weeks
  const plan: WeekPlan[] = []
  let current: WeekPlan = { week: 1, entries: [], hours: 0, topics: [] }

  for (const module of modules) {
    const wouldOverflow = current.entries.length > 0 && current.hours + module.hours > target + 0.0001
    if (wouldOverflow) {
      plan.push(current)
      current = { week: plan.length + 1, entries: [], hours: 0, topics: [] }
    }
    current.entries.push({ module, hours: module.hours })
    current.hours = Math.round((current.hours + module.hours) * 100) / 100
    current.topics.push(...module.topics.map((topic) => topic.name))
  }
  plan.push(current)

  return { weeks: plan, totalHours, error: null }
}

/* ----------------------------------------------------------- concept map */

export interface ConceptNode {
  id: string
  name: string
  depth: number
  children: ConceptNode[]
}

export interface ConceptMap {
  roots: ConceptNode[]
  all: ConceptNode[]
  errors: string[]
}

function indentWidth(line: string): number {
  const leading = /^[\s]*/.exec(line)?.[0] ?? ''
  const tabs = (leading.match(/\t/g) ?? []).length
  const spaces = leading.replace(/\t/g, '').length
  return tabs * 2 + Math.floor(spaces / 2)
}

/**
 * Parse a concept map from an indented list.
 *
 * ```
 * Photosynthesis
 *   Light reactions
 *     Chlorophyll
 *   Calvin cycle
 * ```
 *
 * A line may also be written as a path — `Light reactions > Chlorophyll` —
 * which is added under the named parent wherever it appears.
 */
export function parseConceptMap(text: string): ConceptMap {
  const roots: ConceptNode[] = []
  const all: ConceptNode[] = []
  const errors: string[] = []
  const stack: ConceptNode[] = []
  const byPath = new Map<string, ConceptNode>()
  let counter = 0

  const nextId = () => {
    counter += 1
    return `concept-${counter}`
  }

  const attach = (node: ConceptNode) => {
    const parent = stack[stack.length - 1]
    if (parent) {
      node.depth = parent.depth + 1
      parent.children.push(node)
    } else {
      node.depth = 0
      roots.push(node)
    }
    all.push(node)
  }

  for (const raw of text.split(/\r?\n/)) {
    if (raw.trim().length === 0) continue
    const path = raw
      .split('>')
      .map((part) => part.trim())
      .filter((part) => part.length > 0)

    if (path.length > 1) {
      // Explicit path — walk or create each level.
      let parent: ConceptNode | undefined
      const trail: string[] = []
      for (const part of path) {
        trail.push(part.toLowerCase())
        const key = trail.join(' > ')
        let node = byPath.get(key)
        if (!node) {
          node = { id: nextId(), name: part, depth: 0, children: [] }
          byPath.set(key, node)
          if (parent) {
            node.depth = parent.depth + 1
            parent.children.push(node)
          } else {
            node.depth = 0
            roots.push(node)
          }
          all.push(node)
        }
        parent = node
      }
      continue
    }

    const depth = indentWidth(raw)
    const name = raw.trim()
    const node: ConceptNode = { id: nextId(), name, depth, children: [] }

    while (stack.length > depth) stack.pop()
    attach(node)
    stack.push(node)
  }

  // A concept repeated at the same path is worth flagging.
  const seen = new Map<string, number>()
  for (const node of all) {
    const key = node.name.toLowerCase()
    seen.set(key, (seen.get(key) ?? 0) + 1)
  }
  for (const [name, count] of seen) {
    if (count > 1) errors.push(`"${name}" appears ${count} times.`)
  }

  return { roots, all, errors }
}

/** The concept map as an indented outline. */
export function renderConceptOutline(map: ConceptMap): string[] {
  const lines: string[] = []
  const walk = (node: ConceptNode, depth: number) => {
    lines.push(`${'  '.repeat(depth)}${depth === 0 ? '●' : '•'} ${node.name}`)
    for (const child of node.children) walk(child, depth + 1)
  }
  for (const root of map.roots) walk(root, 0)
  return lines
}

export interface ConceptMapStats {
  concepts: number
  roots: number
  leaves: number
  maxDepth: number
  byDepth: { depth: number; count: number }[]
}

/** Headline numbers about a parsed concept map. */
export function conceptMapStats(map: ConceptMap): ConceptMapStats {
  const depths = new Map<number, number>()
  let leaves = 0
  let maxDepth = 0
  for (const node of map.all) {
    depths.set(node.depth, (depths.get(node.depth) ?? 0) + 1)
    if (node.children.length === 0) leaves += 1
    if (node.depth > maxDepth) maxDepth = node.depth
  }
  return {
    concepts: map.all.length,
    roots: map.roots.length,
    leaves,
    maxDepth,
    byDepth: [...depths.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([depth, count]) => ({ depth, count })),
  }
}

/* -------------------------------------------------------- study group */

export interface Availability {
  /** Day numbers, `0` = Sunday. */
  days: number[]
  /** Minutes past midnight. */
  start: number
  end: number
}

export interface GroupMember {
  name: string
  availability: Availability[]
}

export interface GroupSlot {
  day: number
  start: number
  end: number
  members: string[]
}

export interface TopicAssignment {
  topic: string
  day: number
  start: number
  end: number
  owner: string
  others: string[]
  /** True when nobody else is free at that time. */
  alone: boolean
}

export interface StudyGroupPlan {
  slots: GroupSlot[]
  assignments: TopicAssignment[]
  /** Topics nobody could take. */
  uncovered: string[]
  /** Notes about thin coverage. */
  gaps: string[]
  /** How many topics each member leads. */
  workload: { name: string; topics: number }[]
  error: string | null
}

const DAY_LOOKUP: Record<string, number> = {
  su: 0, sun: 0, sunday: 0,
  mo: 1, mon: 1, monday: 1,
  tu: 2, tue: 2, tues: 2, tuesday: 2,
  we: 3, wed: 3, weds: 3, wednesday: 3,
  th: 4, thu: 4, thur: 4, thurs: 4, thursday: 4,
  fr: 5, fri: 5, friday: 5,
  sa: 6, sat: 6, saturday: 6,
}

/** Parse day names such as `Mon Wed` or `Monday, Wednesday`. */
export function parseDays(text: string): number[] {
  const days: number[] = []
  for (const token of text.toLowerCase().split(/[^a-z]+/).filter(Boolean)) {
    const day = DAY_LOOKUP[token]
    if (day !== undefined && !days.includes(day)) days.push(day)
  }
  return days.sort((a, b) => a - b)
}

/**
 * Parse the study-group roster.
 *
 * `Alex | Mon Wed | 17:00-19:00` — one member per line, extra rows for the
 * same name add more availability.
 */
export function parseMembers(text: string): { members: GroupMember[]; errors: string[] } {
  const members = new Map<string, GroupMember>()
  const errors: string[] = []

  for (const line of splitLines(text)) {
    const parts = line.split('|').map((part) => part.trim())
    if (parts.length < 2) {
      errors.push(`"${line}" needs a name and availability, separated by "|".`)
      continue
    }
    const name = parts[0]
    if (name.length === 0) {
      errors.push(`"${line}" has no member name.`)
      continue
    }
    const days = parseDays(parts[1])
    if (days.length === 0) {
      errors.push(`"${name}" has no readable day names.`)
      continue
    }
    const timeMatch = /(\d{1,2})[:.](\d{2})\s*(?:-|–|to|until)\s*(\d{1,2})[:.](\d{2})/.exec(parts[2] ?? '')
    if (!timeMatch) {
      errors.push(`"${name}" needs a time window such as 17:00-19:00.`)
      continue
    }
    const start = Number(timeMatch[1]) * 60 + Number(timeMatch[2])
    const end = Number(timeMatch[3]) * 60 + Number(timeMatch[4])
    if (end <= start) {
      errors.push(`"${name}" has an end time before the start time.`)
      continue
    }

    const existing = members.get(name)
    const availability: Availability = { days, start, end }
    if (existing) existing.availability.push(availability)
    else members.set(name, { name, availability: [availability] })
  }

  return { members: [...members.values()], errors }
}

/**
 * Build the shared time slots: every pair of members who are free at the
 * same time on the same day.
 */
export function buildSlots(members: GroupMember[]): GroupSlot[] {
  const map = new Map<string, GroupSlot>()
  for (let a = 0; a < members.length; a += 1) {
    for (let b = a + 1; b < members.length; b += 1) {
      const left = members[a]
      const right = members[b]
      for (const one of left.availability) {
        for (const two of right.availability) {
          for (const day of one.days) {
            if (!two.days.includes(day)) continue
            const start = Math.max(one.start, two.start)
            const end = Math.min(one.end, two.end)
            if (end - start < 30) continue
            const key = `${day}-${start}-${end}`
            const slot = map.get(key)
            if (slot) {
              if (!slot.members.includes(left.name)) slot.members.push(left.name)
              if (!slot.members.includes(right.name)) slot.members.push(right.name)
            } else {
              map.set(key, { day, start, end, members: [left.name, right.name] })
            }
          }
        }
      }
    }
  }
  return [...map.values()].sort((a, b) => a.day - b.day || a.start - b.start)
}

/**
 * Assign topics to the shared slots, keeping the workload even and
 * reporting the gaps.
 */
export function planStudyGroup(
  members: GroupMember[],
  topics: string[],
): StudyGroupPlan {
  if (members.length < 2) {
    return { slots: [], assignments: [], uncovered: [], gaps: [], workload: [], error: 'Add at least two members.' }
  }
  if (topics.length === 0) {
    return { slots: [], assignments: [], uncovered: [], gaps: [], workload: [], error: 'Add at least one topic.' }
  }

  const slots = buildSlots(members)
  const assignments: TopicAssignment[] = []
  const uncovered: string[] = []
  const gaps: string[] = []
  const workload = new Map<string, number>()
  for (const member of members) workload.set(member.name, 0)

  const slotLoad = new Map<string, number>()
  for (const slot of slots) slotLoad.set(`${slot.day}-${slot.start}-${slot.end}`, 0)

  for (const topic of topics) {
    if (slots.length === 0) {
      uncovered.push(topic)
      continue
    }
    // Prefer the slot with the most people free, then the least crowded one.
    let best: GroupSlot | null = null
    let bestScore = -1
    for (const slot of slots) {
      const key = `${slot.day}-${slot.start}-${slot.end}`
      const score = slot.members.length * 100 - (slotLoad.get(key) ?? 0)
      if (score > bestScore) {
        bestScore = score
        best = slot
      }
    }
    if (!best) {
      uncovered.push(topic)
      continue
    }

    // The owner is whoever is free then and leads the fewest topics so far.
    const owner = [...best.members].sort(
      (a, b) => (workload.get(a) ?? 0) - (workload.get(b) ?? 0) || a.localeCompare(b),
    )[0]
    const others = best.members.filter((name) => name !== owner)
    workload.set(owner, (workload.get(owner) ?? 0) + 1)
    const key = `${best.day}-${best.start}-${best.end}`
    slotLoad.set(key, (slotLoad.get(key) ?? 0) + 1)

    assignments.push({
      topic,
      day: best.day,
      start: best.start,
      end: best.end,
      owner,
      others,
      alone: others.length === 0,
    })

    if (others.length === 0) {
      gaps.push(`"${topic}" has only ${owner} free — no second pair member.`)
    }
  }

  if (slots.length === 0) {
    gaps.push('No two members share a free window — add more availability.')
  }

  return {
    slots,
    assignments,
    uncovered,
    gaps,
    workload: [...workload.entries()].map(([name, topicsCount]) => ({ name, topics: topicsCount })),
    error: null,
  }
}

/* ------------------------------------------------------ note-taking modes */

export interface NoteBlock {
  heading: string
  bullets: string[]
}

export interface ParsedNotes {
  blocks: NoteBlock[]
  loose: string[]
}

/**
 * Split raw notes into headed blocks. A line that is short and has no
 * trailing punctuation is treated as a heading; everything under it until
 * the next heading is a bullet.
 */
export function parseNotes(text: string): ParsedNotes {
  const blocks: NoteBlock[] = []
  const loose: string[] = []
  let current: NoteBlock | null = null

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (line.length === 0) continue
    const isBullet = /^[-*•]\s+/.test(line)
    const looksLikeHeading =
      !isBullet &&
      line.length <= 70 &&
      !/[.!?]$/.test(line) &&
      line.split(/\s+/).length <= 9

    if (looksLikeHeading) {
      current = { heading: line.replace(/:$/, ''), bullets: [] }
      blocks.push(current)
      continue
    }

    if (current) {
      current.bullets.push(line.replace(/^[-*•]\s*/, ''))
    } else {
      loose.push(line.replace(/^[-*•]\s*/, ''))
    }
  }

  return { blocks, loose }
}

export interface CornellBlock {
  cue: string
  notes: string[]
  summary: string
}

export interface OutlineNode {
  label: string
  children: OutlineNode[]
}

export interface MindMapBranch {
  label: string
  leaves: string[]
}

export interface NoteMethod {
  id: 'cornell' | 'outline' | 'mindmap'
  name: string
  /** The rendered text for this method. */
  text: string
  sections: number
  items: number
  depth: number
  words: number
  structure: string
}

/** Build the Cornell note layout: cues down the left, notes on the right. */
export function buildCornell(notes: ParsedNotes): CornellBlock[] {
  const blocks: CornellBlock[] = []
  const source = notes.blocks.length > 0 ? notes.blocks : [{ heading: 'Session notes', bullets: notes.loose }]

  for (const block of source) {
    const terms = keyTerms(`${block.heading} ${block.bullets.join(' ')}`, 2)
    const cueParts: string[] = []
    if (block.heading) cueParts.push(`What is ${block.heading.toLowerCase()}?`)
    for (const term of terms) cueParts.push(`Define "${term}"`)
    blocks.push({
      cue: cueParts.join(' | ') || 'What are the main points?',
      notes: block.bullets,
      summary: firstClause(block.bullets[0] ?? block.heading),
    })
  }
  return blocks
}

/** Build a hierarchical outline from the note headings and bullets. */
export function buildOutline(notes: ParsedNotes): OutlineNode[] {
  const source = notes.blocks.length > 0 ? notes.blocks : [{ heading: 'Session notes', bullets: notes.loose }]
  return source.map((block) => ({
    label: block.heading,
    children: block.bullets.map((bullet) => ({
      label: bullet,
      children: [] as OutlineNode[],
    })),
  }))
}

/** Build a mind map: one central topic with branches and leaves. */
export function buildMindMap(notes: ParsedNotes, centre: string): { centre: string; branches: MindMapBranch[] } {
  const source = notes.blocks.length > 0 ? notes.blocks : [{ heading: centre, bullets: notes.loose }]
  return {
    centre,
    branches: source.map((block) => ({ label: block.heading, leaves: block.bullets })),
  }
}

/** Render an outline tree as indented text. */
export function renderOutline(nodes: OutlineNode[], prefix = ''): string[] {
  const lines: string[] = []
  nodes.forEach((node, index) => {
    const marker = index === nodes.length - 1 ? '└─' : '├─'
    lines.push(`${prefix}${marker} ${node.label}`)
    if (node.children.length > 0) {
      const childPrefix = `${prefix}${index === nodes.length - 1 ? '   ' : '│  '}`
      lines.push(...renderOutline(node.children, childPrefix))
    }
  })
  return lines
}

/** Compare Cornell, outline and mind-map layouts of the same notes. */
export function compareNoteMethods(text: string, centre: string): NoteMethod[] {
  const notes = parseNotes(text)
  const cornell = buildCornell(notes)
  const outline = buildOutline(notes)
  const mindmap = buildMindMap(notes, centre)

  const cornellLines: string[] = ['CORNELL NOTES', '']
  for (const block of cornell) {
    cornellLines.push(`CUE COLUMN                 | NOTES COLUMN`)
    cornellLines.push(`${block.cue.padEnd(27)} | ${block.notes[0] ?? ''}`)
    for (const note of block.notes.slice(1)) cornellLines.push(`${' '.repeat(27)} | ${note}`)
    cornellLines.push(`SUMMARY: ${block.summary}`)
    cornellLines.push('')
  }

  const outlineLines = ['OUTLINE', '', ...renderOutline(outline)]

  const mindmapLines = [`MIND MAP — ${mindmap.centre}`]
  for (const branch of mindmap.branches) {
    mindmapLines.push(`├─ ${branch.label}`)
    for (const leaf of branch.leaves) mindmapLines.push(`│  └─ ${leaf}`)
  }

  const methods: NoteMethod[] = [
    {
      id: 'cornell',
      name: 'Cornell',
      text: cornellLines.join('\n'),
      sections: cornell.length,
      items: cornell.reduce((sum, block) => sum + block.notes.length, 0),
      depth: 2,
      words: cornellLines.join(' ').split(/\s+/).filter(Boolean).length,
      structure: 'Two columns plus a summary strip. Best for recall in class and for note review later.',
    },
    {
      id: 'outline',
      name: 'Outline',
      text: outlineLines.join('\n'),
      sections: outline.length,
      items: outline.reduce((sum, node) => sum + node.children.length, 0),
      depth: outline.reduce(
        (max, node) => Math.max(max, 1 + node.children.length > 0 ? 2 : 1),
        1,
      ),
      words: outlineLines.join(' ').split(/\s+/).filter(Boolean).length,
      structure: 'Nested headings and sub-points. Best for essays, reports and anything with an argument.',
    },
    {
      id: 'mindmap',
      name: 'Mind map',
      text: mindmapLines.join('\n'),
      sections: mindmap.branches.length,
      items: mindmap.branches.reduce((sum, branch) => sum + branch.leaves.length, 0),
      depth: 3,
      words: mindmapLines.join(' ').split(/\s+/).filter(Boolean).length,
      structure: 'One central topic with radiating branches. Best for seeing relationships between ideas.',
    },
  ]

  return methods
}
