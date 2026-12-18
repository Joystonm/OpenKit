/**
 * Sandboxed `<iframe>` generation.
 *
 * The snippet is built here rather than in the component so the exact output
 * can be tested and so the warnings stay in one place.
 */

export interface IframeOptions {
  src: string
  width: string
  height: string
  title: string
  /** The value of the `allow` attribute, e.g. "fullscreen; clipboard-write". */
  allow: string
  /** The tokens of the `sandbox` attribute. */
  sandbox: string[]
  loading: 'eager' | 'lazy'
  referrerPolicy: string
  allowFullscreen: boolean
  name: string
  className: string
}

export interface IframeResult {
  snippet: string
  errors: string[]
  warnings: string[]
}

/** Every token the `sandbox` attribute understands. */
export const SANDBOX_TOKENS = [
  'allow-downloads',
  'allow-forms',
  'allow-modals',
  'allow-orientation-lock',
  'allow-pointer-lock',
  'allow-popups',
  'allow-popups-to-escape-sandbox',
  'allow-presentation',
  'allow-same-origin',
  'allow-scripts',
  'allow-top-navigation',
  'allow-top-navigation-by-user-activation',
  'allow-top-navigation-to-custom-protocols',
]

export const DEFAULT_IFRAME_OPTIONS: IframeOptions = {
  src: 'https://example.com/embed',
  width: '640',
  height: '360',
  title: 'Embedded content',
  allow: '',
  sandbox: ['allow-scripts', 'allow-same-origin', 'allow-popups'],
  loading: 'lazy',
  referrerPolicy: 'strict-origin-when-cross-origin',
  allowFullscreen: false,
  name: '',
  className: '',
}

/** Escape a value so it can sit inside a double-quoted HTML attribute. */
export function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Build the `<iframe>` snippet and the list of things worth fixing.
 */
export function buildIframe(options: IframeOptions): IframeResult {
  const errors: string[] = []
  const warnings: string[] = []

  const src = options.src.trim()
  if (src === '') {
    errors.push('Give the frame a src to load.')
  } else if (/^javascript:/i.test(src)) {
    errors.push('A javascript: src would run script in the parent page — it is not allowed.')
  } else if (/^data:/i.test(src)) {
    warnings.push('A data: src runs in an opaque origin, so most APIs inside it are blocked.')
  } else if (/^http:/i.test(src)) {
    warnings.push('The src uses plain http:// — use https:// so the frame is not downgraded.')
  }

  const title = options.title.trim()
  if (title === '') {
    warnings.push('Add a title — a frame without one is announced as an unlabelled region.')
  }

  const sandbox = options.sandbox.filter((token) => SANDBOX_TOKENS.includes(token))
  const unknown = options.sandbox.filter((token) => !SANDBOX_TOKENS.includes(token))
  if (unknown.length > 0) {
    warnings.push(`These sandbox tokens are not recognised: ${unknown.join(', ')}.`)
  }
  if (sandbox.length === 0) {
    warnings.push(
      'Without a sandbox attribute the framed page runs with full privileges — add at least allow-scripts and allow-same-origin.',
    )
  }
  if (sandbox.includes('allow-scripts') && sandbox.includes('allow-same-origin')) {
    warnings.push(
      'allow-scripts together with allow-same-origin lets the framed page remove its own sandbox. Drop allow-same-origin unless the frame really needs its own origin.',
    )
  }

  const width = options.width.trim()
  const height = options.height.trim()
  if (width !== '' && !/^\d+(px|%)?$/.test(width)) {
    warnings.push('The width should be a number of pixels or a percentage.')
  }
  if (height !== '' && !/^\d+(px|%)?$/.test(height)) {
    warnings.push('The height should be a number of pixels or a percentage.')
  }

  const allow = options.allow.trim()
  const referrerPolicy = options.referrerPolicy.trim()
  if (referrerPolicy !== '' && !/^[a-z-]+$/.test(referrerPolicy)) {
    warnings.push('The referrerpolicy should be one of no-referrer, same-origin, strict-origin or strict-origin-when-cross-origin.')
  }

  const attributes: string[] = []
  attributes.push(`src="${escapeAttribute(src)}"`)
  if (width !== '') attributes.push(`width="${escapeAttribute(width)}"`)
  if (height !== '') attributes.push(`height="${escapeAttribute(height)}"`)
  if (title !== '') attributes.push(`title="${escapeAttribute(title)}"`)
  if (allow !== '') attributes.push(`allow="${escapeAttribute(allow)}"`)
  if (sandbox.length > 0) attributes.push(`sandbox="${sandbox.join(' ')}"`)
  if (options.loading === 'lazy') attributes.push('loading="lazy"')
  if (referrerPolicy !== '') attributes.push(`referrerpolicy="${escapeAttribute(referrerPolicy)}"`)
  if (options.allowFullscreen) attributes.push('allowfullscreen')
  if (options.name.trim() !== '') attributes.push(`name="${escapeAttribute(options.name.trim())}"`)
  if (options.className.trim() !== '') attributes.push(`class="${escapeAttribute(options.className.trim())}"`)

  const snippet = ['<iframe', ...attributes.map((attribute) => `  ${attribute}`), '></iframe>'].join('\n')

  return { snippet, errors, warnings }
}
