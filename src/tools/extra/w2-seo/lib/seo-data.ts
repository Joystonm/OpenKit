/**
 * Reference data used by the SEO tools.
 *
 * Every list here is bundled with the app — nothing is fetched. The lists are
 * written out in full rather than pulled from a library so the rules behind
 * each tool are readable and auditable.
 */

/** Common English words that carry no topic signal. */
export const STOP_WORDS: string[] = [
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and',
  'any', 'are', 'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below',
  'between', 'both', 'but', 'by', 'can', 'cannot', 'could', 'did', 'do', 'does',
  'doing', 'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had',
  'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him',
  'himself', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself',
  'just', 'me', 'more', 'most', 'my', 'myself', 'no', 'nor', 'not', 'now', 'of',
  'off', 'on', 'once', 'only', 'or', 'other', 'ought', 'our', 'ours',
  'ourselves', 'out', 'over', 'own', 'same', 'she', 'should', 'so', 'some',
  'such', 'than', 'that', 'the', 'their', 'theirs', 'them', 'themselves',
  'then', 'there', 'these', 'they', 'this', 'those', 'through', 'to', 'too',
  'under', 'until', 'up', 'very', 'was', 'we', 'were', 'what', 'when', 'where',
  'which', 'while', 'who', 'whom', 'why', 'with', 'would', 'you', 'your',
  'yours', 'yourself', 'yourselves',
]

/** Words that are commonly stripped from URLs without losing meaning. */
export const URL_STOP_WORDS: string[] = [
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'for', 'from', 'how',
  'in', 'is', 'it', 'of', 'on', 'or', 'that', 'the', 'this', 'to', 'was', 'what',
  'when', 'where', 'which', 'who', 'why', 'with', 'your',
]

/** Call-to-action verbs and phrases that work at the end of a description. */
export const CTA_PHRASES: string[] = [
  'learn more', 'find out', 'find out more', 'discover', 'explore', 'read more',
  'see more', 'see how', 'get started', 'get started free', 'start now',
  'try it free', 'try free', 'sign up', 'subscribe', 'download', 'get the guide',
  'book a demo', 'book a call', 'request a demo', 'contact us', 'get in touch',
  'shop now', 'buy now', 'order now', 'book now', 'reserve', 'compare', 'view',
  'watch', 'join', 'claim', 'save', 'grab', 'see prices', 'check prices',
  'get a quote', 'free trial', 'see our range', 'browse',
]

/** Words that usually signal a call to action even without the full phrase. */
export const CTA_WORDS: string[] = [
  'learn', 'discover', 'explore', 'read', 'find', 'get', 'start', 'try', 'sign',
  'subscribe', 'download', 'book', 'contact', 'shop', 'buy', 'order', 'compare',
  'view', 'watch', 'join', 'claim', 'save', 'grab', 'check', 'browse', 'reserve',
  'register', 'request', 'call', 'email', 'request a quote',
]

/** Verbs that invite the reader to do something, used for the CTA check. */
export const ACTION_VERBS: string[] = [
  'learn', 'discover', 'explore', 'read', 'find', 'get', 'start', 'try', 'sign',
  'subscribe', 'download', 'book', 'contact', 'shop', 'buy', 'order', 'compare',
  'view', 'watch', 'join', 'claim', 'save', 'grab', 'check', 'browse', 'reserve',
  'register', 'request', 'unlock', 'master', 'build', 'grow', 'boost',
]

/** The four classic search intents. */
export type SearchIntent = 'informational' | 'navigational' | 'commercial' | 'transactional'

/** A single pattern that indicates an intent. */
export interface IntentSignal {
  /** A regular expression source matched against the lower-cased query. */
  pattern: string
  /** The intent this pattern supports. */
  intent: SearchIntent
  /** How strongly it supports that intent. */
  weight: number
  /** A human-readable explanation shown in the results. */
  label: string
}

/**
 * The signal table used by the intent classifier.
 *
 * These are the modifier patterns that show up over and over in queries that
 * people describe with an intent. The weights are this tool's own judgement,
 * not a search engine's ranking signal.
 */
export const INTENT_SIGNALS: IntentSignal[] = [
  // ------------------------------------------------------------ informational
  { pattern: '\\bhow (to|do|does|can|should)\\b', intent: 'informational', weight: 3, label: 'asks how to do something' },
  { pattern: '\\bwhat (is|are|was|were)\\b', intent: 'informational', weight: 3, label: 'asks for a definition' },
  { pattern: '\\bwhy (is|are|do|does|did)\\b', intent: 'informational', weight: 3, label: 'asks for a reason' },
  { pattern: '\\b(who|when|where) (is|are|was|were)\\b', intent: 'informational', weight: 2, label: 'asks a factual question' },
  { pattern: '\\bwhat\\b', intent: 'informational', weight: 1, label: 'uses an interrogative word' },
  { pattern: '\\b(guide|tutorial|explained|explanation|meaning|definition|example|examples|checklist|primer|101|basics)\\b', intent: 'informational', weight: 2, label: 'names an explainer format' },
  { pattern: '\\b(tips|tricks|advice|steps|instructions|walkthrough)\\b', intent: 'informational', weight: 2, label: 'asks for guidance' },
  { pattern: '\\b(difference|compare|comparison)\\b', intent: 'informational', weight: 1, label: 'asks about a difference' },
  { pattern: '\\?$', intent: 'informational', weight: 2, label: 'ends with a question mark' },

  // ------------------------------------------------------------- navigational
  { pattern: '\\b(log ?in|log ?in to|sign ?in|sign ?up|sign in to|register|my account|dashboard)\\b', intent: 'navigational', weight: 4, label: 'asks for a specific account page' },
  { pattern: '\\b(official|official site|official website|homepage)\\b', intent: 'navigational', weight: 4, label: 'asks for the official site' },
  { pattern: '\\b(contact|contact us|customer service|support|help centre|help center|faq)\\b', intent: 'navigational', weight: 3, label: 'asks for a support or contact page' },
  { pattern: '\\b(download|app|desktop app|status|status page|docs|documentation|changelog|release notes)\\b', intent: 'navigational', weight: 2, label: 'asks for a named site resource' },
  { pattern: '\\b(careers|jobs|about us|about|press|newsroom|blog)\\b', intent: 'navigational', weight: 2, label: 'asks for a known site section' },
  { pattern: '\\b(www\\.|https?://|\\.com|\\.co\\.uk|\\.io|\\.org)\\b', intent: 'navigational', weight: 5, label: 'contains a domain or URL' },
  { pattern: '\\b(portal|dashboard|admin|console|mailbox|inbox)\\b', intent: 'navigational', weight: 3, label: 'asks for a logged-in area' },

  // --------------------------------------------------------------- commercial
  { pattern: '\\b(best|top|greatest)\\b', intent: 'commercial', weight: 3, label: 'asks for the best option' },
  { pattern: '\\b(review|reviews|reviewed|rating|ratings|rated)\\b', intent: 'commercial', weight: 3, label: 'asks for reviews' },
  { pattern: '\\b(vs|versus)\\b', intent: 'commercial', weight: 2, label: 'compares two options' },
  { pattern: '\\b(comparison|compare|alternative|alternatives)\\b', intent: 'commercial', weight: 3, label: 'asks for a comparison or alternative' },
  { pattern: '\\b(cheap|cheapest|affordable|budget|inexpensive|under \\$?\\d+)\\b', intent: 'commercial', weight: 3, label: 'asks about price' },
  { pattern: '\\b(price|pricing|cost|costs|how much)\\b', intent: 'commercial', weight: 2, label: 'asks about price' },
  { pattern: '\\bnear me\\b', intent: 'commercial', weight: 4, label: 'asks for something nearby' },
  { pattern: '\\b(agency|company|companies|firm|studio|consultancy|consultant|freelancer|expert)\\b', intent: 'commercial', weight: 1, label: 'asks about a type of supplier' },
  { pattern: '\\b(for (small|business|enterprise|startup)s?)\\b', intent: 'commercial', weight: 1, label: 'narrows the search by buyer type' },

  // ------------------------------------------------------------ transactional
  { pattern: '\\b(buy|purchase|order|checkout|cart|checkout\\b)', intent: 'transactional', weight: 4, label: 'uses a purchase verb' },
  { pattern: '\\b(discount|coupon|promo code|promocode|sale|deal|deals|% off|black friday)\\b', intent: 'transactional', weight: 4, label: 'looks for a discount' },
  { pattern: '\\b(subscribe|subscription|start trial|free trial|demo|book a demo|request a demo)\\b', intent: 'transactional', weight: 3, label: 'asks to start or book something' },
  { pattern: '\\b(book|booking|reserve|reservation|appointment|schedule)\\b', intent: 'transactional', weight: 3, label: 'asks to book or schedule' },
  { pattern: '\\b(apply|application|enrol|enroll|signup|sign up for|get started)\\b', intent: 'transactional', weight: 3, label: 'asks to sign up or apply' },
  { pattern: '\\b(quote|estimate|free quote|get a quote)\\b', intent: 'transactional', weight: 3, label: 'asks for a quote' },
  { pattern: '\\b(in stock|for sale|available now|ships today)\\b', intent: 'transactional', weight: 3, label: 'asks about availability' },
  { pattern: '\\b(download|install)\\b', intent: 'transactional', weight: 1, label: 'asks to take the product' },
]

/** The page format each intent usually needs. */
export const INTENT_PAGE_FORMAT: Record<SearchIntent, string> = {
  informational: 'Article, guide or tutorial — answer the question fully on the page.',
  navigational: 'Brand or product home page — make the destination obvious.',
  commercial: 'Comparison, review or category page — show options and evidence.',
  transactional: 'Product, service or booking page — make the next step obvious.',
}

/** ISO 639-1 language codes. */
export const ISO_639_1: string[] = [
  'aa', 'ab', 'ae', 'af', 'ak', 'am', 'an', 'ar', 'as', 'av', 'ay', 'az', 'ba',
  'be', 'bg', 'bh', 'bi', 'bm', 'bn', 'bo', 'br', 'bs', 'ca', 'ce', 'ch', 'co',
  'cr', 'cs', 'cu', 'cv', 'cy', 'da', 'de', 'dv', 'dz', 'ee', 'el', 'en', 'eo',
  'es', 'et', 'eu', 'fa', 'ff', 'fi', 'fj', 'fo', 'fr', 'fy', 'ga', 'gd', 'gl',
  'gn', 'gu', 'gv', 'ha', 'he', 'hi', 'ho', 'hr', 'ht', 'hu', 'hy', 'hz', 'ia',
  'id', 'ie', 'ig', 'ii', 'ik', 'io', 'is', 'it', 'iu', 'ja', 'jv', 'ka', 'kg',
  'ki', 'kj', 'kk', 'kl', 'km', 'kn', 'ko', 'kr', 'ks', 'ku', 'kv', 'kw', 'ky',
  'la', 'lb', 'lg', 'li', 'ln', 'lo', 'lt', 'lu', 'lv', 'mg', 'mh', 'mi', 'mk',
  'ml', 'mn', 'mr', 'ms', 'mt', 'my', 'na', 'nb', 'nd', 'ne', 'ng', 'nl', 'nn',
  'no', 'nr', 'nv', 'ny', 'oc', 'oj', 'om', 'or', 'os', 'pa', 'pi', 'pl', 'ps',
  'pt', 'qu', 'rm', 'rn', 'ro', 'ru', 'rw', 'sa', 'sc', 'sd', 'se', 'sg', 'si',
  'sk', 'sl', 'sm', 'sn', 'so', 'sq', 'sr', 'ss', 'st', 'su', 'sv', 'sw', 'ta',
  'te', 'tg', 'th', 'ti', 'tk', 'tl', 'tn', 'to', 'tr', 'ts', 'tt', 'tw', 'ty',
  'ug', 'uk', 'ur', 'uz', 've', 'vi', 'vo', 'wa', 'wo', 'xh', 'yi', 'yo', 'za',
  'zh', 'zu',
]

/** ISO 3166-1 alpha-2 region codes. */
export const ISO_3166_1_ALPHA2: string[] = [
  'AD', 'AE', 'AF', 'AG', 'AI', 'AL', 'AM', 'AO', 'AQ', 'AR', 'AS', 'AT', 'AU',
  'AW', 'AX', 'AZ', 'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH', 'BI', 'BJ', 'BL',
  'BM', 'BN', 'BO', 'BQ', 'BR', 'BS', 'BT', 'BV', 'BW', 'BY', 'BZ', 'CA', 'CC',
  'CD', 'CF', 'CG', 'CH', 'CI', 'CK', 'CL', 'CM', 'CN', 'CO', 'CR', 'CU', 'CV',
  'CW', 'CX', 'CY', 'CZ', 'DE', 'DJ', 'DK', 'DM', 'DO', 'DZ', 'EC', 'EE', 'EG',
  'EH', 'ER', 'ES', 'ET', 'FI', 'FJ', 'FK', 'FM', 'FO', 'FR', 'GA', 'GB', 'GD',
  'GE', 'GF', 'GG', 'GH', 'GI', 'GL', 'GM', 'GN', 'GP', 'GQ', 'GR', 'GS', 'GT',
  'GU', 'GW', 'GY', 'HK', 'HM', 'HN', 'HR', 'HT', 'HU', 'ID', 'IE', 'IL', 'IM',
  'IN', 'IO', 'IQ', 'IR', 'IS', 'IT', 'JE', 'JM', 'JO', 'JP', 'KE', 'KG', 'KH',
  'KI', 'KM', 'KN', 'KP', 'KR', 'KW', 'KY', 'KZ', 'LA', 'LB', 'LC', 'LI', 'LK',
  'LR', 'LS', 'LT', 'LU', 'LV', 'LY', 'MA', 'MC', 'MD', 'ME', 'MF', 'MG', 'MH',
  'MK', 'ML', 'MM', 'MN', 'MO', 'MP', 'MQ', 'MR', 'MS', 'MT', 'MU', 'MV', 'MW',
  'MX', 'MY', 'MZ', 'NA', 'NC', 'NE', 'NF', 'NG', 'NI', 'NL', 'NO', 'NP', 'NR',
  'NU', 'NZ', 'OM', 'PA', 'PE', 'PF', 'PG', 'PH', 'PK', 'PL', 'PM', 'PN', 'PR',
  'PS', 'PT', 'PW', 'PY', 'QA', 'RE', 'RO', 'RS', 'RU', 'RW', 'SA', 'SB', 'SC',
  'SD', 'SE', 'SG', 'SH', 'SI', 'SJ', 'SK', 'SL', 'SM', 'SN', 'SO', 'SR', 'SS',
  'ST', 'SV', 'SX', 'SY', 'SZ', 'TC', 'TD', 'TF', 'TG', 'TH', 'TJ', 'TK', 'TL',
  'TM', 'TN', 'TO', 'TR', 'TT', 'TV', 'TW', 'TZ', 'UA', 'UG', 'UM', 'US', 'UY',
  'UZ', 'VA', 'VC', 'VE', 'VG', 'VI', 'VN', 'VU', 'WF', 'WS', 'YE', 'YT', 'ZA',
  'ZM', 'ZW',
]
