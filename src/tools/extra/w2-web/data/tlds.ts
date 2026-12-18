/**
 * The IANA root zone.
 *
 * `CC_TLDS` is the full set of ISO 3166-1 country-code top-level domains.
 * `GENERIC_TLDS` is the generic (and sponsored) namespace. The list is stored
 * locally so the tool never needs a request to check a host name.
 */

export const CC_TLDS: string[] = [
  'ac', 'ad', 'ae', 'af', 'ag', 'ai', 'al', 'am', 'ao', 'aq', 'ar', 'as', 'at', 'au', 'aw',
  'ax', 'az', 'ba', 'bb', 'bd', 'be', 'bf', 'bg', 'bh', 'bi', 'bj', 'bm', 'bn', 'bo', 'br',
  'bs', 'bt', 'bv', 'bw', 'by', 'bz', 'ca', 'cc', 'cd', 'cf', 'cg', 'ch', 'ci', 'ck', 'cl',
  'cm', 'cn', 'co', 'cr', 'cu', 'cv', 'cw', 'cx', 'cy', 'cz', 'de', 'dj', 'dk', 'dm', 'do',
  'dz', 'ec', 'ee', 'eg', 'er', 'es', 'et', 'eu', 'fi', 'fj', 'fk', 'fm', 'fo', 'fr', 'ga',
  'gd', 'ge', 'gf', 'gg', 'gh', 'gi', 'gl', 'gm', 'gn', 'gp', 'gq', 'gr', 'gs', 'gt', 'gu',
  'gw', 'gy', 'hk', 'hm', 'hn', 'hr', 'ht', 'hu', 'id', 'ie', 'il', 'im', 'in', 'io', 'iq',
  'ir', 'is', 'it', 'je', 'jm', 'jo', 'jp', 'ke', 'kg', 'kh', 'ki', 'km', 'kn', 'kp', 'kr',
  'kw', 'ky', 'kz', 'la', 'lb', 'lc', 'li', 'lk', 'lr', 'ls', 'lt', 'lu', 'lv', 'ly', 'ma',
  'mc', 'md', 'me', 'mg', 'mh', 'mk', 'ml', 'mm', 'mn', 'mo', 'mp', 'mq', 'mr', 'ms', 'mt',
  'mu', 'mv', 'mw', 'mx', 'my', 'mz', 'na', 'nc', 'ne', 'nf', 'ng', 'ni', 'nl', 'no', 'np',
  'nr', 'nu', 'nz', 'om', 'pa', 'pe', 'pf', 'pg', 'ph', 'pk', 'pl', 'pm', 'pn', 'pr', 'ps',
  'pt', 'pw', 'py', 'qa', 're', 'ro', 'rs', 'ru', 'rw', 'sa', 'sb', 'sc', 'sd', 'se', 'sg',
  'sh', 'si', 'sj', 'sk', 'sl', 'sm', 'sn', 'so', 'sr', 'ss', 'st', 'su', 'sv', 'sx', 'sy',
  'sz', 'tc', 'td', 'tf', 'tg', 'th', 'tj', 'tk', 'tl', 'tm', 'tn', 'to', 'tr', 'tt', 'tv',
  'tw', 'tz', 'ua', 'ug', 'uk', 'us', 'uy', 'uz', 'va', 'vc', 've', 'vg', 'vi', 'vn', 'vu',
  'wf', 'ws', 'ye', 'yt', 'za', 'zm', 'zw',
]

export const GENERIC_TLDS: string[] = [
  'academy', 'accountant', 'accountants', 'actor', 'adult', 'africa', 'agency', 'airforce', 'apartments', 'app',
  'archi', 'army', 'art', 'associates', 'attorney', 'auction', 'audio', 'auto', 'baby', 'band',
  'bank', 'bar', 'bargains', 'bayern', 'beauty', 'beer', 'berlin', 'best', 'bet', 'bid',
  'bike', 'bingo', 'bio', 'biz', 'black', 'blackfriday', 'blog', 'blue', 'boats', 'bond',
  'boo', 'book', 'boston', 'boutique', 'box', 'broker', 'build', 'builders', 'business', 'buzz',
  'cab', 'cafe', 'cam', 'camera', 'camp', 'capetown', 'capital', 'car', 'cards', 'care',
  'career', 'careers', 'cars', 'casa', 'cash', 'casino', 'catania', 'catering', 'center', 'ceo',
  'cfd', 'charity', 'chat', 'cheap', 'christmas', 'church', 'city', 'cks', 'claims', 'cleaning',
  'click', 'clinic', 'clothing', 'cloud', 'club', 'coach', 'code', 'codes', 'coffee', 'college',
  'com', 'community', 'company', 'computer', 'condos', 'construction', 'consulting', 'contractors', 'cooking', 'cool',
  'country', 'coupons', 'credit', 'cricket', 'cruise', 'cruises', 'cymru', 'cyou', 'dance', 'date',
  'dating', 'deals', 'degree', 'delivery', 'democrat', 'dental', 'dentist', 'design', 'dev', 'diamonds',
  'diet', 'digital', 'direct', 'directory', 'discount', 'doctor', 'dog', 'domains', 'download', 'durban',
  'earth', 'eco', 'edu', 'education', 'email', 'energy', 'engineer', 'engineering', 'enterprises', 'equipment',
  'estate', 'euskadi', 'events', 'exchange', 'expert', 'exposed', 'express', 'fail', 'faith', 'family',
  'fans', 'farm', 'fashion', 'feedback', 'film', 'finance', 'financial', 'fish', 'fishing', 'fit',
  'fitness', 'flights', 'florist', 'flowers', 'football', 'forsale', 'foundation', 'fun', 'fund', 'furniture',
  'futbol', 'fyi', 'gallery', 'game', 'games', 'garden', 'gift', 'gifts', 'gives', 'glass',
  'global', 'gold', 'golf', 'gov', 'graphics', 'gratis', 'green', 'gripe', 'group', 'guide',
  'guitars', 'guru', 'haus', 'health', 'healthcare', 'help', 'hiphop', 'hockey', 'holdings', 'holiday',
  'host', 'hosting', 'house', 'how', 'icu', 'immo', 'immobilien', 'inc', 'industries', 'info',
  'ink', 'institute', 'insure', 'int', 'international', 'investments', 'irish', 'istanbul', 'jetzt', 'jewelry',
  'joy', 'juegos', 'kaufen', 'kim', 'kitchen', 'kiwi', 'koeln', 'land', 'lawyer', 'lease',
  'legal', 'life', 'lighting', 'limited', 'limo', 'link', 'live', 'loan', 'loans', 'lol',
  'london', 'love', 'ltd', 'luxury', 'maison', 'management', 'market', 'marketing', 'markets', 'mba',
  'media', 'memorial', 'men', 'menu', 'miami', 'mil', 'moda', 'moe', 'mom', 'money',
  'mortgage', 'moscow', 'mov', 'movie', 'music', 'nagoya', 'name', 'navy', 'net', 'network',
  'new', 'news', 'ngo', 'ninja', 'now', 'nyc', 'okinawa', 'one', 'ong', 'onl',
  'online', 'ooo', 'org', 'organic', 'osaka', 'page', 'paris', 'partners', 'parts', 'party',
  'pet', 'pharmacy', 'photo', 'photography', 'photos', 'physio', 'pics', 'pictures', 'pink', 'pizza',
  'place', 'plumbing', 'plus', 'poker', 'porn', 'press', 'pro', 'productions', 'properties', 'property',
  'pub', 'quebec', 'racing', 'realty', 'recipes', 'red', 'rehab', 'reise', 'reisen', 'rentals',
  'repair', 'report', 'republican', 'rest', 'restaurant', 'review', 'reviews', 'rich', 'rip', 'rocks',
  'rodeo', 'run', 'sale', 'salon', 'sarl', 'sbs', 'school', 'schule', 'science', 'sciences',
  'security', 'services', 'sex', 'sexy', 'shiksha', 'shoes', 'shop', 'shopping', 'show', 'singles',
  'site', 'ski', 'soccer', 'social', 'software', 'solar', 'solutions', 'soy', 'space', 'sport',
  'srl', 'store', 'stream', 'studio', 'study', 'style', 'sucks', 'supplies', 'supply', 'support',
  'surf', 'surgery', 'system', 'systems', 'tattoo', 'tax', 'taxi', 'team', 'tech', 'technology',
  'tennis', 'theater', 'theatre', 'ticket', 'tickets', 'tienda', 'tips', 'tires', 'today', 'tokyo',
  'tools', 'top', 'tours', 'town', 'toys', 'trade', 'trading', 'training', 'tube', 'university',
  'uno', 'vacations', 'vegas', 'ventures', 'vet', 'viajes', 'video', 'villas', 'vin', 'vip',
  'vision', 'vodka', 'vote', 'voting', 'voyage', 'wang', 'watch', 'webcam', 'wedding', 'wiki',
  'win', 'wine', 'work', 'works', 'world', 'wtf', 'xyz', 'yoga', 'yokohama', 'zone'
]

/** Top-level domains run by registries on behalf of a specific industry. */
export const SPONSORED_TLDS: string[] = [
  'aero', 'asia', 'cat', 'coop', 'jobs', 'mobi', 'museum', 'post', 'tel', 'travel', 'xxx',
]

/** Top-level domains reserved for infrastructure use. */
export const INFRASTRUCTURE_TLDS: string[] = ['arpa', 'local', 'onion', 'test', 'invalid', 'example']

export type TldType = 'ccTLD' | 'gTLD' | 'sponsored' | 'infrastructure'

export interface TldEntry {
  tld: string
  type: TldType
}

function buildEntries(): TldEntry[] {
  const entries: TldEntry[] = []
  const seen = new Set<string>()

  for (const tld of INFRASTRUCTURE_TLDS) {
    entries.push({ tld, type: 'infrastructure' })
    seen.add(tld)
  }
  for (const tld of SPONSORED_TLDS) {
    if (seen.has(tld)) continue
    entries.push({ tld, type: 'sponsored' })
    seen.add(tld)
  }
  for (const tld of GENERIC_TLDS) {
    if (seen.has(tld)) continue
    entries.push({ tld, type: 'gTLD' })
    seen.add(tld)
  }
  for (const tld of CC_TLDS) {
    if (seen.has(tld)) continue
    entries.push({ tld, type: 'ccTLD' })
    seen.add(tld)
  }

  return entries.sort((a, b) => a.tld.localeCompare(b.tld))
}

/** Every top-level domain in the root zone, sorted. */
export const TLDS: TldEntry[] = buildEntries()

const TLD_SET = new Set(TLDS.map((entry) => entry.tld))

/** True when the given string is a top-level domain in the root zone. */
export function isKnownTld(tld: string): boolean {
  return TLD_SET.has(tld.trim().toLowerCase().replace(/^\./, ''))
}

/** The type of a top-level domain, or `null` when it is not in the root zone. */
export function tldType(tld: string): TldType | null {
  const wanted = tld.trim().toLowerCase().replace(/^\./, '')
  return TLDS.find((entry) => entry.tld === wanted)?.type ?? null
}
