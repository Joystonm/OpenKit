/**
 * Pure assembly for the daily review prompt tool.
 *
 * Nothing here writes prose from thin air: every line in the finished review
 * is either the user's own entry or a number counted from that entry.
 */

/** One thing the user did today. */
export interface LoggedItem {
  /** The text the user typed. */
  text: string
  /** True when the item was marked as blocked. */
  blocked: boolean
  /** True when the item was marked as an open question. */
  question: boolean
}

/** One prompt in the review. */
export interface ReviewPrompt {
  /** A short title for the prompt. */
  title: string
  /** The question the prompt asks. */
  question: string
  /** A hint about what to write, shown under the answer box. */
  hint: string
  /** The answer filled in by the tool, when the tool can fill it in. */
  answer: string
  /** True when the tool filled the answer in from the log. */
  filled: boolean
}

/** Everything the review needs. */
export interface ReviewData {
  items: LoggedItem[]
  /** Items that were not blocked and not a question. */
  done: LoggedItem[]
  /** Items marked as blocked. */
  blocked: LoggedItem[]
  /** Items marked as questions. */
  questions: LoggedItem[]
  /** How many items were logged. */
  count: number
  /** The most repeated words across the log, longest first. */
  themes: string[]
  /** How many times each theme appears. */
  themeCounts: Map<string, number>
  /** The prompts, in order. */
  prompts: ReviewPrompt[]
  /** The written summary to copy out. */
  summary: string
}

/** Words that are too common to say anything about a day. */
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'has', 'was', 'were', 'are',
  'but', 'not', 'you', 'your', 'our', 'their', 'they', 'them', 'then', 'than', 'into', 'out',
  'some', 'any', 'all', 'more', 'most', 'other', 'such', 'only', 'own', 'same', 'too', 'very',
  'can', 'will', 'just', 'should', 'now', 'about', 'after', 'before', 'over', 'also', 'work',
  'worked', 'working', 'done', 'today', 'get', 'got', 'make', 'made', 'went', 'going', 'need',
  'needed', 'want', 'time', 'day', 'thing', 'things', 'stuff', 'bit', 'lot', 'new', 'old',
])

/** Read the "what I did today" list. */
export function parseLog(text: string): LoggedItem[] {
  const items: LoggedItem[] = []

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line) continue

    let body = line
    let blocked = false
    let question = false

    if (body.startsWith('!')) {
      blocked = true
      body = body.slice(1).trim()
    } else if (body.startsWith('?')) {
      question = true
      body = body.slice(1).trim()
    }

    if (body) {
      items.push({ text: body, blocked, question })
    }
  }

  return items
}

/** Count the repeated words across the log. */
export function findThemes(items: LoggedItem[], limit = 5): {
  themes: string[]
  counts: Map<string, number>
} {
  const counts = new Map<string, number>()

  for (const item of items) {
    const words = item.text
      .toLowerCase()
      .match(/[a-z][a-z'-]{2,}/g)
      ?.filter((word) => !STOP_WORDS.has(word)) ?? []

    for (const word of words) {
      counts.set(word, (counts.get(word) ?? 0) + 1)
    }
  }

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  return {
    themes: sorted.slice(0, limit).map(([word]) => word),
    counts: new Map(sorted.slice(0, limit)),
  }
}

/** The prompt set, filled in from the log. */
export const PROMPT_TEMPLATES: Array<Omit<ReviewPrompt, 'answer' | 'filled'>> = [
  {
    title: 'Shipped',
    question: 'What actually got finished today?',
    hint: 'Taken straight from your log — edit the list if something is missing.',
  },
  {
    title: 'Blocked',
    question: 'What stopped you getting something done?',
    hint: 'Anything that needs another person, a decision or a piece of information.',
  },
  {
    title: 'Open questions',
    question: 'What are you still trying to work out?',
    hint: 'Questions you logged today that have not been answered yet.',
  },
  {
    title: 'Themes',
    question: 'What was most of your time about?',
    hint: 'The words that came up most often in your log.',
  },
  {
    title: 'Tomorrow',
    question: 'What is the first thing you will pick up tomorrow?',
    hint: 'Write this yourself — the tool cannot guess it for you.',
  },
  {
    title: 'Note to self',
    question: 'Anything you want to remember about today?',
    hint: 'Write this yourself — the tool cannot guess it for you.',
  },
]

/**
 * Assemble the review from the log.
 *
 * The first four prompts are filled in from what the user typed; the last
 * two are blank on purpose because only the user knows the answer.
 */
export function buildReview(items: LoggedItem[]): ReviewData {
  const done = items.filter((item) => !item.blocked && !item.question)
  const blocked = items.filter((item) => item.blocked)
  const questions = items.filter((item) => item.question)

  const { themes, counts } = findThemes(items)

  const bullet = (list: LoggedItem[]) =>
    list.length > 0 ? list.map((item) => `- ${item.text}`).join('\n') : ''

  const prompts: ReviewPrompt[] = [
    {
      title: 'Shipped',
      question: 'What actually got finished today?',
      hint: 'Taken straight from your log — edit the list if something is missing.',
      answer: bullet(done),
      filled: true,
    },
    {
      title: 'Blocked',
      question: 'What stopped you getting something done?',
      hint: 'Anything that needs another person, a decision or a piece of information.',
      answer: bullet(blocked),
      filled: true,
    },
    {
      title: 'Open questions',
      question: 'What are you still trying to work out?',
      hint: 'Questions you logged today that have not been answered yet.',
      answer: bullet(questions),
      filled: true,
    },
    {
      title: 'Themes',
      question: 'What was most of your time about?',
      hint: 'The words that came up most often in your log.',
      answer:
        themes.length > 0
          ? themes
              .map((theme) => `- ${theme} (${counts.get(theme) ?? 0} mention${(counts.get(theme) ?? 0) === 1 ? '' : 's'})`)
              .join('\n')
          : '',
      filled: true,
    },
    {
      title: 'Tomorrow',
      question: 'What is the first thing you will pick up tomorrow?',
      hint: 'Write this yourself — the tool cannot guess it for you.',
      answer: '',
      filled: false,
    },
    {
      title: 'Note to self',
      question: 'Anything you want to remember about today?',
      hint: 'Write this yourself — the tool cannot guess it for you.',
      answer: '',
      filled: false,
    },
  ]

  const summary = [
    `Daily review — ${items.length} item${items.length === 1 ? '' : 's'} logged`,
    '',
    ...prompts.flatMap((prompt) => {
      const body = prompt.answer.trim()
        ? `${prompt.answer}`
        : '_(not filled in)_'
      return [`${prompt.title}:`, body, '']
    }),
    `Counted from your log: ${done.length} done, ${blocked.length} blocked, ${questions.length} open question${questions.length === 1 ? '' : 's'}.`,
    'This summary was assembled by a template from the list you typed — no AI wrote it.',
  ].join('\n')

  return {
    items,
    done,
    blocked,
    questions,
    count: items.length,
    themes,
    themeCounts: counts,
    prompts,
    summary,
  }
}
