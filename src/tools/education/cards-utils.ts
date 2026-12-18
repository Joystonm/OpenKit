/**
 * Turning messy notes into flashcards and multiple-choice questions.
 *
 * The heuristics are deliberately simple and explainable: a heading is a short
 * unpunctuated line, a bullet starts with a bullet character, and a "key term"
 * is the bolded word, the mid-sentence proper noun, or the longest meaningful
 * word in the statement.
 */

/** A block of parsed notes. */
export interface NoteBlock {
  kind: 'heading' | 'bullet' | 'paragraph'
  text: string
  level: number
}

/** A generated flashcard. */
export interface Flashcard {
  id: number
  kind: 'cloze' | 'qa'
  question: string
  answer: string
  section: string
  source: string
}

/** A generated multiple-choice question. */
export interface QuizQuestion {
  id: number
  question: string
  options: string[]
  correctIndex: number
  section: string
  source: string
}

const STOPWORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'almost', 'along', 'already', 'also', 'although',
  'always', 'among', 'another', 'answer', 'any', 'anyone', 'anything', 'are', 'around', 'because',
  'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 'came', 'can', 'cannot',
  'could', 'did', 'does', 'doing', 'done', 'down', 'during', 'each', 'either', 'else', 'enough',
  'every', 'few', 'first', 'for', 'from', 'further', 'get', 'gives', 'had', 'has', 'have', 'having',
  'here', 'however', 'if', 'into', 'its', 'itself', 'just', 'keep', 'know', 'let', 'like', 'made',
  'make', 'many', 'may', 'means', 'might', 'more', 'most', 'much', 'must', 'near', 'need', 'never',
  'new', 'next', 'not', 'now', 'often', 'once', 'only', 'other', 'our', 'out', 'over', 'own', 'part',
  'per', 'perhaps', 'point', 'possible', 'rather', 'same', 'see', 'set', 'several', 'shall', 'should',
  'since', 'some', 'something', 'sometimes', 'still', 'such', 'take', 'than', 'that', 'the', 'their',
  'them', 'then', 'there', 'therefore', 'these', 'they', 'thing', 'things', 'think', 'this', 'those',
  'though', 'three', 'through', 'thus', 'under', 'until', 'upon', 'use', 'used', 'using', 'very',
  'want', 'was', 'way', 'well', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'why',
  'will', 'with', 'within', 'without', 'would', 'you', 'your',
])

/** Split raw notes into headings, bullets and paragraphs. */
export function parseNoteBlocks(text: string): NoteBlock[] {
  const blocks: NoteBlock[] = []
  const lines = text.split(/\r?\n/)

  for (const raw of lines) {
    const line = raw.trim()
    if (line === '') continue

    const markdown = line.match(/^(#{1,6})\s+(.*)$/)
    if (markdown) {
      blocks.push({ kind: 'heading', text: markdown[2].trim(), level: markdown[1].length })
      continue
    }

    const bullet = line.match(/^(?:[-*+•▪‣–—]|\d+[.)])\s+(.*)$/)
    if (bullet) {
      blocks.push({ kind: 'bullet', text: bullet[1].trim(), level: 0 })
      continue
    }

    const wordCount = line.split(/\s+/).length
    const endsWithPunctuation = /[.!?,;:]$/.test(line)
    if (!endsWithPunctuation && wordCount <= 8 && line.length <= 60) {
      blocks.push({ kind: 'heading', text: line, level: 2 })
      continue
    }

    blocks.push({ kind: 'paragraph', text: line, level: 0 })
  }

  return blocks
}

/** A located key term inside a statement. */
export interface KeyTerm {
  term: string
  start: number
  end: number
}

/**
 * Find the most useful term to blank out.
 *
 * Preference order: a bolded term, then the first mid-sentence proper noun,
 * then the longest word that is not a stop word.
 */
export function extractKeyTerm(text: string): KeyTerm | null {
  const bold = text.match(/\*\*([^*\n]{2,60})\*\*/)
  if (bold && bold.index !== undefined) {
    const start = bold.index + 2
    return { term: bold[1], start, end: start + bold[1].length }
  }

  const matches = [...text.matchAll(/[A-Za-z][A-Za-z'-]*/g)]

  for (let index = 1; index < matches.length; index += 1) {
    const match = matches[index]
    const word = match[0]
    if (word.length < 3) continue
    if (STOPWORDS.has(word.toLowerCase())) continue
    if (/^[A-Z]/.test(word)) {
      return { term: word, start: match.index, end: match.index + word.length }
    }
  }

  let best: KeyTerm | null = null
  for (const match of matches) {
    const word = match[0]
    if (word.length < 5) continue
    if (STOPWORDS.has(word.toLowerCase())) continue
    if (!best || word.length > best.term.length) {
      best = { term: word, start: match.index, end: match.index + word.length }
    }
  }
  return best
}

/** Replace the located term with a blank. */
export function blankTerm(text: string, key: KeyTerm): string {
  return `${text.slice(0, key.start)}_____${text.slice(key.end)}`
}

/** A definition-shaped statement, e.g. "The cell membrane is ...". */
export interface Definition {
  subject: string
  definition: string
  isAre: 'is' | 'are'
  kind: 'is' | 'means'
}

export function detectDefinition(text: string): Definition | null {
  const trimmed = text.trim().replace(/[.]$/, '')

  const means = trimmed.match(/^(.{2,80}?)\s+(?:means|refers\s+to|denotes)\s+(.+)$/i)
  if (means) {
    return {
      subject: naturalSubject(means[1]),
      definition: means[2].trim(),
      isAre: 'is',
      kind: 'means',
    }
  }

  const defined = trimmed.match(/^(.{2,80}?)\s+(?:is\s+defined\s+as|is\s+called|are\s+called)\s+(.+)$/i)
  if (defined) {
    return {
      subject: naturalSubject(defined[1]),
      definition: defined[2].trim(),
      isAre: /^(.*)\bare\b/i.test(defined[1]) ? 'are' : 'is',
      kind: 'is',
    }
  }

  const simple = trimmed.match(/^(.{2,80}?)\s+(is|are)\s+(.+)$/i)
  if (simple) {
    return {
      subject: naturalSubject(simple[1]),
      definition: simple[3].trim(),
      isAre: simple[2].toLowerCase() as 'is' | 'are',
      kind: 'is',
    }
  }

  return null
}

/** "The Cell" → "the cell", used inside a question. */
export function naturalSubject(subject: string): string {
  let value = subject.trim().replace(/[,;:]$/, '')
  if (/^the\s+/i.test(value)) {
    value = `the ${value.slice(4)}`
  }
  return value
}

/** Every key term used across the notes, in order of first appearance. */
export function collectTerms(blocks: NoteBlock[]): string[] {
  const terms: string[] = []
  for (const block of blocks) {
    if (block.kind === 'heading') continue
    const key = extractKeyTerm(block.text)
    if (key && !terms.includes(key.term)) terms.push(key.term)
  }
  return terms
}

/** A tiny deterministic PRNG so a given seed always shuffles the same way. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher–Yates shuffle driven by a seeded generator. */
export function shuffleArray<T>(items: T[], seed: number): T[] {
  const random = mulberry32(seed)
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    const swap = copy[i]
    copy[i] = copy[j]
    copy[j] = swap
  }
  return copy
}

/** The statements worth turning into cards, with their section heading. */
export function candidateStatements(blocks: NoteBlock[]): { text: string; section: string }[] {
  const statements: { text: string; section: string }[] = []
  let section = ''
  for (const block of blocks) {
    if (block.kind === 'heading') {
      section = block.text
      continue
    }
    const cleaned = block.text
      .replace(/^\*\*|\*\*$/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (cleaned.length < 12) continue
    statements.push({ text: cleaned, section })
  }
  return statements
}

export interface CardOptions {
  /** Include cloze-deletion cards. */
  includeCloze: boolean
  /** Include question-and-answer cards. */
  includeQa: boolean
  /** Maximum number of cards to produce. */
  limit: number
}

/** Build flashcards from a block of notes. */
export function buildFlashcards(text: string, options: CardOptions): Flashcard[] {
  const blocks = parseNoteBlocks(text)
  const statements = candidateStatements(blocks)
  const cards: Flashcard[] = []
  let id = 1

  for (const statement of statements) {
    if (cards.length >= options.limit) break

    if (options.includeQa) {
      const definition = detectDefinition(statement.text)
      if (definition) {
        const question =
          definition.kind === 'means'
            ? `What does ${definition.subject} mean?`
            : `What ${definition.isAre} ${definition.subject}?`
        cards.push({
          id: id++,
          kind: 'qa',
          question,
          answer: definition.definition,
          section: statement.section,
          source: statement.text,
        })
        if (cards.length >= options.limit) break
      }
    }

    if (options.includeCloze) {
      const key = extractKeyTerm(statement.text)
      if (key) {
        cards.push({
          id: id++,
          kind: 'cloze',
          question: `Fill in the blank: ${blankTerm(statement.text, key)}`,
          answer: key.term,
          section: statement.section,
          source: statement.text,
        })
      }
    }
  }

  return cards
}

export interface QuizOptions {
  /** How many questions to produce. */
  count: number
  /** How many options each question has. */
  options: number
  /** Shuffle seed, so the same seed always gives the same paper. */
  seed: number
}

/** Build multiple-choice questions from a block of notes. */
export function buildQuiz(text: string, options: QuizOptions): QuizQuestion[] {
  const blocks = parseNoteBlocks(text)
  const statements = candidateStatements(blocks)
  const terms = collectTerms(blocks)
  const questions: QuizQuestion[] = []

  const usable = statements.filter((statement) => extractKeyTerm(statement.text) !== null)
  let id = 1

  for (const statement of usable) {
    if (questions.length >= options.count) break
    const key = extractKeyTerm(statement.text)
    if (!key) continue

    const pool = terms.filter((term) => term !== key.term && term.toLowerCase() !== key.term.toLowerCase())
    const optionCount = Math.max(2, Math.min(options.options, pool.length + 1))
    const distractors = shuffleArray(pool, options.seed + questions.length * 977).slice(0, optionCount - 1)
    if (distractors.length === 0) continue

    const all = shuffleArray([key.term, ...distractors], options.seed + questions.length * 31)
    const correctIndex = all.indexOf(key.term)

    questions.push({
      id: id++,
      question: `Complete the statement: ${blankTerm(statement.text, key)}`,
      options: all,
      correctIndex,
      section: statement.section,
      source: statement.text,
    })
  }

  return questions
}

/** Render a flashcard set as a self-contained printable HTML page. */
export function buildPrintableHtml(title: string, cards: Flashcard[]): string {
  const escape = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

  const rows = cards
    .map(
      (card, index) => `
    <article class="card">
      <div class="num">${index + 1}</div>
      <div class="body">
        <div class="kind">${escape(card.kind === 'cloze' ? 'Cloze' : 'Q&amp;A')}${
          card.section ? ` &middot; ${escape(card.section)}` : ''
        }</div>
        <p class="q">${escape(card.question)}</p>
        <p class="a"><strong>Answer:</strong> ${escape(card.answer)}</p>
      </div>
    </article>`,
    )
    .join('')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escape(title)}</title>
<style>
  @page { margin: 16mm; }
  * { box-sizing: border-box; }
  body { font-family: "Inter", system-ui, sans-serif; color: #171717; background: #fff; margin: 0; padding: 24px; }
  h1 { font-family: "Space Grotesk", system-ui, sans-serif; font-size: 22px; margin: 0 0 4px; }
  .meta { font-size: 12px; color: #555; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .card { border: 2px solid #171717; padding: 10px 12px; break-inside: avoid; page-break-inside: avoid; }
  .num { display: inline-block; border: 2px solid #171717; background: #FFE45C; font-weight: 700; font-size: 11px; padding: 1px 6px; margin-bottom: 6px; }
  .kind { font-size: 10px; text-transform: uppercase; letter-spacing: .08em; color: #555; }
  .q { font-size: 14px; margin: 4px 0 6px; }
  .a { font-size: 13px; margin: 0; }
  @media print { body { padding: 0; } .grid { gap: 8px; } }
</style>
</head>
<body>
<h1>${escape(title)}</h1>
<p class="meta">${cards.length} card${cards.length === 1 ? '' : 's'} &middot; generated with OpenKit</p>
<div class="grid">${rows}</div>
</body>
</html>`
}
