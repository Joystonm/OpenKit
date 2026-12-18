/**
 * A user-agent string parser built from ordered local rules.
 *
 * It recognises the common desktop, mobile and crawler agents — enough to
 * answer "which browser / OS / device is this?" without any network access.
 */

export type DeviceType = 'desktop' | 'mobile' | 'tablet' | 'bot' | 'tv' | 'wearable' | 'unknown'

export interface UserAgentResult {
  browser: string
  browserVersion: string
  engine: string
  engineVersion: string
  os: string
  osVersion: string
  device: DeviceType
  isBot: boolean
  mobile: boolean
  tablet: boolean
  notes: string[]
}

interface BrowserRule {
  name: string
  pattern: RegExp
  versionGroup?: number
}

const BROWSER_RULES: BrowserRule[] = [
  { name: 'Edge', pattern: /Edg(?:iOS|A)?\/([\d.]+)/, versionGroup: 1 },
  { name: 'Opera', pattern: /(?:OPR|Opera)\/([\d.]+)/, versionGroup: 1 },
  { name: 'Samsung Internet', pattern: /SamsungBrowser\/([\d.]+)/, versionGroup: 1 },
  { name: 'Vivaldi', pattern: /Vivaldi\/([\d.]+)/, versionGroup: 1 },
  { name: 'UC Browser', pattern: /UCBrowser\/([\d.]+)/, versionGroup: 1 },
  { name: 'Yandex Browser', pattern: /YaBrowser\/([\d.]+)/, versionGroup: 1 },
  { name: 'Brave', pattern: /Brave\/([\d.]+)/, versionGroup: 1 },
  { name: 'Chrome', pattern: /Chrome\/([\d.]+)/, versionGroup: 1 },
  { name: 'Chrome iOS', pattern: /CriOS\/([\d.]+)/, versionGroup: 1 },
  { name: 'Firefox', pattern: /Firefox\/([\d.]+)/, versionGroup: 1 },
  { name: 'Firefox iOS', pattern: /FxiOS\/([\d.]+)/, versionGroup: 1 },
  { name: 'Internet Explorer', pattern: /MSIE ([\d.]+)/, versionGroup: 1 },
  { name: 'Internet Explorer', pattern: /Trident\/[\d.]+; rv:([\d.]+)/, versionGroup: 1 },
  { name: 'Safari', pattern: /Version\/([\d.]+).*Safari\//, versionGroup: 1 },
  { name: 'Google Search', pattern: /Google\/?([\d.]*)/, versionGroup: 1 },
  { name: 'Google Search', pattern: /Googlebot\/([\d.]+)/, versionGroup: 1 },
  { name: 'Bingbot', pattern: /bingbot\/([\d.]+)/, versionGroup: 1 },
  { name: 'YandexBot', pattern: /YandexBot\/([\d.]+)/, versionGroup: 1 },
  { name: 'DuckDuckBot', pattern: /DuckDuckBot\/([\d.]+)/, versionGroup: 1 },
  { name: 'Baiduspider', pattern: /Baiduspider\/([\d.]+)/, versionGroup: 1 },
  { name: 'Applebot', pattern: /Applebot\/([\d.]+)/, versionGroup: 1 },
  { name: 'curl', pattern: /curl\/([\d.]+)/, versionGroup: 1 },
  { name: 'PostmanRuntime', pattern: /PostmanRuntime\/([\d.]+)/, versionGroup: 1 },
  { name: 'HTTPie', pattern: /HTTPie\/([\d.]+)/, versionGroup: 1 },
  { name: 'Wget', pattern: /Wget\/([\d.]+)/, versionGroup: 1 },
  { name: 'Python-requests', pattern: /python-requests\/([\d.]+)/, versionGroup: 1 },
  { name: 'HeadlessChrome', pattern: /HeadlessChrome\/([\d.]+)/, versionGroup: 1 },
]

const BOT_PATTERN =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|embedly|quora link preview|showyoubot|outbrain|pinterest|vkshare|w3c_validator|whatsapp|telegrambot|skypeuripreview|discordbot|slackbot|linkedinbot|twitterbot|applebot|petalbot|headlesschrome|phantomjs|scrapy|python-requests|okhttp|java\/|go-http-client|libwww-perl|winhttp|axios|node-fetch|postmanruntime|httpie|wget|curl/i

const WINDOWS_VERSIONS: Record<string, string> = {
  '10.0': '10 or 11',
  '6.3': '8.1',
  '6.2': '8',
  '6.1': '7',
  '6.0': 'Vista',
  '5.1': 'XP',
  '5.2': 'XP',
}

const MAC_VERSIONS: Record<string, string> = {
  '10_15_7': '10.15 Catalina',
  '10_16': '11 Big Sur',
  '11_0': '11 Big Sur',
  '11_1': '12 Monterey',
  '12_0': '12 Monterey',
  '12_1': '13 Ventura',
  '13_0': '13 Ventura',
  '13_1': '14 Sonoma',
  '14_0': '14 Sonoma',
  '14_1': '15 Sequoia',
  '15_0': '15 Sequoia',
}

function detectEngine(ua: string): { engine: string; version: string } {
  const edge = ua.match(/Edg(?:iOS|A)?\/([\d.]+)/)
  if (edge) return { engine: 'Blink', version: edge[1] }

  const legacyEdge = ua.match(/Edge\/([\d.]+)/)
  if (legacyEdge) return { engine: 'EdgeHTML', version: legacyEdge[1] }

  const ie = ua.match(/Trident\/([\d.]+)/)
  if (ie) return { engine: 'Trident', version: ie[1] }

  const gecko = ua.match(/Gecko\/([\d.]+)/)
  if (gecko && /Firefox\/|Firefox\)/.test(ua)) return { engine: 'Gecko', version: gecko[1] }

  const webkit = ua.match(/AppleWebKit\/([\d.]+)/)
  if (webkit) {
    if (/Chrome\/|CriOS\/|Chromium\//.test(ua)) return { engine: 'Blink', version: '—' }
    return { engine: 'WebKit', version: webkit[1] }
  }

  return { engine: 'Unknown', version: '' }
}

function detectOs(ua: string): { os: string; version: string } {
  if (/Windows NT/.test(ua)) {
    const match = ua.match(/Windows NT ([\d.]+)/)
    const raw = match ? match[1] : ''
    return { os: 'Windows', version: WINDOWS_VERSIONS[raw] ?? raw }
  }
  if (/Windows Phone/.test(ua)) {
    const match = ua.match(/Windows Phone ([\d.]+)/)
    return { os: 'Windows Phone', version: match ? match[1] : '' }
  }
  if (/Android/.test(ua)) {
    const match = ua.match(/Android ([\d.]+)/)
    return { os: 'Android', version: match ? match[1] : '' }
  }
  if (/CrOS/.test(ua)) {
    const match = ua.match(/CrOS \S+ ([\d.]+)/)
    return { os: 'Chrome OS', version: match ? match[1] : '' }
  }
  if (/iPhone|iPad|iPod/.test(ua)) {
    const match = ua.match(/OS ([\d_]+) like Mac OS X/)
    return { os: 'iOS', version: match ? match[1].replace(/_/g, '.') : '' }
  }
  if (/Mac OS X/.test(ua)) {
    const match = ua.match(/Mac OS X ([\d_.]+)/)
    const raw = match ? match[1] : ''
    return { os: 'macOS', version: MAC_VERSIONS[raw] ?? raw.replace(/_/g, '.') }
  }
  if (/Ubuntu/.test(ua)) {
    const match = ua.match(/Ubuntu[/ ]?([\d.]+)?/)
    return { os: 'Linux', version: match && match[1] ? `Ubuntu ${match[1]}` : 'Ubuntu' }
  }
  if (/Linux/.test(ua)) {
    return { os: 'Linux', version: '' }
  }
  if (/Windows/.test(ua)) {
    return { os: 'Windows', version: '' }
  }
  return { os: 'Unknown', version: '' }
}

function detectDevice(ua: string): { device: DeviceType; notes: string[] } {
  const notes: string[] = []

  if (BOT_PATTERN.test(ua)) {
    return { device: 'bot', notes }
  }
  if (/SmartTV|AppleTV|BRAVIA|Web0S|AFT|Google TV|HbbTV/.test(ua)) {
    return { device: 'tv', notes }
  }
  if (/Watch|WearOS/.test(ua)) {
    return { device: 'wearable', notes }
  }
  if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/.test(ua)) {
    return { device: 'tablet', notes }
  }
  if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|Opera Mini|BlackBerry/.test(ua)) {
    return { device: 'mobile', notes }
  }
  if (/Macintosh|Windows NT|X11|Linux x86|CrOS/.test(ua)) {
    return { device: 'desktop', notes }
  }
  return { device: 'unknown', notes }
}

/** Parse a user-agent string into its parts. */
export function parseUserAgent(input: string): UserAgentResult {
  const ua = input.trim()
  const notes: string[] = []

  let browser = 'Unknown'
  let browserVersion = ''
  for (const rule of BROWSER_RULES) {
    const match = ua.match(rule.pattern)
    if (match) {
      browser = rule.name
      browserVersion = rule.versionGroup ? (match[rule.versionGroup] ?? '') : ''
      if (rule.name === 'Safari' && !/Version\//.test(ua)) {
        browser = 'Unknown'
        browserVersion = ''
      }
      break
    }
  }

  if (browser === 'Unknown' && /Safari\//.test(ua)) {
    browser = 'Safari'
    browserVersion = ''
    notes.push('No Safari version token found — the WebKit build number was not exposed.')
  }

  if (browser === 'Unknown') {
    notes.push('No known browser signature was found in this user-agent string.')
  }

  const engine = detectEngine(ua)
  const os = detectOs(ua)
  const deviceInfo = detectDevice(ua)
  notes.push(...deviceInfo.notes)

  const isBot = deviceInfo.device === 'bot'

  return {
    browser,
    browserVersion,
    engine: engine.engine,
    engineVersion: engine.version,
    os: os.os,
    osVersion: os.version,
    device: deviceInfo.device,
    isBot,
    mobile: deviceInfo.device === 'mobile',
    tablet: deviceInfo.device === 'tablet',
    notes,
  }
}

/** A short, human label for a device type. */
export function deviceLabel(device: DeviceType): string {
  switch (device) {
    case 'desktop':
      return 'Desktop'
    case 'mobile':
      return 'Mobile'
    case 'tablet':
      return 'Tablet'
    case 'bot':
      return 'Crawler / bot'
    case 'tv':
      return 'Smart TV'
    case 'wearable':
      return 'Wearable'
    default:
      return 'Unknown'
  }
}

/** A few real-world examples offered as one-click samples. */
export const USER_AGENT_SAMPLES: { label: string; value: string }[] = [
  {
    label: 'Chrome on Windows',
    value:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  },
  {
    label: 'Safari on macOS',
    value:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15',
  },
  {
    label: 'Firefox on Linux',
    value: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
  },
  {
    label: 'Safari on iPhone',
    value:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1',
  },
  {
    label: 'Chrome on Android',
    value:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  },
  {
    label: 'Googlebot',
    value: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  },
]
