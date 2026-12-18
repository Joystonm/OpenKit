/**
 * A small, self-contained UTM builder.
 *
 * This lives inside the social folder on purpose — the social tools need
 * trackable links, and the logic is short enough that it is clearer here than
 * reaching across categories.
 */

export interface UtmParams {
  source: string
  medium: string
  campaign: string
  term: string
  content: string
}

export const EMPTY_UTM: UtmParams = {
  source: '',
  medium: '',
  campaign: '',
  term: '',
  content: '',
}

/** The five UTM parameters, in the order analytics tools expect them. */
export const UTM_FIELDS: { key: keyof UtmParams; label: string; hint: string }[] = [
  { key: 'source', label: 'utm_source', hint: 'Where the traffic comes from, e.g. instagram' },
  { key: 'medium', label: 'utm_medium', hint: 'The channel type, e.g. social or email' },
  { key: 'campaign', label: 'utm_campaign', hint: 'The promotion, e.g. spring_launch' },
  { key: 'term', label: 'utm_term', hint: 'Paid keywords — leave blank for organic' },
  { key: 'content', label: 'utm_content', hint: 'Which specific link or creative' },
]

export interface ChannelPreset {
  id: string
  label: string
  source: string
  medium: string
  hint: string
}

/** Ready-made source/medium combinations for the channels people use most. */
export const CHANNEL_PRESETS: ChannelPreset[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    source: 'instagram',
    medium: 'social',
    hint: 'Profile link or story swipe-up',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    source: 'linkedin',
    medium: 'social',
    hint: 'Profile, post or newsletter',
  },
  {
    id: 'x',
    label: 'X',
    source: 'x',
    medium: 'social',
    hint: 'Profile, post or thread',
  },
  {
    id: 'newsletter',
    label: 'Newsletter',
    source: 'newsletter',
    medium: 'email',
    hint: 'A link in an email or issue',
  },
  {
    id: 'googleads',
    label: 'Google Ads',
    source: 'google',
    medium: 'cpc',
    hint: 'Paid search or display ad',
  },
  {
    id: 'partnerqr',
    label: 'Partner QR',
    source: 'partner',
    medium: 'qr',
    hint: 'A printed QR code or card',
  },
]

/**
 * Append UTM parameters to a base URL.
 *
 * Returns an empty string when the base URL cannot be parsed, so callers can
 * show a friendly error rather than producing a broken link.
 */
export function buildTrackedUrl(baseUrl: string, utm: UtmParams): string {
  const trimmed = baseUrl.trim()
  if (trimmed === '') return ''

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    // Accept bare domains such as "example.com" by assuming https.
    try {
      url = new URL(`https://${trimmed}`)
    } catch {
      return ''
    }
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''

  const keys: (keyof UtmParams)[] = ['source', 'medium', 'campaign', 'term', 'content']
  for (const key of keys) {
    const value = utm[key].trim()
    if (value === '') continue
    url.searchParams.set(`utm_${key}`, value)
  }

  return url.toString()
}

/** A short, human-friendly alias for a long tracked URL. */
export function shortAlias(baseUrl: string, utm: UtmParams): string {
  const parts = [utm.source, utm.campaign].map((p) => p.trim()).filter(Boolean)
  if (parts.length === 0) {
    try {
      return new URL(baseUrl.trim()).hostname.replace(/^www\./, '')
    } catch {
      return 'link'
    }
  }
  return parts.join('/').toLowerCase().replace(/[^a-z0-9/_-]+/g, '-')
}
