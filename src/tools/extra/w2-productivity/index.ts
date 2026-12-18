import { defineTools } from '../../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Wave-two productivity tools.
 *
 * Every tool here works entirely in the browser: the text you type is parsed
 * and calculated on your own machine and nothing is ever uploaded. Where a
 * tool writes prose it assembles it from a fixed template and your own input,
 * and says so in the UI.
 */
export const w2ProductivityTools: ToolMeta[] = defineTools([
  {
    id: 'prod-inbox-processor',
    name: 'Inbox Processor',
    slug: 'prod-inbox-processor',
    description:
      'Sort a messy capture list into actions, reference material, waiting-for items and calendar entries using your own keyword rules.',
    categoryId: 'productivity',
    icon: 'ListOrdered',
    keywords: ['inbox', 'capture', 'triage', 'sort', 'waiting for', 'rules'],
    tags: ['productivity', 'capture'],
    aliases: [
      'sort my inbox',
      'triage my capture list',
      'file my notes into actions and references',
      'sort my notes into buckets',
    ],
    featured: false,
    popular: true,
    load: () => import('./inbox-processor'),
  },
  {
    id: 'prod-sprint-planner',
    name: 'Sprint Planner',
    slug: 'prod-sprint-planner',
    description:
      'Fit a backlog into a sprint capacity, flag the work that does not fit and show the biggest pack that would still fit.',
    categoryId: 'productivity',
    icon: 'Gauge',
    keywords: ['sprint', 'backlog', 'capacity', 'estimate', 'planning', 'points'],
    tags: ['productivity', 'planning'],
    aliases: [
      'plan my sprint',
      'fit my backlog into a sprint',
      'what can I fit in this sprint',
      'size up my sprint backlog',
    ],
    featured: false,
    popular: false,
    load: () => import('./sprint-planner'),
  },
  {
    id: 'prod-action-item-extractor',
    name: 'Action Item Extractor',
    slug: 'prod-action-item-extractor',
    description:
      'Pull action items, owners and due dates out of pasted meeting notes so you can paste the list straight into your task app.',
    categoryId: 'productivity',
    icon: 'ClipboardCheck',
    keywords: ['meeting notes', 'action items', 'owners', 'due dates', 'minutes'],
    tags: ['productivity', 'meetings'],
    aliases: [
      'pull action items from my meeting notes',
      'who is doing what from these notes',
      'extract action items from minutes',
      'find the owners and deadlines in my notes',
    ],
    featured: false,
    popular: false,
    load: () => import('./action-item-extractor'),
  },
  {
    id: 'prod-time-block-planner',
    name: 'Time Block Planner',
    slug: 'prod-time-block-planner',
    description:
      'Lay your tasks into time blocks across a working day with breaks, splitting tasks that would run through a break and flagging what will not fit.',
    categoryId: 'productivity',
    icon: 'CalendarClock',
    keywords: ['time block', 'schedule', 'calendar', 'working hours', 'breaks'],
    tags: ['productivity', 'scheduling'],
    aliases: [
      'plan my day',
      'time block my tasks',
      'block out my working day',
      'fit my tasks into my schedule',
    ],
    featured: false,
    popular: false,
    load: () => import('./time-block-planner'),
  },
  {
    id: 'prod-priority-score-calculator',
    name: 'Priority Score Calculator',
    slug: 'prod-priority-score-calculator',
    description:
      'Score tasks on urgency and importance with weights you set, then rank them and sort them into the do-first, schedule, delegate and eliminate quadrants.',
    categoryId: 'productivity',
    icon: 'TrendingUp',
    keywords: ['priority', 'urgency', 'importance', 'ranking', 'score', 'quadrant'],
    tags: ['productivity', 'prioritising'],
    aliases: [
      'sort my tasks by priority',
      'score my tasks for urgency and importance',
      'rank my to-do list',
      'which task should I do first',
    ],
    featured: false,
    popular: true,
    load: () => import('./priority-score-calculator'),
  },
  {
    id: 'prod-daily-review-prompts',
    name: 'Daily Review Prompts',
    slug: 'prod-daily-review-prompts',
    description:
      'Turn a list of what you did today into a structured end-of-day review with filled-in prompts and a written summary to copy out.',
    categoryId: 'productivity',
    icon: 'List',
    keywords: ['daily review', 'reflection', 'journal', 'end of day', 'prompts'],
    tags: ['productivity', 'review'],
    aliases: [
      'write my daily review',
      'run my end of day review',
      'reflect on my day',
      'make a daily review from my notes',
    ],
    featured: false,
    popular: false,
    load: () => import('./daily-review-prompts'),
  },
  {
    id: 'prod-project-timeline-builder',
    name: 'Project Timeline Builder',
    slug: 'prod-project-timeline-builder',
    description:
      'Schedule tasks with durations and dependencies into a timeline with start and end dates per phase, plus the critical path and each task’s slack.',
    categoryId: 'productivity',
    icon: 'GitBranch',
    keywords: ['timeline', 'project plan', 'dependencies', 'critical path', 'gantt'],
    tags: ['productivity', 'planning'],
    aliases: [
      'build my project timeline',
      'schedule my project tasks',
      'work out the critical path',
      'make a gantt chart from my tasks',
    ],
    featured: false,
    popular: false,
    load: () => import('./project-timeline-builder'),
  },
  {
    id: 'prod-work-estimate-generator',
    name: 'Work Estimate Generator',
    slug: 'prod-work-estimate-generator',
    description:
      'Estimate how long a breakdown of tasks will take, with a confidence range built from explicit complexity, overhead and contingency multipliers.',
    categoryId: 'productivity',
    icon: 'Hourglass',
    keywords: ['estimate', 'effort', 'hours', 'days', 'confidence range', 'complexity'],
    tags: ['productivity', 'estimating'],
    aliases: [
      'estimate how long this will take',
      'put an effort estimate on these tasks',
      'how many days will this work take',
      'estimate my project in hours',
    ],
    featured: false,
    popular: false,
    load: () => import('./work-estimate-generator'),
  },
  {
    id: 'prod-decision-matrix',
    name: 'Decision Matrix',
    slug: 'prod-decision-matrix',
    description:
      'Score options against weighted criteria to see the totals, the winner and how far ahead of the runner-up it actually is.',
    categoryId: 'productivity',
    icon: 'Scale',
    keywords: ['decision', 'matrix', 'weighted criteria', 'options', 'trade-off'],
    tags: ['productivity', 'deciding'],
    aliases: [
      'compare my options',
      'build a weighted decision matrix',
      'which option should I pick',
      'weigh up the alternatives',
    ],
    featured: false,
    popular: false,
    load: () => import('./decision-matrix'),
  },
  {
    id: 'prod-habit-streak-calculator',
    name: 'Habit Streak Calculator',
    slug: 'prod-habit-streak-calculator',
    description:
      'Work out your current and longest habit streak, your completion rate and the next milestone from a dated log of the days you did it.',
    categoryId: 'productivity',
    icon: 'Repeat',
    keywords: ['habit', 'streak', 'consistency', 'milestone', 'completion rate'],
    tags: ['productivity', 'habits'],
    aliases: [
      'how long is my streak',
      'track my habit streak',
      'work out my habit consistency',
      'when do I hit my next milestone',
    ],
    featured: false,
    popular: false,
    load: () => import('./habit-streak-calculator'),
  },
])
