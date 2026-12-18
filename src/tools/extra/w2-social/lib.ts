/**
 * Pure helpers for the wave-two social tools.
 *
 * Nothing in this file touches React or the DOM, so every calculation —
 * character counts, growth projections, hashtag de-duplication and voice
 * scoring — can be unit-tested on its own.
 *
 * The copy builders here work from templates. They assemble wording from
 * patterns, they do not write original content, and the UI says so.
 */

import { analyseReadability, splitSentences, splitWords } from '@/utils/text'

/* -------------------------------------------------------------------------- */
/*  Platform limits and character counting                                     */
/* -------------------------------------------------------------------------- */

export interface PlatformLimit {
  id: string
  label: string
  limit: number
  note: string
}

/** The character ceilings these tools check against. */
export const PLATFORM_LIMITS: PlatformLimit[] = [
  { id: 'x', label: 'X post', limit: 280, note: 'Every link counts as 23 characters.' },
  { id: 'instagram', label: 'Instagram caption', limit: 2200, note: 'Up to 30 hashtags are allowed.' },
  { id: 'linkedin', label: 'LinkedIn post', limit: 3000, note: 'Roughly 200–210 words.' },
  { id: 'tiktok', label: 'TikTok caption', limit: 2200, note: 'Counts towards the video description.' },
  { id: 'youtube', label: 'YouTube description', limit: 5000, note: 'Only the first 100 characters show in search.' },
  { id: 'facebook', label: 'Facebook post', limit: 63206, note: 'Long-form posts are fine.' },
  { id: 'bluesky', label: 'Bluesky post', limit: 300, note: 'Same 300-character rule as X.' },
]

/** Look up a platform by id, falling back to the first entry. */
export function platformLimit(id: string): PlatformLimit {
  return PLATFORM_LIMITS.find((platform) => platform.id === id) ?? PLATFORM_LIMITS[0]
}

/** Plain character count — spaces and line breaks included. */
export function countCharacters(text: string): number {
  return text.length
}

/**
 * Count the characters a post really consumes.
 *
 * On X every link is charged a flat 23 characters, so a long URL can push a
 * post past the limit even though it looks short.
 */
export function countPostCharacters(text: string, platformId: string): number {
  if (platformId !== 'x') return text.length
  return text.replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length
}

/** Clamp a number into a range. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Capitalise the first character of a string. */
export function capitalise(text: string): string {
  return text.length === 0 ? text : text.charAt(0).toUpperCase() + text.slice(1)
}

/** Turn a phrase into a lowercase, hyphen-free slug suitable for a hashtag. */
export function tagSlug(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
}

/* -------------------------------------------------------------------------- */
/*  Hooks                                                                       */
/* -------------------------------------------------------------------------- */

export type HookType = 'question' | 'bold-claim' | 'statistic' | 'story' | 'contrarian'

export const HOOK_TYPES: { id: HookType; label: string; hint: string }[] = [
  { id: 'question', label: 'Question', hint: 'Opens a loop the reader wants closed.' },
  { id: 'bold-claim', label: 'Bold claim', hint: 'States something arguable up front.' },
  { id: 'statistic', label: 'Statistic', hint: 'Leads with a number you supply.' },
  { id: 'story', label: 'Story', hint: 'Opens with a moment in time.' },
  { id: 'contrarian', label: 'Contrarian', hint: 'Pushes back on the usual advice.' },
]

export type PostFormat = 'linkedin' | 'x' | 'instagram' | 'thread' | 'video'

export const POST_FORMATS: { id: PostFormat; label: string; hookTarget: number; note: string }[] = [
  { id: 'linkedin', label: 'LinkedIn post', hookTarget: 150, note: 'Mobile shows roughly the first 140 characters.' },
  { id: 'x', label: 'X post', hookTarget: 140, note: 'The feed truncates around 140 characters.' },
  { id: 'instagram', label: 'Instagram caption', hookTarget: 125, note: 'Only the first line shows before “more”.' },
  { id: 'thread', label: 'Thread opener', hookTarget: 140, note: 'Every post in the thread holds 280 characters.' },
  { id: 'video', label: 'Short video', hookTarget: 60, note: 'On-screen text is read in about two seconds.' },
]

/** Look up a post format by id. */
export function postFormat(id: string): (typeof POST_FORMATS)[number] {
  return POST_FORMATS.find((format) => format.id === id) ?? POST_FORMATS[0]
}

const HOOK_TEMPLATES: Record<HookType, string[]> = {
  question: [
    'Why does {topic} keep coming up?',
    'What would change if you actually understood {topic}?',
    'Is {topic} working for you — or only for the people selling it?',
    'What is the part of {topic} nobody explains?',
  ],
  'bold-claim': [
    '{topic} is not a nice-to-have. It decides everything.',
    'Most teams get {topic} wrong, and it costs them a whole quarter.',
    'Nobody builds a reputation on {topic}. They build it on the result.',
    '{topic} is a system, not a trick.',
  ],
  statistic: [
    '{detail}% of people say {topic} is their biggest blocker.',
    'Only {detail} out of 100 teams get {topic} right.',
    'In {detail} of 100 attempts, {topic} fails.',
    '{detail}% of the time, {topic} works exactly as advertised.',
  ],
  story: [
    'Last month I thought {topic} was a waste of time. I was wrong.',
    'We shipped {topic} on a Friday. By Monday three people had asked about it.',
    'A year ago nobody on the team knew what {topic} meant. Now it runs the week.',
    'The first time we tried {topic}, it failed. The second time it did not.',
  ],
  contrarian: [
    'Most advice about {topic} is wrong.',
    'Stop doing {topic} the way everyone else does.',
    'Unpopular opinion: {topic} is the least of your problems.',
    'You do not have a {topic} problem. You have a prioritisation problem.',
  ],
}

/**
 * Build hook candidates from the templates.
 *
 * `detail` fills the statistic slot — when it is empty the number is left as
 * an obvious placeholder instead of being invented.
 */
export function buildHooks(type: HookType, topic: string, detail: string, count: number): string[] {
  const templates = HOOK_TEMPLATES[type]
  const trimmedTopic = topic.trim()
  if (trimmedTopic === '' || templates.length === 0) return []

  const detailValue = detail.trim() === '' ? '[your number]' : detail.trim()
  const wanted = clamp(Math.round(count), 1, templates.length)

  // Rotate the starting point using the topic so the same topic does not
  // always return the same first line, but the result stays deterministic.
  const offset = trimmedTopic.length % templates.length

  const hooks: string[] = []
  for (let index = 0; index < wanted; index += 1) {
    const template = templates[(index + offset) % templates.length]
    hooks.push(
      template
        .replace(/\{topic\}/g, capitalise(trimmedTopic))
        .replace(/\{detail\}/g, detailValue),
    )
  }
  return hooks
}

/* -------------------------------------------------------------------------- */
/*  Calls to action                                                             */
/* -------------------------------------------------------------------------- */

export type CtaGoal = 'comment' | 'share' | 'click' | 'follow' | 'buy'

export const CTA_GOALS: { id: CtaGoal; label: string; hint: string }[] = [
  { id: 'comment', label: 'Get comments', hint: 'Asks a question the reader can answer.' },
  { id: 'share', label: 'Get shares', hint: 'Asks for a send to someone else.' },
  { id: 'click', label: 'Get clicks', hint: 'Points at a link, bio or comment.' },
  { id: 'follow', label: 'Get follows', hint: 'Promises a reason to come back.' },
  { id: 'buy', label: 'Get sales', hint: 'Points at a product or offer.' },
]

export type CtaTone = 'direct' | 'friendly' | 'playful' | 'urgent' | 'soft'

export const CTA_TONES: { id: CtaTone; label: string }[] = [
  { id: 'direct', label: 'Direct' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'playful', label: 'Playful' },
  { id: 'urgent', label: 'Urgent' },
  { id: 'soft', label: 'Soft' },
]

const CTA_TEMPLATES: Record<CtaGoal, string[]> = {
  comment: [
    'What is your take on {topic}? Put it in the comments.',
    'Which part of {topic} do you disagree with most? Tell me below.',
    'Tell me the one thing you would change about {topic}. Comments are open.',
    'Has {topic} ever backfired on you? I want to hear it.',
  ],
  share: [
    'Worth sending to the one person who needs this about {topic}.',
    'If this helped with {topic}, send it on.',
    'Tag someone who always argues with you about {topic}.',
    'Know someone who should read this about {topic}? Share it.',
  ],
  click: [
    'The full breakdown of {topic} is in the link.',
    'Read the step-by-step version of {topic} — link in bio.',
    'Everything I know about {topic} is in the guide. Link in the comments.',
    'The short version is here, the long version of {topic} is at the link.',
  ],
  follow: [
    'Follow for more on {topic}, every week.',
    'If you want more {topic} like this, follow along.',
    'New posts on {topic} every Tuesday — follow to keep up.',
    'Follow and you will not miss the next one about {topic}.',
  ],
  buy: [
    'Ready to start? The starter kit is linked below.',
    'Get {topic} set up properly — link in bio.',
    'If you want the pro version of {topic}, it is in the shop.',
    'The thing that made {topic} work for us is linked below.',
  ],
}

const CTA_TONE_FRAMES: Record<CtaTone, { lead: string; sign: string }> = {
  direct: { lead: '', sign: '' },
  friendly: { lead: 'Quick one — ', sign: ' (no wrong answers!)' },
  playful: { lead: 'Be honest — ', sign: ' I can take it.' },
  urgent: { lead: 'Before you scroll past — ', sign: '' },
  soft: { lead: 'If you have a moment — ', sign: ' Only if you feel like it.' },
}

/** Build calls to action for a goal and a tone. */
export function buildCtas(goal: CtaGoal, tone: CtaTone, topic: string): string[] {
  const templates = CTA_TEMPLATES[goal]
  const trimmedTopic = topic.trim()
  if (trimmedTopic === '' || templates.length === 0) return []

  const frame = CTA_TONE_FRAMES[tone]
  const subject = capitalise(trimmedTopic)

  return templates.map((template) => {
    const body = template.replace(/\{topic\}/g, subject)
    return `${frame.lead}${body}${frame.sign}`
  })
}

/* -------------------------------------------------------------------------- */
/*  Hashtags                                                                    */
/* -------------------------------------------------------------------------- */

export type HashtagKind = 'broad' | 'niche' | 'brand'

export const HASHTAG_KIND_LABELS: Record<HashtagKind, string> = {
  broad: 'Broad reach',
  niche: 'Niche',
  brand: 'Brand',
}

export interface HashtagCandidate {
  tag: string
  kind: HashtagKind
}

/** Strip the hash, lowercase and remove anything that cannot live in a tag. */
export function normalizeHashtag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_]/gu, '')
}

/** Remove duplicate tags, keeping the first occurrence of each. */
export function dedupeHashtags(candidates: HashtagCandidate[]): HashtagCandidate[] {
  const seen = new Set<string>()
  const result: HashtagCandidate[] = []

  for (const candidate of candidates) {
    const key = normalizeHashtag(candidate.tag)
    if (key === '') continue
    if (seen.has(key)) continue
    seen.add(key)
    result.push({ tag: `#${key}`, kind: candidate.kind })
  }

  return result
}

/** Group tags by their kind. */
export function groupHashtags(candidates: HashtagCandidate[]): Record<HashtagKind, string[]> {
  const groups: Record<HashtagKind, string[]> = { broad: [], niche: [], brand: [] }
  for (const candidate of candidates) {
    groups[candidate.kind].push(candidate.tag)
  }
  return groups
}

/** Split a total tag count into broad-reach and niche tags. */
export function splitHashtagMix(total: number, reachShare: number): { broad: number; niche: number } {
  const safeTotal = Math.max(0, Math.round(total))
  const share = clamp(reachShare, 0, 100) / 100
  const broad = Math.round(safeTotal * share)
  return { broad, niche: safeTotal - broad }
}

export interface HashtagGuard {
  platform: PlatformLimit
  count: number
  used: number
  remaining: number
  fits: boolean
  maxTags?: number
  overTagLimit: boolean
}

/**
 * The character-count guard: does the hashtag block still fit the platform?
 *
 * On Instagram there is also a separate limit of 30 tags per post, so both
 * rules are reported.
 */
export function hashtagGuard(tags: string[], platformId: string): HashtagGuard {
  const platform = platformLimit(platformId)
  const joined = tags.join(' ')
  const used = countPostCharacters(joined, platform.id)
  const maxTags = platform.id === 'instagram' ? 30 : undefined
  const overTagLimit = maxTags !== undefined && tags.length > maxTags

  return {
    platform,
    count: tags.length,
    used,
    remaining: platform.limit - used,
    fits: used <= platform.limit && !overTagLimit,
    maxTags,
    overTagLimit,
  }
}

const BROAD_TAG_POOL = [
  'tips',
  'howto',
  'explained',
  'guide',
  'beginners',
  'diy',
  'learnontiktok',
  'fyp',
  'viral',
  'trending',
  'musthave',
  'newbie',
  'dayinthelife',
  'simplify',
]

const NICHE_SUFFIXES = ['tips', 'guide', '101', 'forbeginners', 'community']

export interface HashtagMixInput {
  topic: string
  keywords: string[]
  brand: string
  broadCount: number
  nicheCount: number
  brandCount: number
}

export interface HashtagMix {
  groups: Record<HashtagKind, string[]>
  all: string[]
  duplicatesRemoved: number
  generated: number
}

/**
 * Build a hashtag mix from a topic.
 *
 * The tags are generated from patterns — there is no trend data available
 * offline — so the UI must present them as starting points, not as what is
 * currently popular.
 */
export function buildHashtagMix(input: HashtagMixInput): HashtagMix {
  const topicSlug = tagSlug(input.topic)
  const raw: HashtagCandidate[] = []

  const broadCount = clamp(Math.round(input.broadCount), 0, BROAD_TAG_POOL.length)
  const offset = topicSlug.length % BROAD_TAG_POOL.length
  for (let index = 0; index < broadCount; index += 1) {
    raw.push({ tag: `#${BROAD_TAG_POOL[(index + offset) % BROAD_TAG_POOL.length]}`, kind: 'broad' })
  }

  const nicheCount = clamp(Math.round(input.nicheCount), 0, NICHE_SUFFIXES.length + input.keywords.length + 1)
  const nicheTags: string[] = []

  // Keywords come first — the user chose them, so they matter most.
  for (const keyword of input.keywords) {
    if (nicheTags.length >= nicheCount) break
    const slug = tagSlug(keyword)
    if (slug === '') continue
    nicheTags.push(`#${slug}`)
  }
  if (topicSlug !== '' && nicheTags.length < nicheCount) {
    nicheTags.push(`#${topicSlug}`)
  }
  for (const suffix of NICHE_SUFFIXES) {
    if (nicheTags.length >= nicheCount) break
    if (topicSlug === '') break
    nicheTags.push(`#${topicSlug}${suffix}`)
  }
  for (const tag of nicheTags.slice(0, nicheCount)) {
    raw.push({ tag, kind: 'niche' })
  }

  const brandSlug = tagSlug(input.brand)
  const brandCount = clamp(Math.round(input.brandCount), 0, 2)
  if (brandSlug !== '' && brandCount > 0) {
    raw.push({ tag: `#${brandSlug}`, kind: 'brand' })
    if (brandCount > 1) raw.push({ tag: `#${brandSlug}community`, kind: 'brand' })
  }

  const deduped = dedupeHashtags(raw)

  return {
    groups: groupHashtags(deduped),
    all: deduped.map((candidate) => candidate.tag),
    duplicatesRemoved: raw.length - deduped.length,
    generated: deduped.length,
  }
}

/* -------------------------------------------------------------------------- */
/*  Content calendar                                                            */
/* -------------------------------------------------------------------------- */

export type Cadence = 'daily' | 'weekdays' | 'three-per-week' | 'twice-per-week' | 'weekly'

export const CADENCES: { id: Cadence; label: string; postsPerWeek: number }[] = [
  { id: 'daily', label: 'Every day (7 a week)', postsPerWeek: 7 },
  { id: 'weekdays', label: 'Weekdays (5 a week)', postsPerWeek: 5 },
  { id: 'three-per-week', label: 'Three a week', postsPerWeek: 3 },
  { id: 'twice-per-week', label: 'Twice a week', postsPerWeek: 2 },
  { id: 'weekly', label: 'Once a week', postsPerWeek: 1 },
]

/** Look up a cadence by id. */
export function cadence(id: string): (typeof CADENCES)[number] {
  return CADENCES.find((entry) => entry.id === id) ?? CADENCES[2]
}

export const CALENDAR_FORMATS = [
  'Text post',
  'Image',
  'Carousel',
  'Short video',
  'Long video',
  'Document',
  'Poll',
  'Link',
]

/** Formats each platform tends to reward. */
const PREFERRED_FORMATS: Record<string, string[]> = {
  instagram: ['Image', 'Carousel', 'Short video'],
  linkedin: ['Text post', 'Document', 'Poll', 'Image'],
  x: ['Text post', 'Poll', 'Image'],
  tiktok: ['Short video'],
  youtube: ['Long video', 'Short video', 'Image'],
  facebook: ['Text post', 'Image', 'Link', 'Long video'],
}

/** Formats that read badly on a given platform. */
const DISCOURAGED_FORMATS: Record<string, string[]> = {
  tiktok: ['Text post', 'Document', 'Carousel'],
  youtube: ['Text post', 'Poll', 'Document'],
  instagram: ['Document'],
  linkedin: ['Short video'],
}

export type FitRating = 'good' | 'ok' | 'poor'

export interface PlatformFit {
  rating: FitRating
  note: string
}

/** Judge how well a format suits a platform. */
export function platformFit(format: string, platformId: string): PlatformFit {
  const preferred = PREFERRED_FORMATS[platformId] ?? []
  const discouraged = DISCOURAGED_FORMATS[platformId] ?? []

  if (preferred.includes(format)) {
    return { rating: 'good', note: `${format} is a native fit for this platform.` }
  }
  if (discouraged.includes(format)) {
    return { rating: 'poor', note: `${format} usually underperforms here.` }
  }
  return { rating: 'ok', note: `${format} works, but ${preferred[0] ?? 'another format'} performs better here.` }
}

export interface CalendarSlot {
  week: number
  position: number
  day: string
  date: string
  pillar: string
  format: string
  platform: string
  theme: string
  fit: FitRating
  fitNote: string
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export interface CalendarInput {
  startDate: string
  weeks: number
  postsPerWeek: number
  pillars: string[]
  platform: string
  formats: string[]
  topic: string
}

/** Build a week-by-week posting calendar. */
export function buildContentCalendar(input: CalendarInput): CalendarSlot[] {
  const weeks = clamp(Math.round(input.weeks), 1, 26)
  const postsPerWeek = clamp(Math.round(input.postsPerWeek), 1, 7)
  const pillars = input.pillars.filter((pillar) => pillar.trim() !== '')
  const formats = input.formats.filter((format) => format.trim() !== '')
  const pillarList = pillars.length > 0 ? pillars : ['General']
  const formatList = formats.length > 0 ? formats : CALENDAR_FORMATS

  const start = new Date(`${input.startDate}T00:00:00`)
  const startValid = Number.isNaN(start.getTime())

  const slots: CalendarSlot[] = []

  for (let week = 1; week <= weeks; week += 1) {
    for (let position = 0; position < postsPerWeek; position += 1) {
      const dayIndex = Math.min(6, Math.floor((position * 7) / postsPerWeek))
      const pillar = pillarList[(week - 1 + position) % pillarList.length]
      const format = formatList[(week - 1 + position) % formatList.length]
      const fit = platformFit(format, input.platform)

      let date = `Week ${week}`
      if (!startValid) {
        const day = new Date(start)
        day.setDate(day.getDate() + (week - 1) * 7 + dayIndex)
        // Format from local parts so the date never shifts across a timezone.
        const year = day.getFullYear()
        const month = String(day.getMonth() + 1).padStart(2, '0')
        const dateOfMonth = String(day.getDate()).padStart(2, '0')
        date = `${year}-${month}-${dateOfMonth}`
      }

      const subject = input.topic.trim() === '' ? 'the topic' : input.topic.trim()

      slots.push({
        week,
        position: position + 1,
        day: DAY_NAMES[dayIndex],
        date,
        pillar,
        format,
        platform: input.platform,
        theme: `${pillar} — ${format.toLowerCase()} piece on ${subject}`,
        fit: fit.rating,
        fitNote: fit.note,
      })
    }
  }

  return slots
}

/* -------------------------------------------------------------------------- */
/*  LinkedIn post                                                               */
/* -------------------------------------------------------------------------- */

export type PostTone = 'conversational' | 'authoritative' | 'storytelling' | 'contrarian' | 'instructional'

export const POST_TONES: { id: PostTone; label: string }[] = [
  { id: 'conversational', label: 'Conversational' },
  { id: 'authoritative', label: 'Authoritative' },
  { id: 'storytelling', label: 'Storytelling' },
  { id: 'contrarian', label: 'Contrarian' },
  { id: 'instructional', label: 'Instructional' },
]

const LINKEDIN_HOOKS: Record<PostTone, string[]> = {
  conversational: [
    'I spent a year getting {topic} wrong. Here is what finally worked.',
    'Nobody asked me about {topic}, so I wrote down what I know.',
    'Something about {topic} changed for me recently, and it was not a big change.',
  ],
  authoritative: [
    '{topic}: the short version most teams never get.',
    'If you only read one thing about {topic}, read this.',
    'There is a right way to do {topic}. It is simpler than people think.',
  ],
  storytelling: [
    'Three years ago, {topic} nearly broke us. Today it runs the week.',
    'The week {topic} finally clicked, nobody made a big announcement.',
    'We almost gave up on {topic}. One small change turned it around.',
  ],
  contrarian: [
    'Hot take: {topic} is not the problem you think it is.',
    'Most teams do {topic} backwards, and it still works for a while.',
    'The popular advice about {topic} does more harm than good.',
  ],
  instructional: [
    'Here is how to get {topic} right in three steps.',
    'A checklist for {topic} that actually survives a busy week.',
    'Save this: the process we use for {topic}.',
  ],
}

const LINKEDIN_TAKEAWAYS: Record<PostTone, string[]> = {
  conversational: [
    'The takeaway: {topic} is a habit, not a heroic effort.',
    'If you take one thing from this: {topic} gets easier when it is smaller.',
  ],
  authoritative: [
    'The takeaway: {topic} rewards the boring, repeatable version.',
    'The takeaway: measure {topic} once a week and everything else follows.',
  ],
  storytelling: [
    'The takeaway: {topic} changed when we stopped treating it as urgent.',
    'The takeaway: nobody noticed the day we fixed {topic}. That was the point.',
  ],
  contrarian: [
    'The takeaway: {topic} is usually a symptom wearing a disguise.',
    'The takeaway: fix the system around {topic}, not the {topic} itself.',
  ],
  instructional: [
    'The takeaway: three steps, and the first one is the one that matters.',
    'The takeaway: do step one on Monday and the rest takes care of itself.',
  ],
}

export interface LinkedInPostInput {
  topic: string
  tone: PostTone
  keyPoints: string[]
  hashtags: string[]
  limit: number
}

export interface LinkedInPost {
  hook: string
  body: string
  takeaway: string
  hashtags: string[]
  full: string
  characters: number
  limit: number
  fits: boolean
  overBy: number
  trimmed: boolean
  droppedHashtags: boolean
}

/** Cut a text down to a limit on a word boundary. */
export function fitToLimit(text: string, limit: number): { text: string; trimmed: boolean } {
  if (text.length <= limit) return { text, trimmed: false }
  if (limit <= 0) return { text: '', trimmed: text.length > 0 }
  // Reserve one character for the ellipsis so the result never exceeds the limit.
  const slice = text.slice(0, limit - 1)
  const lastSpace = slice.lastIndexOf(' ')
  const cut = lastSpace > (limit - 1) * 0.6 ? slice.slice(0, lastSpace) : slice
  return { text: `${cut.trimEnd()}…`, trimmed: true }
}

/** Assemble a LinkedIn post from the topic, tone and key points. */
export function buildLinkedinPost(input: LinkedInPostInput): LinkedInPost {
  const topic = input.topic.trim()
  if (topic === '') {
    return {
      hook: '',
      body: '',
      takeaway: '',
      hashtags: [],
      full: '',
      characters: 0,
      limit: input.limit,
      fits: false,
      overBy: 0,
      trimmed: false,
      droppedHashtags: false,
    }
  }

  const hooks = LINKEDIN_HOOKS[input.tone]
  const takeaways = LINKEDIN_TAKEAWAYS[input.tone]
  const offset = topic.length % hooks.length

  const hook = hooks[offset]
    .replace(/\{topic\}/g, capitalise(topic))
    .replace(/\{Topic\}/g, capitalise(topic))

  const points = input.keyPoints
    .map((point) => point.trim())
    .filter((point) => point !== '')
    .slice(0, 8)

  const bodyLines = [`Here is what I have learned about ${topic}:`]
  for (const point of points) bodyLines.push(`• ${point}`)

  const takeaway = takeaways[offset % takeaways.length].replace(/\{topic\}/g, topic)

  const hashtags = dedupeHashtags(
    input.hashtags
      .map((tag) => tag.trim())
      .filter((tag) => tag !== '')
      .map((tag) => ({ tag, kind: 'niche' as HashtagKind })),
  ).map((candidate) => candidate.tag)

  const limit = Math.max(1, Math.round(input.limit))
  const hashtagBlock = (tags: string[]) => (tags.length > 0 ? `\n\n${tags.join(' ')}` : '')

  // The hook and the takeaway are fixed; the body absorbs whatever budget is left.
  let usableHashtags = hashtags
  let fixedLength = hook.length + 2 + takeaway.length + 2 + hashtagBlock(usableHashtags).length
  let bodyBudget = limit - fixedLength
  let trimmed = false
  let droppedHashtags = false

  // Hashtags go first when there is no room left for the body.
  if (bodyBudget < 40 && usableHashtags.length > 0) {
    usableHashtags = []
    droppedHashtags = true
    trimmed = true
    fixedLength = hook.length + 2 + takeaway.length + 2
    bodyBudget = limit - fixedLength
  }

  const bodyFull = bodyLines.join('\n')
  let body = bodyFull
  if (bodyFull.length > Math.max(1, bodyBudget)) {
    const budget = Math.max(1, bodyBudget)
    const intro = bodyLines[0]
    const bullets = bodyLines.slice(1)

    // Keep the intro and add whole bullet lines while they still fit.
    const kept = [intro]
    for (const bullet of bullets) {
      const candidate = [...kept, bullet].join('\n')
      if (candidate.length > budget) break
      kept.push(bullet)
    }

    if (kept.length === 1 && bullets.length > 0) {
      // Not even one bullet fits with the intro — drop the intro instead.
      const bulletsOnly: string[] = []
      for (const bullet of bullets) {
        const candidate = [...bulletsOnly, bullet].join('\n')
        if (candidate.length > budget) break
        bulletsOnly.push(bullet)
      }
      body = bulletsOnly.length > 0 ? bulletsOnly.join('\n') : fitToLimit(bullets[0], budget).text
    } else {
      body = kept.join('\n')
    }

    if (body.length > budget) {
      body = fitToLimit(body, budget).text
    }
    trimmed = true
  }

  const full = [hook, body, takeaway].join('\n\n') + hashtagBlock(usableHashtags)

  return {
    hook,
    body,
    takeaway,
    hashtags: usableHashtags,
    full,
    characters: full.length,
    limit,
    fits: full.length <= limit,
    overBy: Math.max(0, full.length - limit),
    trimmed,
    droppedHashtags,
  }
}

/* -------------------------------------------------------------------------- */
/*  Thread outline                                                               */
/* -------------------------------------------------------------------------- */

export const THREAD_ANGLES = [
  'The problem',
  'Why it happens',
  'The mistake everyone makes',
  'What good looks like',
  'The fix',
  'Proof it works',
  'The objection',
  'How to start',
  'The recap',
]

export interface ThreadPost {
  index: number
  angle: string
  lengthTarget: number
  preview: string
  characters: number
}

export interface ThreadOutlineInput {
  topic: string
  posts: number
  points: string[]
  limit: number
}

/** Turn a topic into a numbered thread outline. */
export function buildThreadOutline(input: ThreadOutlineInput): ThreadPost[] {
  const topic = input.topic.trim()
  if (topic === '') return []

  const posts = clamp(Math.round(input.posts), 1, 20)
  const points = input.points.map((point) => point.trim()).filter((point) => point !== '')
  const limit = Math.max(20, Math.round(input.limit))
  const overhead = 4 // "1/9 " style numbering
  const lengthTarget = Math.max(20, limit - overhead)

  const outline: ThreadPost[] = []

  for (let index = 0; index < posts; index += 1) {
    const angle = THREAD_ANGLES[index % THREAD_ANGLES.length]
    const point = points.length > 0 ? points[index % points.length] : ''
    const prefix = `${index + 1}/${posts} `
    const body = point === '' ? `On ${topic}: ${angle.toLowerCase()}.` : `${angle}: ${point}`
    const fitted = fitToLimit(`${prefix}${body}`, lengthTarget + overhead)

    outline.push({
      index: index + 1,
      angle,
      lengthTarget,
      preview: fitted.text,
      characters: fitted.text.length,
    })
  }

  return outline
}

/* -------------------------------------------------------------------------- */
/*  Community names                                                             */
/* -------------------------------------------------------------------------- */

/** Words platforms reserve or block for community names. */
export const RESERVED_WORDS = [
  'admin',
  'about',
  'api',
  'blog',
  'careers',
  'contact',
  'group',
  'help',
  'jobs',
  'legal',
  'login',
  'mail',
  'moderator',
  'news',
  'newsletter',
  'null',
  'official',
  'press',
  'privacy',
  'register',
  'root',
  'sales',
  'signin',
  'staff',
  'support',
  'system',
  'team',
  'terms',
  'undefined',
  'username',
]

export interface NameCandidate {
  name: string
  length: number
  withinLimit: boolean
  reserved: boolean
  reservedWord: string | null
  description: string
}

export interface NameInput {
  words: string[]
  count: number
  maxLength: number
  topic: string
}

const NAME_PATTERNS = [
  (a: string, b: string) => `${a} ${b}`,
  (a: string, b: string) => `The ${a} ${b}`,
  (a: string, b: string) => `${a} ${b} Collective`,
  (a: string, b: string) => `${a} ${b} Circle`,
  (a: string, b: string) => `${a} & ${b}`,
  // The last three hang a noun off a single strong word, so the second word
  // is deliberately left out.
  (a: string, _b: string) => `${a} Guild`,
  (a: string, _b: string) => `${a} Hub`,
  (a: string, _b: string) => `${a} Society`,
]

/** Find a reserved word inside a candidate name. */
export function findReservedWord(name: string): string | null {
  const tokens = name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token !== '')

  for (const token of tokens) {
    if (RESERVED_WORDS.includes(token)) return token
  }
  return null
}

/** Generate community name candidates from the user's own words. */
export function buildCommunityNames(input: NameInput): NameCandidate[] {
  const words = input.words
    .map((word) => word.trim())
    .filter((word) => word !== '')
    .slice(0, 12)

  if (words.length === 0) return []

  const wanted = clamp(Math.round(input.count), 1, 40)
  const maxLength = Math.max(6, Math.round(input.maxLength))
  const subject = input.topic.trim() === '' ? 'the topic' : input.topic.trim()

  const seen = new Set<string>()
  const candidates: NameCandidate[] = []

  for (let index = 0; candidates.length < wanted && index < wanted * 4; index += 1) {
    const a = words[index % words.length]
    const b = words[(index + 1 + Math.floor(index / words.length)) % words.length]
    const pattern = NAME_PATTERNS[index % NAME_PATTERNS.length]
    const name = pattern(a, b)

    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    const reservedWord = findReservedWord(name)
    candidates.push({
      name,
      length: name.length,
      withinLimit: name.length <= maxLength,
      reserved: reservedWord !== null,
      reservedWord,
      description: `A community for people focused on ${subject}.`,
    })
  }

  return candidates
}

/* -------------------------------------------------------------------------- */
/*  Follower growth                                                             */
/* -------------------------------------------------------------------------- */

export interface GrowthWeek {
  week: number
  followers: number
  weeklyGain: number
  cumulativeGain: number
}

export interface GrowthInput {
  start: number
  weeklyRatePercent: number
  weeks: number
}

/** Project follower growth with weekly compounding. */
export function projectFollowerGrowth(input: GrowthInput): GrowthWeek[] {
  const start = Math.max(0, input.start)
  const rate = input.weeklyRatePercent / 100
  const weeks = clamp(Math.round(input.weeks), 0, 520)

  const rows: GrowthWeek[] = []
  let current = start

  for (let week = 1; week <= weeks; week += 1) {
    const gain = current * rate
    current = current + gain
    rows.push({
      week,
      followers: Math.round(current),
      weeklyGain: Math.round(gain),
      cumulativeGain: Math.round(current - start),
    })
  }

  return rows
}

/** How many weeks of growth are needed to reach a follower goal. */
export function weeksToReachTarget(start: number, weeklyRatePercent: number, target: number): number | null {
  if (start <= 0) return null
  if (target <= start) return null
  if (weeklyRatePercent <= 0) return null
  const weeks = Math.log(target / start) / Math.log(1 + weeklyRatePercent / 100)
  return Math.ceil(weeks)
}

/** Whole days between two ISO dates (YYYY-MM-DD), or null when unreadable. */
export function daysBetween(startDate: string, endDate: string): number | null {
  const start = Date.parse(`${startDate}T00:00:00`)
  const end = Date.parse(`${endDate}T00:00:00`)
  if (Number.isNaN(start) || Number.isNaN(end)) return null
  return Math.round((end - start) / 86_400_000)
}

/* -------------------------------------------------------------------------- */
/*  Brand voice                                                                  */
/* -------------------------------------------------------------------------- */

export interface VoiceProfile {
  formality: number
  friendliness: number
  energy: number
  jargon: number
  doWords: string[]
  dontWords: string[]
  maxSentenceWords: number
  targetGrade: number
}

export const DEFAULT_VOICE_PROFILE: VoiceProfile = {
  formality: 60,
  friendliness: 60,
  energy: 50,
  jargon: 10,
  doWords: ['help', 'simple', 'you'],
  dontWords: ['utilize', 'leverage', 'synergy'],
  maxSentenceWords: 20,
  targetGrade: 8,
}

export type VoiceFindingKind =
  | 'dont-word'
  | 'missing-do-word'
  | 'long-sentence'
  | 'reading-level'
  | 'tone'
  | 'jargon'
  | 'empty'

export interface VoiceFinding {
  kind: VoiceFindingKind
  message: string
  detail: string
}

export interface VoiceReport {
  score: number
  verdict: 'On voice' | 'Close to voice' | 'Off voice'
  findings: VoiceFinding[]
  words: number
  sentences: number
  averageSentenceWords: number
  grade: number
  formality: number
  friendliness: number
  energy: number
  jargon: number
}

const FORMAL_MARKERS = [
  'therefore',
  'furthermore',
  'accordingly',
  'consequently',
  'moreover',
  'in addition',
  'hence',
  'thus',
]

const CASUAL_MARKERS = ['honestly', 'basically', 'actually', 'literally', 'pretty much', 'you know']

const POSITIVE_WORDS = [
  'love',
  'great',
  'excited',
  'delighted',
  'happy',
  'glad',
  'thanks',
  'thank',
  'amazing',
  'wonderful',
  'brilliant',
  'welcome',
  'help',
  'simple',
  'easy',
  'together',
]

const JARGON_WORDS = [
  'synergy',
  'leverage',
  'utilize',
  'utilise',
  'paradigm',
  'ideate',
  'bandwidth',
  'stakeholder',
  'deliverables',
  'low-hanging fruit',
  'north star',
  'best practice',
  'value proposition',
  'core competency',
  'actionable insights',
]

const CONTRACTIONS = [
  "don't",
  "can't",
  "won't",
  "it's",
  "that's",
  "we're",
  "i'm",
  "you're",
  "didn't",
  "doesn't",
  "isn't",
  "aren't",
  "couldn't",
  "wouldn't",
  "shouldn't",
  "haven't",
  "hasn't",
  "let's",
  "there's",
  "i've",
  "we've",
  "i'll",
  "we'll",
]

const FIRST_PERSON = new Set(['i', 'me', 'my', 'mine', 'we', 'us', 'our', 'ours'])
const SECOND_PERSON = new Set(['you', 'your', 'yours', 'yourself'])

/** Count whole-word occurrences of a phrase. */
export function countPhrase(text: string, phrase: string): number {
  const trimmed = phrase.trim().toLowerCase()
  if (trimmed === '') return 0
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'gu')
  const matches = text.toLowerCase().match(pattern)
  return matches ? matches.length : 0
}

/** Estimate how formal a piece of copy reads (0 = casual, 100 = formal). */
export function estimateFormality(copy: string): number {
  const words = splitWords(copy)
  const lower = copy.toLowerCase()

  let score = 50
  const formalHits = FORMAL_MARKERS.reduce((total, marker) => total + countPhrase(lower, marker), 0)
  score += Math.min(24, formalHits * 8)
  score -= Math.min(20, CASUAL_MARKERS.reduce((total, marker) => total + countPhrase(lower, marker), 0) * 7)
  score -= Math.min(22, words.filter((word) => CONTRACTIONS.includes(word.toLowerCase())).length * 7)
  score -= Math.min(18, words.filter((word) => SECOND_PERSON.has(word.toLowerCase())).length * 5)
  score -= Math.min(12, words.filter((word) => FIRST_PERSON.has(word.toLowerCase())).length * 3)
  score -= Math.min(12, (copy.match(/!/g) ?? []).length * 6)

  return Math.round(clamp(score, 0, 100))
}

/** Estimate how friendly a piece of copy reads (0 = distant, 100 = warm). */
export function estimateFriendliness(copy: string): number {
  const words = splitWords(copy)
  const lower = copy.toLowerCase()

  let score = 50
  score += Math.min(25, POSITIVE_WORDS.reduce((total, word) => total + countPhrase(lower, word), 0) * 5)
  score += Math.min(16, words.filter((word) => SECOND_PERSON.has(word.toLowerCase())).length * 4)
  score -= Math.min(16, FORMAL_MARKERS.reduce((total, marker) => total + countPhrase(lower, marker), 0) * 4)
  score -= Math.min(16, countJargon(copy) * 4)

  return Math.round(clamp(score, 0, 100))
}

/** Estimate how energetic a piece of copy reads (0 = flat, 100 = loud). */
export function estimateEnergy(copy: string): number {
  const sentences = splitSentences(copy)
  const averageWords = sentences.length > 0 ? splitWords(copy).length / sentences.length : 0

  let score = 50
  score += Math.min(20, (copy.match(/!/g) ?? []).length * 8)
  score += Math.min(12, splitWords(copy).filter((word) => SECOND_PERSON.has(word.toLowerCase())).length * 3)
  if (averageWords > 0 && averageWords <= 12) score += 10
  if (averageWords > 25) score -= 10
  score -= Math.min(12, countJargon(copy) * 4)

  return Math.round(clamp(score, 0, 100))
}

/** Count the jargon terms in a piece of copy. */
export function countJargon(copy: string): number {
  const lower = copy.toLowerCase()
  return JARGON_WORDS.reduce((total, word) => total + countPhrase(lower, word), 0)
}

/** The share of words that are jargon terms, as a percentage. */
export function jargonDensity(copy: string): number {
  const words = splitWords(copy)
  if (words.length === 0) return 0
  return Math.round((countJargon(copy) / words.length) * 100)
}

/**
 * Score a piece of copy against a brand voice.
 *
 * The score starts at 100 and loses points for banned words, sentences that
 * run long, a reading level away from the target and tone that drifts from
 * the sliders.
 */
export function scoreVoice(copy: string, profile: VoiceProfile): VoiceReport {
  const text = copy.trim()
  const words = splitWords(text)
  const sentences = splitSentences(text)
  const readability = analyseReadability(text)

  if (words.length === 0) {
    return {
      score: 0,
      verdict: 'Off voice',
      findings: [
        {
          kind: 'empty',
          message: 'There is no copy to check yet.',
          detail: 'Paste a paragraph or two of the text you want tested.',
        },
      ],
      words: 0,
      sentences: 0,
      averageSentenceWords: 0,
      grade: 0,
      formality: 50,
      friendliness: 50,
      energy: 50,
      jargon: 0,
    }
  }

  const findings: VoiceFinding[] = []
  let score = 100

  // Banned words.
  let dontHits = 0
  for (const word of profile.dontWords) {
    const hits = countPhrase(text, word)
    if (hits > 0) {
      dontHits += hits
      findings.push({
        kind: 'dont-word',
        message: `Uses “${word}” ${hits === 1 ? 'once' : `${hits} times`}.`,
        detail: 'This word is on your “do not use” list.',
      })
    }
  }
  score -= Math.min(30, dontHits * 6)

  // Preferred words that never show up.
  const missingDoWords = profile.doWords.filter((word) => countPhrase(text, word) === 0)
  if (missingDoWords.length > 0) {
    score -= Math.min(10, missingDoWords.length * 2)
    findings.push({
      kind: 'missing-do-word',
      message: `Never uses ${missingDoWords.map((word) => `“${word}”`).join(', ')}.`,
      detail: 'These are the words that sound most like your brand.',
    })
  }

  // Sentences that run long.
  const longSentences = sentences.filter((sentence) => splitWords(sentence).length > profile.maxSentenceWords)
  if (longSentences.length > 0) {
    score -= Math.min(25, longSentences.length * 5)
    const worst = longSentences
      .map((sentence) => splitWords(sentence).length)
      .reduce((max, length) => Math.max(max, length), 0)
    findings.push({
      kind: 'long-sentence',
      message: `${longSentences.length} ${longSentences.length === 1 ? 'sentence runs' : 'sentences run'} over ${profile.maxSentenceWords} words.`,
      detail: `The longest is ${worst} words. Split it where the idea changes.`,
    })
  }

  // Reading level. Being denser than the target is a bigger problem than being
  // simpler, so the two directions are weighted differently.
  const grade = readability.fleschKincaidGrade
  const gradeGap = Math.abs(grade - profile.targetGrade)
  if (gradeGap > 2) {
    if (grade > profile.targetGrade) {
      score -= Math.min(20, Math.round(gradeGap * 4))
    } else {
      score -= Math.min(6, Math.round(gradeGap * 2))
    }
    findings.push({
      kind: 'reading-level',
      message: `Reads at grade ${grade}, target is grade ${profile.targetGrade}.`,
      detail:
        grade > profile.targetGrade
          ? 'Shorten sentences and swap long words for shorter ones.'
          : 'It is simpler than your brand normally sounds — add some texture.',
    })
  }

  // Tone drift.
  const formality = estimateFormality(text)
  const friendliness = estimateFriendliness(text)
  const energy = estimateEnergy(text)
  const jargon = jargonDensity(text)

  const toneDimensions: { label: string; actual: number; target: number }[] = [
    { label: 'Formality', actual: formality, target: profile.formality },
    { label: 'Friendliness', actual: friendliness, target: profile.friendliness },
    { label: 'Energy', actual: energy, target: profile.energy },
  ]

  for (const dimension of toneDimensions) {
    const gap = Math.abs(dimension.actual - dimension.target)
    if (gap > 15) {
      score -= Math.min(18, Math.round((gap / 100) * 36))
      findings.push({
        kind: 'tone',
        message: `${dimension.label} is ${dimension.actual}, you set it to ${dimension.target}.`,
        detail:
          dimension.actual > dimension.target
            ? 'Reads more formal than the brand voice you defined.'
            : 'Reads more casual than the brand voice you defined.',
      })
    }
  }

  const jargonGap = Math.abs(jargon - profile.jargon)
  if (jargonGap > 10) {
    score -= Math.min(15, Math.round((jargonGap / 100) * 30))
    findings.push({
      kind: 'jargon',
      message: `Jargon density is ${jargon}%, you set it to ${profile.jargon}%.`,
      detail:
        jargon > profile.jargon
          ? 'Swap the jargon for the plain word your customers actually use.'
          : 'Almost no jargon — that is fine if it is what you want.',
    })
  }

  const finalScore = Math.round(clamp(score, 0, 100))
  const verdict: VoiceReport['verdict'] =
    finalScore >= 85 ? 'On voice' : finalScore >= 65 ? 'Close to voice' : 'Off voice'

  return {
    score: finalScore,
    verdict,
    findings,
    words: words.length,
    sentences: sentences.length,
    averageSentenceWords: readability.averageWordsPerSentence,
    grade,
    formality,
    friendliness,
    energy,
    jargon,
  }
}

/* -------------------------------------------------------------------------- */
/*  Short video script                                                           */
/* -------------------------------------------------------------------------- */

export interface ScriptBeat {
  label: string
  seconds: number
  spoken: string
  onScreen: string
  shot: string
}

export interface ScriptInput {
  hook: string
  beats: string[]
  duration: number
  wordsPerMinute: number
}

export interface ScriptResult {
  beats: ScriptBeat[]
  totalSeconds: number
  plannedSeconds: number
  wordBudget: number
  wordCount: number
  fits: boolean
  warning: string | null
}

const SHOT_LIBRARY = [
  'Close-up, talking straight to camera',
  'B-roll over the voice-over',
  'Screen recording with a voice-over',
  'Over-the-shoulder shot of the work',
  'Static product shot on a clean background',
  'Side angle while you walk through it',
  'Text on screen with music underneath',
]

/**
 * Build a timed short-form script.
 *
 * The spoken lines are the words the user supplied; the on-screen text and
 * shot suggestions are template suggestions, not original filming.
 */
export function buildVideoScript(input: ScriptInput): ScriptResult {
  const duration = clamp(Math.round(input.duration), 5, 300)
  const hook = input.hook.trim()
  const beats = input.beats.map((beat) => beat.trim()).filter((beat) => beat !== '')

  if (hook === '' && beats.length === 0) {
    return {
      beats: [],
      totalSeconds: 0,
      plannedSeconds: duration,
      wordBudget: Math.round((duration * input.wordsPerMinute) / 60),
      wordCount: 0,
      fits: true,
      warning: null,
    }
  }

  const hookSeconds = Math.min(4, Math.max(2, Math.round(duration * 0.15)))
  const remaining = Math.max(0, duration - hookSeconds)
  const beatCount = Math.max(1, beats.length)
  const perBeat = Math.max(1, Math.floor(remaining / beatCount))

  const scriptBeats: ScriptBeat[] = []

  if (hook !== '') {
    scriptBeats.push({
      label: 'Hook',
      seconds: hookSeconds,
      spoken: hook,
      onScreen: buildOnScreenText(hook),
      shot: SHOT_LIBRARY[0],
    })
  }

  beats.forEach((beat, index) => {
    scriptBeats.push({
      label: `Beat ${index + 1}`,
      seconds: perBeat,
      spoken: beat,
      onScreen: buildOnScreenText(beat),
      shot: SHOT_LIBRARY[(index + 1) % SHOT_LIBRARY.length],
    })
  })

  const totalSeconds = scriptBeats.reduce((total, beat) => total + beat.seconds, 0)
  const wordBudget = Math.round((duration * input.wordsPerMinute) / 60)
  const wordCount = splitWords([hook, ...beats].join(' ')).length

  let warning: string | null = null
  if (totalSeconds > duration) {
    warning = `The beats add up to ${totalSeconds}s but the video is ${duration}s. Drop a beat or lengthen the video.`
  } else if (wordCount > wordBudget) {
    warning = `The script is ${wordCount} words — about ${Math.ceil(wordCount / (input.wordsPerMinute / 60))}s of speech. The ${duration}s video only holds about ${wordBudget} words.`
  }

  return {
    beats: scriptBeats,
    totalSeconds,
    plannedSeconds: duration,
    wordBudget,
    wordCount,
    fits: warning === null,
    warning,
  }
}

/** Turn a spoken line into a short on-screen caption suggestion. */
export function buildOnScreenText(line: string): string {
  const words = splitWords(line)
  if (words.length === 0) return ''
  const trimmed = words.slice(0, 6).join(' ')
  return trimmed.length < line.trim().length ? `${trimmed}…` : trimmed
}
