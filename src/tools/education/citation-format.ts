/**
 * Citation formatting for APA 7, MLA 9, Chicago (notes-bibliography and
 * author-date), Harvard and IEEE.
 *
 * Everything here is pure: it takes the structured source fields and returns
 * the reference-list entry plus a matching in-text citation.
 *
 * The formatting follows each style's own conventions, so a few fields only
 * appear in some styles (MLA has no place of publication, APA 7 dropped the
 * publisher location, and so on).
 */

/** A piece of a citation; `italic` marks a title that is italicised. */
export interface Segment {
  text: string
  italic?: boolean
}

export type SourceType = 'book' | 'journal' | 'website' | 'news'

export type StyleId = 'apa' | 'mla' | 'chicago-notes' | 'chicago-author' | 'harvard' | 'ieee'

export interface StyleOption {
  id: StyleId
  label: string
  note: string
}

export const CITATION_STYLES: StyleOption[] = [
  { id: 'apa', label: 'APA 7', note: 'Author–date. Sentence case for titles, ampersand before the last author.' },
  { id: 'mla', label: 'MLA 9', note: 'Works-cited style. Title case for titles, "and" before a second author.' },
  { id: 'chicago-notes', label: 'Chicago (notes–bibliography)', note: 'Footnote numbers plus a bibliography entry.' },
  { id: 'chicago-author', label: 'Chicago (author–date)', note: 'Parenthesised author–date citations.' },
  { id: 'harvard', label: 'Harvard', note: 'Author–date. Place of publication included.' },
  { id: 'ieee', label: 'IEEE', note: 'Numbered references. Initials first, "vol."/"no."/"pp." labels.' },
]

export interface SourceData {
  type: SourceType
  authors: string
  title: string
  container: string
  publisher: string
  city: string
  year: string
  month: string
  day: string
  volume: string
  issue: string
  pages: string
  doi: string
  url: string
  edition: string
  translators: string
}

export interface Author {
  first: string
  last: string
}

export interface CitationResult {
  /** The formatted reference-list entry. */
  reference: string
  /** The same entry split into parts so titles can be italicised on screen. */
  referenceSegments: Segment[]
  /** The in-text / footnote citation for the same source. */
  inText: string
  /** Any notes about the style or missing fields. */
  notes: string[]
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const MONTHS_SHORT = [
  'Jan.',
  'Feb.',
  'Mar.',
  'Apr.',
  'May',
  'June',
  'July',
  'Aug.',
  'Sept.',
  'Oct.',
  'Nov.',
  'Dec.',
]

/** Parse one author per line; "Last, First" or "First Last". */
export function parseAuthors(raw: string): Author[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      if (line.includes(',')) {
        const [last, rest] = line.split(',')
        return { last: last.trim(), first: (rest ?? '').trim() }
      }
      const parts = line.split(/\s+/)
      if (parts.length === 1) return { last: parts[0], first: '' }
      const last = parts[parts.length - 1]
      const first = parts.slice(0, -1).join(' ')
      return { last, first }
    })
    .filter((author) => author.last.length > 0)
}

/** "Ada Lovelace" → "A. L." */
export function initials(first: string): string {
  if (!first.trim()) return ''
  return first
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}.`)
    .join(' ')
}

/** "Ada Lovelace" → "Lovelace, A." */
export function inverted(author: Author): string {
  if (!author.first) return author.last
  return `${author.last}, ${initials(author.first)}`
}

function seg(text: string, italic = false): Segment {
  return { text, italic }
}

function joinSegments(segments: Segment[]): string {
  return segments.map((part) => part.text).join('')
}

function monthFull(raw: string): string {
  const value = raw.trim()
  if (!value) return ''
  const byName = MONTHS.find((month) => month.toLowerCase() === value.toLowerCase())
  if (byName) return byName
  const numeric = Number(value)
  if (Number.isFinite(numeric) && numeric >= 1 && numeric <= 12) return MONTHS[numeric - 1]
  return value
}

function monthShort(raw: string): string {
  const value = raw.trim()
  if (!value) return ''
  const byName = MONTHS_SHORT.find((month) => month.toLowerCase() === value.toLowerCase())
  if (byName) return byName
  const numeric = Number(value)
  if (Number.isFinite(numeric) && numeric >= 1 && numeric <= 12) return MONTHS_SHORT[numeric - 1]
  return value
}

function dayNumber(raw: string): string {
  const value = raw.trim()
  if (!value) return ''
  const numeric = Number(value)
  return Number.isFinite(numeric) ? String(numeric) : value
}

/** Normalise the edition into "2nd ed." / "Rev. ed." style text. */
export function editionLabel(raw: string, style: 'apa' | 'mla' | 'chicago' | 'harvard' | 'ieee'): string {
  const value = raw.trim()
  if (!value) return ''
  if (/^\d+(st|nd|rd|th)$/i.test(value)) {
    const suffix = style === 'harvard' ? ' edn.' : ' ed.'
    return `${value} ${suffix}`
  }
  if (/^rev(ised|ized)?\.?$/i.test(value)) {
    const suffix = style === 'harvard' ? ' edn.' : ' ed.'
    return `Rev.${suffix}`
  }
  return value
}

/** Normalise a DOI to its bare form (10.xxxx/yyyy). */
export function normaliseDoi(raw: string): string {
  const value = raw.trim()
  if (!value) return ''
  return value.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '')
}

/** Normalise a URL so it always carries a scheme. */
export function normaliseUrl(raw: string): string {
  const value = raw.trim()
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) return value
  return `https://${value}`
}

/** APA author list: up to 20 names, ampersand before the last. */
function apaAuthors(authors: Author[]): string {
  if (authors.length === 0) return ''
  const names = authors.map(inverted)
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]}, & ${names[1]}`
  if (names.length <= 20) {
    return `${names.slice(0, -1).join(', ')}, & ${names[names.length - 1]}`
  }
  const firstNineteen = names.slice(0, 19).join(', ')
  return `${firstNineteen}, . . . ${names[names.length - 1]}`
}

/** MLA author list: first name inverted, "and" for two, "et al." for three+. */
function mlaAuthors(authors: Author[]): string {
  if (authors.length === 0) return ''
  if (authors.length === 1) {
    const author = authors[0]
    return author.first ? `${author.last}, ${author.first}` : author.last
  }
  if (authors.length === 2) {
    const [first, second] = authors
    const firstText = first.first ? `${first.last}, ${first.first}` : first.last
    const secondText = second.first ? `${second.first} ${second.last}` : second.last
    return `${firstText}, and ${secondText}`
  }
  const lead = authors[0]
  const leadText = lead.first ? `${lead.last}, ${lead.first}` : lead.last
  return `${leadText}, et al.`
}

/** Chicago author list: inverted lead, "and" for two, "et al." for three+. */
function chicagoAuthors(authors: Author[]): string {
  if (authors.length === 0) return ''
  if (authors.length === 1) {
    const author = authors[0]
    return author.first ? `${author.last}, ${author.first}` : author.last
  }
  if (authors.length === 2) {
    const [first, second] = authors
    const firstText = first.first ? `${first.last}, ${first.first}` : first.last
    const secondText = second.first ? `${second.first} ${second.last}` : second.last
    return `${firstText}, and ${secondText}`
  }
  const lead = authors[0]
  const leadText = lead.first ? `${lead.last}, ${lead.first}` : lead.last
  return `${leadText}, et al.`
}

/** Harvard author list: "Last, F." with "and" / "et al." */
function harvardAuthors(authors: Author[]): string {
  if (authors.length === 0) return ''
  const names = authors.map((author) =>
    author.first ? `${author.last}, ${initials(author.first)}` : author.last,
  )
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names[0]} et al.`
}

/** IEEE author list: initials first, "and" before the last of two. */
function ieeeAuthors(authors: Author[]): string {
  if (authors.length === 0) return ''
  const names = authors.map((author) =>
    author.first ? `${initials(author.first)} ${author.last}` : author.last,
  )
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
}

/** The surname used in an in-text citation. */
function inTextName(authors: Author[]): string {
  if (authors.length === 0) return 'Anon.'
  return authors[0].last
}

/** APA parenthesised date, e.g. "(2023, May 5)". */
function apaDate(data: SourceData): string {
  const year = data.year.trim() || 'n.d.'
  const month = monthFull(data.month)
  const day = dayNumber(data.day)
  if (month && day) return `${year}, ${month} ${day}`
  if (month) return `${year}, ${month}`
  if (day) return `${year}, ${day}`
  return year
}

/** A page range with the dash the style prefers. */
function pageRange(pages: string, dash: string): string {
  const value = pages.trim()
  if (!value) return ''
  return value.replace(/\s*[-–—]\s*/g, dash)
}

function doiUrl(doi: string): string {
  const value = normaliseDoi(doi)
  return value ? `https://doi.org/${value}` : ''
}

/** The title in the case the given style expects (we never change the user's words). */
function titleCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|\s|["'([{])([a-z])/g, (_m, prefix: string, letter: string) => prefix + letter.toUpperCase())
}

function sentenceCase(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return trimmed
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}

/**
 * Format one source in the requested style.
 *
 * `referenceNumber` is used by IEEE and Chicago notes to print the leading
 * citation marker; pass 1 for a single reference.
 */
export function formatCitation(
  style: StyleId,
  data: SourceData,
  referenceNumber = 1,
): CitationResult {
  const authors = parseAuthors(data.authors)
  const translators = parseAuthors(data.translators)
  const notes: string[] = []
  const container = data.container.trim()
  const publisher = data.publisher.trim()

  if (data.type === 'website' && container === '') {
    notes.push('Add the website name so the citation can identify its source.')
  }
  if (data.type === 'news' && container === '') {
    notes.push('Add the newspaper name so the citation can identify its source.')
  }
  if (data.type === 'journal' && container === '') {
    notes.push('Add the journal name so the citation can identify its source.')
  }
  if (data.type === 'book' && publisher === '') {
    notes.push('Add the publisher for this source type.')
  }

  switch (style) {
    case 'apa':
      return apaCitation(data, authors, translators, notes)
    case 'mla':
      return mlaCitation(data, authors, translators, notes)
    case 'chicago-notes':
      return chicagoNoteCitation(data, authors, translators, notes, referenceNumber)
    case 'chicago-author':
      return chicagoAuthorDateCitation(data, authors, translators, notes)
    case 'harvard':
      return harvardCitation(data, authors, translators, notes)
    case 'ieee':
      return ieeeCitation(data, authors, translators, notes, referenceNumber)
  }
}

/** APA 7. */
function apaCitation(
  data: SourceData,
  authors: Author[],
  translators: Author[],
  notes: string[],
): CitationResult {
  const segments: Segment[] = []
  const authorText = apaAuthors(authors)
  const dateText = apaDate(data)
  const title = data.title.trim()
  const url = normaliseUrl(data.url)

  if (data.type === 'book') {
    if (authorText) segments.push(seg(`${authorText} `))
    segments.push(seg(`(${dateText}). `))
    segments.push(seg(title, true))
    const edition = editionLabel(data.edition, 'apa')
    if (edition) segments.push(seg(` (${edition})`))
    if (translators.length > 0) {
      const names = translators.map((t) => `${t.last}, ${initials(t.first)}`).join(', ')
      segments.push(seg(` (${names}, Trans.)`))
    }
    segments.push(seg('. '))
    if (data.publisher.trim()) segments.push(seg(`${data.publisher.trim()}.`))
  } else if (data.type === 'journal') {
    if (authorText) segments.push(seg(`${authorText} `))
    segments.push(seg(`(${dateText}). `))
    segments.push(seg(`${sentenceCase(title)}. `))
    segments.push(seg(data.container.trim(), true))
    if (data.volume.trim()) segments.push(seg(`, ${data.volume.trim()}`, true))
    if (data.issue.trim()) segments.push(seg(`(${data.issue.trim()})`))
    if (data.pages.trim()) segments.push(seg(`, ${pageRange(data.pages, '–')}`))
    segments.push(seg('.'))
    const doiLink = doiUrl(data.doi)
    if (doiLink) segments.push(seg(` ${doiLink}`))
    else if (url) segments.push(seg(` ${url}`))
  } else if (data.type === 'website') {
    if (authorText) segments.push(seg(`${authorText} `))
    segments.push(seg(`(${dateText}). `))
    segments.push(seg(`${sentenceCase(title)}. `))
    if (data.container.trim()) segments.push(seg(`${data.container.trim()}. `))
    if (url) segments.push(seg(url))
  } else {
    if (authorText) segments.push(seg(`${authorText} `))
    segments.push(seg(`(${dateText}). `))
    segments.push(seg(`${sentenceCase(title)}. `))
    if (data.container.trim()) segments.push(seg(`${data.container.trim()}, `))
    if (data.pages.trim()) segments.push(seg(`${pageRange(data.pages, '–')}. `))
    else segments.push(seg(''))
    if (url) segments.push(seg(url))
  }

  const name = inTextName(authors)
  let inText: string
  if (authors.length === 0) {
    inText = `(${title ? sentenceCase(title) : 'Anonymous'}, ${dateText})`
  } else if (authors.length === 1) {
    inText = `(${name}, ${dateText})`
  } else if (authors.length === 2) {
    inText = `(${name} & ${authors[1].last}, ${dateText})`
  } else {
    inText = `(${name} et al., ${dateText})`
  }

  if (data.type === 'journal' || data.type === 'website' || data.type === 'news') {
    notes.push('APA 7 does not use the publisher location.')
  }

  return { reference: joinSegments(segments), referenceSegments: segments, inText, notes }
}

/** MLA 9. */
function mlaCitation(
  data: SourceData,
  authors: Author[],
  translators: Author[],
  notes: string[],
): CitationResult {
  const segments: Segment[] = []
  const authorText = mlaAuthors(authors)
  const year = data.year.trim() || 'n.d.'
  const month = monthFull(data.month)
  const day = dayNumber(data.day)
  const title = data.title.trim()
  const url = normaliseUrl(data.url)

  if (authorText) segments.push(seg(`${authorText}. `))

  if (data.type === 'book') {
    segments.push(seg(title, true))
    const edition = editionLabel(data.edition, 'mla')
    if (edition) segments.push(seg(`. ${edition.replace(/\.$/, '')}`))
    segments.push(seg('. '))
    if (translators.length > 0) {
      const names = translators.map((t) => `${t.first} ${t.last}`.trim()).join(', ')
      segments.push(seg(`Translated by ${names}, `))
    }
    if (data.publisher.trim()) segments.push(seg(`${data.publisher.trim()}, `))
    segments.push(seg(`${year}.`))
  } else if (data.type === 'journal') {
    segments.push(seg(`“${title}.” `))
    segments.push(seg(data.container.trim(), true))
    if (data.volume.trim()) segments.push(seg(`, vol. ${data.volume.trim()}`))
    if (data.issue.trim()) segments.push(seg(`, no. ${data.issue.trim()}`))
    segments.push(seg(`, ${year}`))
    if (data.pages.trim()) segments.push(seg(`, pp. ${pageRange(data.pages, '-')}`))
    segments.push(seg('.'))
    const doiLink = doiUrl(data.doi)
    if (doiLink) segments.push(seg(` ${doiLink}.`))
  } else if (data.type === 'website') {
    segments.push(seg(`“${title}.” `))
    if (data.container.trim()) segments.push(seg(`${data.container.trim()}, `))
    if (day && month) segments.push(seg(`${day} ${month} ${year}, `))
    else if (month) segments.push(seg(`${month} ${year}, `))
    else segments.push(seg(`${year}, `))
    if (url) segments.push(seg(`${url}.`))
  } else {
    segments.push(seg(`“${title}.” `))
    if (data.container.trim()) segments.push(seg(`${data.container.trim()}, `))
    if (day && month) segments.push(seg(`${day} ${month} ${year}, `))
    else segments.push(seg(`${year}, `))
    if (data.pages.trim()) segments.push(seg(`p. ${pageRange(data.pages, '-')}. `))
    if (url) segments.push(seg(`${url}.`))
  }

  const name = inTextName(authors)
  const page = data.pages.trim()
  const inText = authors.length === 0 ? `(${title ? titleCase(title) : 'Anon.'})` : `(${name}${page ? ` ${page}` : ''})`

  notes.push('MLA 9 omits the publisher location and the DOI unless it is the only identifier.')
  if (data.type === 'book') {
    notes.push('MLA wants titles in title case — check the wording you typed.')
  }

  return { reference: joinSegments(segments), referenceSegments: segments, inText, notes }
}

/** Chicago notes–bibliography: a footnote and a bibliography entry. */
function chicagoNoteCitation(
  data: SourceData,
  authors: Author[],
  translators: Author[],
  notes: string[],
  referenceNumber: number,
): CitationResult {
  const bibliography: Segment[] = []
  const authorText = chicagoAuthors(authors)
  const year = data.year.trim() || 'n.d.'
  const month = monthFull(data.month)
  const day = dayNumber(data.day)
  const title = data.title.trim()
  const url = normaliseUrl(data.url)
  const city = data.city.trim()

  if (authorText) bibliography.push(seg(`${authorText}. `))

  if (data.type === 'book') {
    bibliography.push(seg(title, true))
    const edition = editionLabel(data.edition, 'chicago')
    if (edition) bibliography.push(seg(`. ${edition.replace(/\.$/, '')}`))
    bibliography.push(seg('. '))
    if (translators.length > 0) {
      const names = translators.map((t) => `${t.first} ${t.last}`.trim()).join(', ')
      bibliography.push(seg(`Translated by ${names}. `))
    }
    if (city) bibliography.push(seg(`${city}: `))
    if (data.publisher.trim()) bibliography.push(seg(`${data.publisher.trim()}, `))
    bibliography.push(seg(`${year}.`))
  } else if (data.type === 'journal') {
    bibliography.push(seg(`“${title}.” `))
    bibliography.push(seg(data.container.trim(), true))
    if (data.volume.trim()) bibliography.push(seg(` ${data.volume.trim()}`))
    if (data.issue.trim()) bibliography.push(seg(`, no. ${data.issue.trim()}`))
    bibliography.push(seg(` (${year})`))
    if (data.pages.trim()) bibliography.push(seg(`: ${pageRange(data.pages, '–')}`))
    bibliography.push(seg('.'))
    const doiLink = doiUrl(data.doi)
    if (doiLink) bibliography.push(seg(` ${doiLink}.`))
  } else if (data.type === 'website') {
    bibliography.push(seg(`“${title}.” `))
    if (data.container.trim()) bibliography.push(seg(`${data.container.trim()}. `))
    if (day && month) bibliography.push(seg(`${month} ${day}, ${year}. `))
    else if (month) bibliography.push(seg(`${month} ${year}. `))
    else bibliography.push(seg(`${year}. `))
    if (url) bibliography.push(seg(`${url}.`))
  } else {
    bibliography.push(seg(`“${title}.” `))
    if (data.container.trim()) bibliography.push(seg(`${data.container.trim()}, `))
    if (day && month) bibliography.push(seg(`${month} ${day}, ${year}. `))
    else bibliography.push(seg(`${year}. `))
    if (url) bibliography.push(seg(`${url}.`))
  }

  // The first (shortened) note.
  const noteSegments: Segment[] = []
  if (data.type === 'book') {
    if (authors.length > 0) {
      const lead = authors[0]
      noteSegments.push(seg(`${lead.first} ${lead.last}, `))
    }
    noteSegments.push(seg(title, true))
    if (city) noteSegments.push(seg(` (${city}: `))
    else noteSegments.push(seg(' ('))
    if (data.publisher.trim()) noteSegments.push(seg(`${data.publisher.trim()}, `))
    noteSegments.push(seg(`${year})`))
    if (data.pages.trim()) noteSegments.push(seg(`, ${pageRange(data.pages, '–')}`))
    noteSegments.push(seg('.'))
  } else {
    if (authors.length > 0) {
      const lead = authors[0]
      noteSegments.push(seg(`${lead.first} ${lead.last}, `))
    }
    noteSegments.push(seg(`“${title},” `))
    if (data.type === 'journal') {
      noteSegments.push(seg(data.container.trim(), true))
      if (data.volume.trim()) noteSegments.push(seg(` ${data.volume.trim()}`))
      if (data.issue.trim()) noteSegments.push(seg(`, no. ${data.issue.trim()}`))
      noteSegments.push(seg(` (${year})`))
      if (data.pages.trim()) noteSegments.push(seg(`: ${pageRange(data.pages, '–')}`))
    } else {
      noteSegments.push(seg(`${data.container.trim()}, `))
      noteSegments.push(seg(`${month} ${day}, ${year}`))
    }
    noteSegments.push(seg('.'))
  }

  const inText = `${referenceNumber}. ${joinSegments(noteSegments)}`

  notes.push('Chicago footnotes are numbered; the bibliography entry repeats the source without a number.')
  return { reference: joinSegments(bibliography), referenceSegments: bibliography, inText, notes }
}

/** Chicago author–date. */
function chicagoAuthorDateCitation(
  data: SourceData,
  authors: Author[],
  translators: Author[],
  notes: string[],
): CitationResult {
  const segments: Segment[] = []
  const authorText = chicagoAuthors(authors)
  const year = data.year.trim() || 'n.d.'
  const month = monthFull(data.month)
  const day = dayNumber(data.day)
  const title = data.title.trim()
  const url = normaliseUrl(data.url)
  const city = data.city.trim()

  if (authorText) segments.push(seg(`${authorText}. `))
  segments.push(seg(`${year}. `))

  if (data.type === 'book') {
    segments.push(seg(title, true))
    const edition = editionLabel(data.edition, 'chicago')
    if (edition) segments.push(seg(`. ${edition.replace(/\.$/, '')}`))
    segments.push(seg('. '))
    if (translators.length > 0) {
      const names = translators.map((t) => `${t.first} ${t.last}`.trim()).join(', ')
      segments.push(seg(`Translated by ${names}. `))
    }
    if (city) segments.push(seg(`${city}: `))
    if (data.publisher.trim()) segments.push(seg(`${data.publisher.trim()}, `))
    segments.push(seg(`${year}.`))
  } else if (data.type === 'journal') {
    segments.push(seg(`“${title}.” `))
    segments.push(seg(data.container.trim(), true))
    if (data.volume.trim()) segments.push(seg(` ${data.volume.trim()}`))
    if (data.issue.trim()) segments.push(seg(`, no. ${data.issue.trim()}`))
    segments.push(seg(` (${year})`))
    if (data.pages.trim()) segments.push(seg(`: ${pageRange(data.pages, '–')}`))
    segments.push(seg('.'))
    const doiLink = doiUrl(data.doi)
    if (doiLink) segments.push(seg(` ${doiLink}.`))
  } else if (data.type === 'website') {
    segments.push(seg(`“${title}.” `))
    if (data.container.trim()) segments.push(seg(`${data.container.trim()}. `))
    if (day && month) segments.push(seg(`${month} ${day}, ${year}. `))
    else segments.push(seg(`${year}. `))
    if (url) segments.push(seg(`${url}.`))
  } else {
    segments.push(seg(`“${title}.” `))
    if (data.container.trim()) segments.push(seg(`${data.container.trim()}, `))
    if (day && month) segments.push(seg(`${month} ${day}, ${year}. `))
    else segments.push(seg(`${year}. `))
    if (url) segments.push(seg(`${url}.`))
  }

  const name = inTextName(authors)
  const page = data.pages.trim()
  let inText: string
  if (authors.length === 0) {
    inText = `(${title ? titleCase(title) : 'Anon.'} ${year})`
  } else if (authors.length === 1) {
    inText = `(${name} ${year}${page ? `, ${page}` : ''})`
  } else if (authors.length === 2) {
    inText = `(${name} and ${authors[1].last} ${year}${page ? `, ${page}` : ''})`
  } else {
    inText = `(${name} et al. ${year}${page ? `, ${page}` : ''})`
  }

  return { reference: joinSegments(segments), referenceSegments: segments, inText, notes }
}

/** Harvard. */
function harvardCitation(
  data: SourceData,
  authors: Author[],
  translators: Author[],
  notes: string[],
): CitationResult {
  const segments: Segment[] = []
  const authorText = harvardAuthors(authors)
  const year = data.year.trim() || 'n.d.'
  const month = monthFull(data.month)
  const day = dayNumber(data.day)
  const title = data.title.trim()
  const url = normaliseUrl(data.url)
  const city = data.city.trim()
  const doi = normaliseDoi(data.doi)

  if (authorText) segments.push(seg(`${authorText} `))
  segments.push(seg(`(${year}) `))

  if (data.type === 'book') {
    segments.push(seg(title, true))
    const edition = editionLabel(data.edition, 'harvard')
    if (edition) segments.push(seg(`. ${edition.replace(/\.$/, '')}`))
    segments.push(seg('. '))
    if (translators.length > 0) {
      const names = translators.map((t) => `${t.first} ${t.last}`.trim()).join(', ')
      segments.push(seg(`Translated by ${names}. `))
    }
    if (city) segments.push(seg(`${city}: `))
    if (data.publisher.trim()) segments.push(seg(`${data.publisher.trim()}.`))
  } else if (data.type === 'journal') {
    segments.push(seg(`‘${title}’, `))
    segments.push(seg(data.container.trim(), true))
    if (data.volume.trim()) segments.push(seg(`, ${data.volume.trim()}`))
    if (data.issue.trim()) segments.push(seg(`(${data.issue.trim()})`))
    if (data.pages.trim()) segments.push(seg(`, pp. ${pageRange(data.pages, '–')}`))
    segments.push(seg('.'))
    if (doi) segments.push(seg(` doi: ${doi}.`))
    else if (url) segments.push(seg(` Available at: ${url}.`))
  } else if (data.type === 'website') {
    segments.push(seg(`${title}. `))
    if (data.container.trim()) segments.push(seg(`${data.container.trim()}. `))
    if (day && month) segments.push(seg(`Available at: ${url} (Accessed: ${day} ${month} ${year}).`))
    else if (url) segments.push(seg(`Available at: ${url}.`))
  } else {
    segments.push(seg(`‘${title}’, `))
    if (data.container.trim()) segments.push(seg(`${data.container.trim()}, `))
    if (day && month) segments.push(seg(`${day} ${month} ${year}. `))
    else segments.push(seg(`${year}. `))
    if (url) segments.push(seg(`Available at: ${url}.`))
  }

  const name = inTextName(authors)
  let inText: string
  if (authors.length === 0) {
    inText = `(${title ? titleCase(title) : 'Anon.'}, ${year})`
  } else if (authors.length === 1) {
    inText = `(${name}, ${year})`
  } else if (authors.length === 2) {
    inText = `(${name} and ${authors[1].last}, ${year})`
  } else {
    inText = `(${name} et al., ${year})`
  }

  notes.push('Harvard includes the place of publication for books and reports.')
  return { reference: joinSegments(segments), referenceSegments: segments, inText, notes }
}

/** IEEE. */
function ieeeCitation(
  data: SourceData,
  authors: Author[],
  translators: Author[],
  notes: string[],
  referenceNumber: number,
): CitationResult {
  const segments: Segment[] = []
  const authorText = ieeeAuthors(authors)
  const year = data.year.trim() || 'n.d.'
  const month = monthShort(data.month)
  const day = dayNumber(data.day)
  const title = data.title.trim()
  const url = normaliseUrl(data.url)
  const city = data.city.trim()
  const doi = normaliseDoi(data.doi)

  if (authorText) segments.push(seg(`${authorText}, `))

  if (data.type === 'book') {
    segments.push(seg(title, true))
    const edition = editionLabel(data.edition, 'ieee')
    if (edition) segments.push(seg(`, ${edition.replace(/\.$/, '')}`))
    segments.push(seg('. '))
    if (translators.length > 0) {
      const names = translators.map((t) => `${t.first} ${t.last}`.trim()).join(', ')
      segments.push(seg(`trans. ${names}, `))
    }
    if (city) segments.push(seg(`${city}: `))
    if (data.publisher.trim()) segments.push(seg(`${data.publisher.trim()}, `))
    segments.push(seg(`${year}.`))
  } else if (data.type === 'journal') {
    segments.push(seg(`“${title},” `))
    segments.push(seg(data.container.trim(), true))
    if (data.volume.trim()) segments.push(seg(`, vol. ${data.volume.trim()}`))
    if (data.issue.trim()) segments.push(seg(`, no. ${data.issue.trim()}`))
    if (data.pages.trim()) segments.push(seg(`, pp. ${pageRange(data.pages, '-')}`))
    segments.push(seg(`, ${year}.`))
    if (doi) segments.push(seg(` doi: ${doi}.`))
  } else if (data.type === 'website') {
    segments.push(seg(`“${title},” `))
    if (data.container.trim()) segments.push(seg(`${data.container.trim()}, `))
    segments.push(seg(`${month} ${day}, ${year}.`))
    if (url) segments.push(seg(` [Online]. Available: ${url}`))
  } else {
    segments.push(seg(`“${title},” `))
    if (data.container.trim()) segments.push(seg(`${data.container.trim()}, `))
    segments.push(seg(`${month} ${day}, ${year}.`))
    if (url) segments.push(seg(` [Online]. Available: ${url}`))
  }

  const inText = `[${referenceNumber}]`

  notes.push('IEEE references are numbered in order of appearance in the text.')
  return { reference: joinSegments(segments), referenceSegments: segments, inText, notes }
}
