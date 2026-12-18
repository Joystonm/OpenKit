/** Shared text-analysis helpers used by the text tools. */

/** Split text into words using Unicode-aware whitespace handling. */
export function splitWords(text: string): string[] {
  return text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []
}

/**
 * Tokens that end in a full stop without ending a sentence.
 *
 * Kept deliberately short: the goal is to stop "Dr. Smith" and "e.g." being
 * cut in half, not to build a full natural-language parser.
 */
const ABBREVIATIONS = new Set([
  'mr',
  'mrs',
  'ms',
  'mx',
  'dr',
  'prof',
  'sr',
  'jr',
  'st',
  'mt',
  'vs',
  'etc',
  'e.g',
  'i.e',
  'approx',
  'dept',
  'est',
  'fig',
  'no',
  'vol',
  'inc',
  'ltd',
  'co',
  'corp',
  'min',
  'max',
  'a.m',
  'p.m',
  'u.s',
  'u.k',
])

/**
 * Decide whether the punctuation that ends `buffer` really ends a sentence.
 *
 * Returns false for abbreviations, single-letter initials ("J. R. R. Tolkien")
 * and decimal numbers ("3.14").
 */
function endsSentence(buffer: string): boolean {
  if (/\d[.!?]$/.test(buffer)) return false

  const match = buffer.match(/([A-Za-z][A-Za-z.]*)[.!?]$/)
  if (!match) return true

  const token = match[1].toLowerCase()
  if (ABBREVIATIONS.has(token)) return false
  // A single letter is almost always an initial: "J." in "J. Smith".
  if (token.length === 1) return false
  return true
}

/** Split text into sentences (punctuation aware, tolerant of abbreviations). */
export function splitSentences(text: string): string[] {
  const sentences: string[] = []
  let buffer = ''

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    buffer += char

    if (char !== '.' && char !== '!' && char !== '?' && char !== '…') continue

    // Swallow any closing quotes or brackets that belong to this sentence.
    while (index + 1 < text.length && /["'”’)\]]/.test(text[index + 1])) {
      index += 1
      buffer += text[index]
    }

    if (!endsSentence(buffer)) continue

    const trimmed = buffer.trim()
    if (trimmed.length > 0) sentences.push(trimmed)
    buffer = ''
  }

  const rest = buffer.trim()
  if (rest.length > 0) sentences.push(rest)

  return sentences
}

/** Split text into paragraphs (blank-line separated). */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
}

/** Split text into lines, preserving empty lines. */
export function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/)
}

/** Count sentences in a list of words (for readability). */
export function countSentences(text: string): number {
  return splitSentences(text).length
}

/** Count syllables in a word using a vowel-group heuristic. */
export function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '')
  if (!clean) return 0
  if (clean.length <= 3) return 1

  // Remove silent trailing 'e' (but keep 'le' endings like "table").
  let w = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
  w = w.replace(/^y/, '')
  const groups = w.match(/[aeiouy]{1,2}/g)
  return Math.max(1, groups ? groups.length : 1)
}

export interface ReadabilityScore {
  fleschReadingEase: number
  fleschKincaidGrade: number
  words: number
  sentences: number
  syllables: number
  averageWordsPerSentence: number
  averageSyllablesPerWord: number
  interpretation: string
}

/** Compute Flesch Reading Ease and Flesch–Kincaid grade level. */
export function analyseReadability(text: string): ReadabilityScore {
  const words = splitWords(text)
  const sentences = Math.max(countSentences(text), words.length > 0 ? 1 : 0)
  const syllables = words.reduce((total, word) => total + countSyllables(word), 0)

  const wps = words.length / sentences
  const spw = words.length > 0 ? syllables / words.length : 0

  const fleschReadingEase = words.length === 0 ? 0 : 206.835 - 1.015 * wps - 84.6 * spw
  const fleschKincaidGrade = words.length === 0 ? 0 : 0.39 * wps + 11.8 * spw - 15.59

  let interpretation = 'No text to analyse.'
  if (words.length > 0) {
    const ease = fleschReadingEase
    if (ease >= 90) interpretation = 'Very easy — readable by 11-year-olds and up.'
    else if (ease >= 80) interpretation = 'Easy — readable by 12-year-olds and up.'
    else if (ease >= 70) interpretation = 'Fairly easy — plain English.'
    else if (ease >= 60) interpretation = 'Plain English — standard reading level.'
    else if (ease >= 50) interpretation = 'Fairly difficult — high-school level.'
    else if (ease >= 30) interpretation = 'Difficult — college level.'
    else interpretation = 'Very difficult — graduate level.'
  }

  return {
    fleschReadingEase: round(fleschReadingEase, 1),
    fleschKincaidGrade: round(Math.max(0, fleschKincaidGrade), 1),
    words: words.length,
    sentences,
    syllables,
    averageWordsPerSentence: round(wps, 1),
    averageSyllablesPerWord: round(spw, 2),
    interpretation,
  }
}

export function round(value: number, decimals = 0): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/** Approximate reading time at 225 words per minute. */
export function readingTime(wordCount: number, wpm = 225): string {
  const minutes = wordCount / wpm
  if (minutes < 1) return `${Math.max(1, Math.round(minutes * 60))} seconds`
  const m = Math.floor(minutes)
  const s = Math.round((minutes - m) * 60)
  return s > 0 ? `${m} min ${s} sec` : `${m} min`
}

/** Count characters excluding whitespace. */
export function countCharsNoSpaces(text: string): number {
  return text.replace(/\s/g, '').length
}

/** Count characters excluding spaces and line breaks (common "no spaces" metric). */
export function countCharsNoSpacesOrNewlines(text: string): number {
  return text.replace(/[\r\n\t ]/g, '').length
}

/** A URL/filename-safe slug. */
export function toSlug(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['"’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Convert a string to Upper / Lower / Title / Sentence case. */
export function convertCase(text: string, mode: string): string {
  switch (mode) {
    case 'upper':
      return text.toUpperCase()
    case 'lower':
      return text.toLowerCase()
    case 'title':
      return text.replace(
        /\w\S*/g,
        (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
      )
    case 'sentence':
      return text
        .toLowerCase()
        .replace(/(^\s*|[.!?]\s+)([a-z])/g, (_m, prefix: string, letter: string) => prefix + letter.toUpperCase())
    case 'camel':
      return text
        .replace(/[-_\s]+(.)?/g, (_m, c: string | undefined) => (c ? c.toUpperCase() : ''))
        .replace(/^(.)/, (c) => c.toLowerCase())
    case 'pascal':
      return text
        .replace(/[-_\s]+(.)?/g, (_m, c: string | undefined) => (c ? c.toUpperCase() : ''))
        .replace(/^(.)/, (c) => c.toUpperCase())
    case 'kebab':
      return text
        .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        .replace(/[\s_]+/g, '-')
        .toLowerCase()
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
    case 'snake':
      return text
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[\s-]+/g, '_')
        .toLowerCase()
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
    case 'constant':
      return text
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[\s-]+/g, '_')
        .toUpperCase()
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
    case 'alternating':
      return [...text]
        .map((c, i) => (i % 2 === 0 ? c.toUpperCase() : c.toLowerCase()))
        .join('')
    default:
      return text
  }
}

/** Remove HTML tags from a string. */
export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim()
}

/** Remove common Markdown syntax, leaving readable plain text. */
export function stripMarkdown(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```\w*\n?|```/g, ''))
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/^\s*([-*_]\s*){3,}$/gm, '')
    .replace(/^\s*\|.*\|\s*$/gm, (row) =>
      row
        .split('|')
        .map((c) => c.trim())
        .filter(Boolean)
        .join(' | '),
    )
    .replace(/^#{1,6}\s+/gm, '')
    .trim()
}

/** Convert Markdown to a reasonable subset of HTML. */
export function markdownToHtml(markdown: string): string {
  const escaped = markdown
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

  const blocks: string[] = []
  let working = escaped

  // Fenced code blocks first, so their contents are not further transformed.
  working = working.replace(/```(\w*)\n?([\s\S]*?)```/g, (_m, lang: string, code: string) => {
    const cls = lang ? ` class="language-${lang}"` : ''
    const index = blocks.length
    blocks.push(`<pre><code${cls}>${code.replace(/\n$/, '')}</code></pre>`)
    return ` BLOCK${index} `
  })

  // Inline code
  working = working.replace(/`([^`]+)`/g, '<code>$1</code>')

  // Images then links
  working = working.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_m, alt: string, src: string, title?: string) =>
      `<img src="${src}" alt="${alt}"${title ? ` title="${title}"` : ''} />`,
  )
  working = working.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_m, label: string, href: string, title?: string) =>
      `<a href="${href}"${title ? ` title="${title}"` : ''}>${label}</a>`,
  )

  // Headings
  working = working.replace(/^(#{1,6})\s+(.*)$/gm, (_m, hashes: string, content: string) => {
    const level = hashes.length
    return `<h${level}>${content}</h${level}>`
  })

  // Horizontal rules
  working = working.replace(/^\s*([-*_]\s*){3,}$/gm, '<hr />')

  // Blockquotes
  working = working.replace(/^\s*>\s?(.*)$/gm, '<blockquote>$1</blockquote>')
  working = working.replace(/<\/blockquote>\n<blockquote>/g, '\n</blockquote>\n<blockquote>')

  // Lists
  working = working.replace(/^\s*[-*+]\s+(.*)$/gm, '<li>$1</li>')
  working = working.replace(/(<li>[\s\S]*?<\/li>)(?!\n<li>)/g, '$1')
  working = working.replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>')
  working = working.replace(/<\/ul>\n<ul>/g, '')

  working = working.replace(/^\s*\d+\.\s+(.*)$/gm, '<li>$1</li>')
  working = working.replace(/(<li>[\s\S]*?<\/li>)/g, '<ol>$1</ol>')
  working = working.replace(/<\/ol>\n<ol>/g, '')

  // Bold / italic / strikethrough
  working = working.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  working = working.replace(/__([^_]+)__/g, '<strong>$1</strong>')
  working = working.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
  working = working.replace(/~~([^~]+)~~/g, '<del>$1</del>')

  // Paragraphs
  const parts = working
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      if (
        part.startsWith('<h') ||
        part.startsWith('<ul') ||
        part.startsWith('<ol') ||
        part.startsWith('<blockquote') ||
        part.startsWith('<pre') ||
        part.startsWith('<hr')
      ) {
        return part
      }
      return `<p>${part.replace(/\n/g, '<br />')}</p>`
    })

  let html = parts.join('\n')
  html = html.replace(/ BLOCK(\d+) /g, (_m, index: string) => blocks[Number(index)] ?? '')

  return html
}
