import { useEffect } from 'react'

import { TOOL_COUNT } from '@/tools/registry'

const SITE_NAME = 'OpenKit'
const DEFAULT_DESCRIPTION =
  `${TOOL_COUNT} free online tools for your everyday work. Convert files, edit images, format code, manage data, generate content, and much more. No signup. No subscriptions. Just tools.`
const DEFAULT_OG = '/og-default.svg'

function upsertMeta(selector: string, attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(selector)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function upsertLink(rel: string, href: string) {
  let element = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', rel)
    document.head.appendChild(element)
  }
  element.setAttribute('href', href)
}

export interface SeoOptions {
  title: string
  description?: string
  /** Path-only canonical, e.g. `/tools/json-formatter`. */
  path?: string
  /** Absolute or root-relative URL of the social preview image. */
  image?: string
  type?: 'website' | 'article'
  /** Structured data (JSON-LD) describing this page. */
  jsonLd?: Record<string, unknown>
  noindex?: boolean
}

/**
 * Per-page SEO metadata: unique title, meta description, Open Graph, Twitter
 * card, canonical URL and optional JSON-LD.
 */
export function useSeo({
  title,
  description = DEFAULT_DESCRIPTION,
  path,
  image = DEFAULT_OG,
  type = 'website',
  jsonLd,
  noindex = false,
}: SeoOptions) {
  useEffect(() => {
    const fullTitle = title === SITE_NAME ? title : `${title} — ${SITE_NAME}`
    document.title = fullTitle

    upsertMeta('meta[name="description"]', 'name', 'description', description)
    upsertMeta('meta[name="robots"]', 'name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow')

    upsertMeta('meta[property="og:site_name"]', 'property', 'og:site_name', SITE_NAME)
    upsertMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle)
    upsertMeta('meta[property="og:description"]', 'property', 'og:description', description)
    upsertMeta('meta[property="og:type"]', 'property', 'og:type', type)
    upsertMeta('meta[property="og:url"]', 'property', 'og:url', absolute(path ?? ''))
    upsertMeta('meta[property="og:image"]', 'property', 'og:image', absolute(image))

    upsertMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image')
    upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle)
    upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description)
    upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', absolute(image))

    if (path) upsertLink('canonical', absolute(path))

    const scriptId = 'openkit-jsonld'
    document.getElementById(scriptId)?.remove()
    if (jsonLd) {
      const script = document.createElement('script')
      script.type = 'application/ld+json'
      script.id = scriptId
      script.textContent = JSON.stringify(jsonLd)
      document.head.appendChild(script)
    }
  }, [title, description, path, image, type, jsonLd, noindex])
}

/** Resolve a path to an absolute URL using the canonical origin. */
export function absolute(path: string): string {
  if (/^https?:\/\//i.test(path)) return path
  const fallback =
    (import.meta.env.VITE_SITE_URL as string | undefined) ??
    'https://outgoing-mongoose-664.convex.site'
  const origin = typeof window === 'undefined' ? fallback.replace(/\/+$/, '') : window.location.origin
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`
}
