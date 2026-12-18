import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, SubHead, Toggle, escapeHtml, truncate, urlError } from './shared'

/**
 * Meta tag, Open Graph and Twitter Card generators.
 *
 * One module serves three catalogue entries; the component branches on
 * `tool.id` so a single lazy chunk covers all of them.
 */

const TITLE_LIMIT = 60
const DESC_LIMIT = 155

interface MetaState {
  title: string
  description: string
  url: string
  siteName: string
  author: string
  keywords: string
  viewport: string
  themeColor: string
  robots: string
  includeOg: boolean
  includeTwitter: boolean
}

const META_DEFAULTS: MetaState = {
  title: 'How to Choose the Right Running Shoes',
  description:
    'A practical guide to picking running shoes that fit your gait, budget and weekly mileage.',
  url: 'https://example.com/blog/running-shoes',
  siteName: 'Trail Journal',
  author: 'Alex Rivera',
  keywords: 'running shoes, trail running, shoe fitting',
  viewport: 'width=device-width, initial-scale=1',
  themeColor: '#ffffff',
  robots: 'index, follow',
  includeOg: true,
  includeTwitter: true,
}

interface OgState {
  title: string
  description: string
  image: string
  url: string
  type: string
  siteName: string
  locale: string
  imageWidth: string
  imageHeight: string
  imageAlt: string
  publishedTime: string
  articleAuthor: string
  showArticle: boolean
}

const OG_DEFAULTS: OgState = {
  title: 'How to Choose the Right Running Shoes',
  description:
    'A practical guide to picking running shoes that fit your gait, budget and weekly mileage.',
  image: 'https://example.com/img/running-shoes-1200x630.jpg',
  url: 'https://example.com/blog/running-shoes',
  type: 'article',
  siteName: 'Trail Journal',
  locale: 'en_US',
  imageWidth: '1200',
  imageHeight: '630',
  imageAlt: 'A pair of trail running shoes on a rocky path',
  publishedTime: '2026-01-15',
  articleAuthor: 'Alex Rivera',
  showArticle: true,
}

interface TwitterState {
  title: string
  description: string
  image: string
  site: string
  siteHandle: string
  creatorHandle: string
  card: string
}

const TWITTER_DEFAULTS: TwitterState = {
  title: 'How to Choose the Right Running Shoes',
  description:
    'A practical guide to picking running shoes that fit your gait, budget and weekly mileage.',
  image: 'https://example.com/img/running-shoes-1200x630.jpg',
  site: 'Trail Journal',
  siteHandle: '@trailjournal',
  creatorHandle: '@alexrivera',
  card: 'summary_large_image',
}

function MetaTagGenerator() {
  const id = useId()
  const [state, setState] = useState<MetaState>(META_DEFAULTS)

  const set = <K extends keyof MetaState>(key: K, value: MetaState[K]) =>
    setState((prev) => ({ ...prev, [key]: value }))

  const urlProblem = urlError(state.url)

  const tags = useMemo(() => {
    const lines: string[] = []
    lines.push(`<title>${escapeHtml(state.title)}</title>`)
    if (state.description) {
      lines.push(`<meta name="description" content="${escapeHtml(state.description)}" />`)
    }
    if (state.author) {
      lines.push(`<meta name="author" content="${escapeHtml(state.author)}" />`)
    }
    if (state.keywords) {
      lines.push(`<meta name="keywords" content="${escapeHtml(state.keywords)}" />`)
    }
    if (state.robots) {
      lines.push(`<meta name="robots" content="${escapeHtml(state.robots)}" />`)
    }
    if (state.viewport) {
      lines.push(`<meta name="viewport" content="${escapeHtml(state.viewport)}" />`)
    }
    if (state.themeColor) {
      lines.push(`<meta name="theme-color" content="${escapeHtml(state.themeColor)}" />`)
    }
    if (state.url && !urlProblem) {
      lines.push(`<link rel="canonical" href="${escapeHtml(state.url)}" />`)
    }
    if (state.includeOg) {
      lines.push('')
      lines.push('<!-- Open Graph -->')
      lines.push(`<meta property="og:title" content="${escapeHtml(state.title)}" />`)
      if (state.description) {
        lines.push(`<meta property="og:description" content="${escapeHtml(state.description)}" />`)
      }
      if (state.url && !urlProblem) {
        lines.push(`<meta property="og:url" content="${escapeHtml(state.url)}" />`)
      }
      lines.push(`<meta property="og:type" content="website" />`)
      if (state.siteName) {
        lines.push(`<meta property="og:site_name" content="${escapeHtml(state.siteName)}" />`)
      }
    }
    if (state.includeTwitter) {
      lines.push('')
      lines.push('<!-- Twitter Card -->')
      lines.push(`<meta name="twitter:card" content="summary_large_image" />`)
      lines.push(`<meta name="twitter:title" content="${escapeHtml(state.title)}" />`)
      if (state.description) {
        lines.push(`<meta name="twitter:description" content="${escapeHtml(state.description)}" />`)
      }
    }
    return lines.join('\n')
  }, [state, urlProblem])

  const titleTooLong = state.title.length > TITLE_LIMIT
  const descTooLong = state.description.length > DESC_LIMIT

  return (
    <ToolShell
      inputTitle="Page details"
      outputTitle="Generated tags"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Page title"
            htmlFor={`${id}-title`}
            count={state.title.length}
            max={TITLE_LIMIT}
            warn={titleTooLong}
            hint="Aim for 50–60 characters. Google truncates longer titles."
          >
            <ToolInput
              id={`${id}-title`}
              value={state.title}
              onChange={(v) => set('title', v)}
              placeholder="Your page title"
            />
          </Field>

          <Field
            label="Meta description"
            htmlFor={`${id}-desc`}
            count={state.description.length}
            max={DESC_LIMIT}
            warn={descTooLong}
            hint="Around 150–160 characters. This becomes the search snippet."
          >
            <ToolInput
              id={`${id}-desc`}
              value={state.description}
              onChange={(v) => set('description', v)}
              placeholder="A one-sentence summary of the page"
            />
          </Field>

          <Field label="Page URL" htmlFor={`${id}-url`} hint="Used for the canonical link and og:url.">
            <ToolInput
              id={`${id}-url`}
              value={state.url}
              onChange={(v) => set('url', v)}
              placeholder="https://example.com/page"
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Site name" htmlFor={`${id}-site`}>
              <ToolInput
                id={`${id}-site`}
                value={state.siteName}
                onChange={(v) => set('siteName', v)}
                placeholder="Example Site"
              />
            </Field>
            <Field label="Author" htmlFor={`${id}-author`}>
              <ToolInput
                id={`${id}-author`}
                value={state.author}
                onChange={(v) => set('author', v)}
                placeholder="Jane Doe"
              />
            </Field>
          </div>

          <Field label="Keywords" htmlFor={`${id}-keywords`} hint="Comma separated. Optional in modern SEO.">
            <ToolInput
              id={`${id}-keywords`}
              value={state.keywords}
              onChange={(v) => set('keywords', v)}
              placeholder="keyword one, keyword two"
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Robots" htmlFor={`${id}-robots`} hint="e.g. index, follow">
              <ToolInput
                id={`${id}-robots`}
                value={state.robots}
                onChange={(v) => set('robots', v)}
                placeholder="index, follow"
              />
            </Field>
            <Field label="Theme colour" htmlFor={`${id}-theme`} hint="Any CSS colour value.">
              <ToolInput
                id={`${id}-theme`}
                value={state.themeColor}
                onChange={(v) => set('themeColor', v)}
                placeholder="#ffffff"
              />
            </Field>
          </div>

          <Field label="Viewport" htmlFor={`${id}-viewport`}>
            <ToolInput
              id={`${id}-viewport`}
              value={state.viewport}
              onChange={(v) => set('viewport', v)}
              placeholder="width=device-width, initial-scale=1"
            />
          </Field>

          <SubHead>Include social tags</SubHead>
          <div className="flex flex-wrap gap-4">
            <Toggle
              id={`${id}-og`}
              label="Open Graph"
              checked={state.includeOg}
              onChange={(v) => set('includeOg', v)}
              hint="Used by Facebook, LinkedIn and most chat apps."
            />
            <Toggle
              id={`${id}-tw`}
              label="Twitter card"
              checked={state.includeTwitter}
              onChange={(v) => set('includeTwitter', v)}
              hint="Used by X (Twitter) and Slack."
            />
          </div>

          <Button variant="secondary" onClick={() => setState(META_DEFAULTS)}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          {urlProblem && (
            <ErrorState
              title="Check the page URL"
              message={urlProblem}
              onRetry={() => set('url', '')}
            />
          )}

          <StatRow>
            <StatBox
              label="Tags"
              value={tags.split('\n').filter((l) => /^<(meta|title|link)\b/.test(l)).length}
              tone="yellow"
            />
            <StatBox label="Title" value={`${state.title.length} ch`} tone="blue" hint="60 recommended" />
            <StatBox label="Description" value={`${state.description.length} ch`} tone="coral" hint="155 recommended" />
            <StatBox
              label="Title preview"
              value={truncate(state.title, TITLE_LIMIT) || '—'}
              hint="As a search result would show it"
            />
          </StatRow>

          <div className="border-2 border-ink bg-card p-4">
            <p className="truncate text-xs text-ink-400">
              {state.url || 'example.com/page'}
            </p>
            <p className="mt-0.5 font-display text-lg leading-snug text-[#1a0dab]">
              {state.title || 'Your page title'}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-700">
              {state.description || 'Your meta description will appear here.'}
            </p>
          </div>

          {titleTooLong && (
            <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
              The title is {state.title.length - TITLE_LIMIT} characters over the recommended limit and will
              likely be cut off in search results.
            </p>
          )}
          {descTooLong && (
            <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
              The description is {state.description.length - DESC_LIMIT} characters over the recommended limit
              and will be truncated in search results.
            </p>
          )}

          <ToolOutput
            value={tags}
            downloadName="meta-tags.html"
            mime="text/html;charset=utf-8"
            copyLabel="Copy tags"
            emptyMessage="Fill in the page details to generate tags."
          />
        </>
      }
    />
  )
}

function OpenGraphGenerator() {
  const id = useId()
  const [state, setState] = useState<OgState>(OG_DEFAULTS)

  const set = <K extends keyof OgState>(key: K, value: OgState[K]) =>
    setState((prev) => ({ ...prev, [key]: value }))

  const urlProblem = urlError(state.url)
  const imageProblem = urlError(state.image)

  const tags = useMemo(() => {
    const lines: string[] = []
    lines.push(`<meta property="og:title" content="${escapeHtml(state.title)}" />`)
    if (state.description) {
      lines.push(`<meta property="og:description" content="${escapeHtml(state.description)}" />`)
    }
    if (state.image && !imageProblem) {
      lines.push(`<meta property="og:image" content="${escapeHtml(state.image)}" />`)
    }
    if (state.url && !urlProblem) {
      lines.push(`<meta property="og:url" content="${escapeHtml(state.url)}" />`)
    }
    lines.push(`<meta property="og:type" content="${escapeHtml(state.type)}" />`)
    if (state.siteName) {
      lines.push(`<meta property="og:site_name" content="${escapeHtml(state.siteName)}" />`)
    }
    if (state.locale) {
      lines.push(`<meta property="og:locale" content="${escapeHtml(state.locale)}" />`)
    }
    if (state.imageWidth) {
      lines.push(`<meta property="og:image:width" content="${escapeHtml(state.imageWidth)}" />`)
    }
    if (state.imageHeight) {
      lines.push(`<meta property="og:image:height" content="${escapeHtml(state.imageHeight)}" />`)
    }
    if (state.imageAlt) {
      lines.push(`<meta property="og:image:alt" content="${escapeHtml(state.imageAlt)}" />`)
    }
    if (state.type === 'article' && state.showArticle) {
      if (state.publishedTime) {
        lines.push(
          `<meta property="article:published_time" content="${escapeHtml(state.publishedTime)}" />`,
        )
      }
      if (state.articleAuthor) {
        lines.push(`<meta property="article:author" content="${escapeHtml(state.articleAuthor)}" />`)
      }
    }
    return lines.join('\n')
  }, [state, urlProblem, imageProblem])

  return (
    <ToolShell
      inputTitle="Social card details"
      outputTitle="Open Graph tags"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="og:title"
            htmlFor={`${id}-title`}
            count={state.title.length}
            max={TITLE_LIMIT}
            warn={state.title.length > TITLE_LIMIT}
          >
            <ToolInput id={`${id}-title`} value={state.title} onChange={(v) => set('title', v)} />
          </Field>
          <Field
            label="og:description"
            htmlFor={`${id}-desc`}
            count={state.description.length}
            max={DESC_LIMIT}
            warn={state.description.length > DESC_LIMIT}
          >
            <ToolInput id={`${id}-desc`} value={state.description} onChange={(v) => set('description', v)} />
          </Field>
          <Field label="og:image (URL)" htmlFor={`${id}-image`} hint="Absolute URL to a 1200×630 image.">
            <ToolInput id={`${id}-image`} value={state.image} onChange={(v) => set('image', v)} />
          </Field>
          <Field label="og:url" htmlFor={`${id}-url`}>
            <ToolInput id={`${id}-url`} value={state.url} onChange={(v) => set('url', v)} />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="og:type" htmlFor={`${id}-type`}>
              <select
                id={`${id}-type`}
                className="select"
                value={state.type}
                onChange={(e) => set('type', e.target.value)}
              >
                <option value="website">website</option>
                <option value="article">article</option>
                <option value="profile">profile</option>
                <option value="music">music</option>
                <option value="video">video</option>
              </select>
            </Field>
            <Field label="og:site_name" htmlFor={`${id}-sitename`}>
              <ToolInput id={`${id}-sitename`} value={state.siteName} onChange={(v) => set('siteName', v)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="og:locale" htmlFor={`${id}-locale`}>
              <ToolInput id={`${id}-locale`} value={state.locale} onChange={(v) => set('locale', v)} placeholder="en_US" />
            </Field>
            <Field label="Image width" htmlFor={`${id}-w`}>
              <ToolInput id={`${id}-w`} value={state.imageWidth} onChange={(v) => set('imageWidth', v)} placeholder="1200" />
            </Field>
            <Field label="Image height" htmlFor={`${id}-h`}>
              <ToolInput id={`${id}-h`} value={state.imageHeight} onChange={(v) => set('imageHeight', v)} placeholder="630" />
            </Field>
          </div>
          <Field label="og:image:alt" htmlFor={`${id}-alt`} hint="Describe the image for people who cannot see it.">
            <ToolInput id={`${id}-alt`} value={state.imageAlt} onChange={(v) => set('imageAlt', v)} />
          </Field>

          {state.type === 'article' && (
            <>
              <SubHead>Article details</SubHead>
              <Toggle
                id={`${id}-article`}
                label="Include article tags"
                checked={state.showArticle}
                onChange={(v) => set('showArticle', v)}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="article:published_time" htmlFor={`${id}-published`}>
                  <ToolInput
                    id={`${id}-published`}
                    value={state.publishedTime}
                    onChange={(v) => set('publishedTime', v)}
                    placeholder="2026-01-15T09:00:00Z"
                  />
                </Field>
                <Field label="article:author" htmlFor={`${id}-aauthor`}>
                  <ToolInput
                    id={`${id}-aauthor`}
                    value={state.articleAuthor}
                    onChange={(v) => set('articleAuthor', v)}
                    placeholder="Alex Rivera"
                  />
                </Field>
              </div>
            </>
          )}

          <Button variant="secondary" onClick={() => setState(OG_DEFAULTS)}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          {(urlProblem || imageProblem) && (
            <ErrorState
              title="Check the URLs"
              message={urlProblem ?? imageProblem ?? ''}
              onRetry={() => set('url', '')}
            />
          )}
          <StatRow>
            <StatBox label="Tags" value={tags.split('\n').length} tone="yellow" />
            <StatBox label="Title" value={`${state.title.length} ch`} tone="blue" />
            <StatBox label="Description" value={`${state.description.length} ch`} tone="coral" />
            <StatBox label="Type" value={state.type} tone="mint" />
          </StatRow>

          <div className="border-2 border-ink bg-card">
            <div className="flex h-32 items-center justify-center border-b-2 border-ink bg-accent-blue/30 px-3 text-center text-xs text-ink-600">
              {state.image ? (
                <span className="font-mono break-all">
                  {state.image}
                  {state.imageWidth && state.imageHeight
                    ? ` (${state.imageWidth}×${state.imageHeight})`
                    : ''}
                </span>
              ) : (
                'No og:image set — the card shows a blank image area.'
              )}
            </div>
            <div className="p-3">
              <p className="text-xs uppercase tracking-wide text-ink-400">{state.siteName || 'Site name'}</p>
              <p className="mt-0.5 font-display text-base font-bold leading-snug">
                {state.title || 'og:title'}
              </p>
              <p className="mt-1 text-sm text-ink-600">
                {state.description || 'og:description'}
              </p>
            </div>
          </div>

          <ToolOutput
            value={tags}
            downloadName="open-graph.html"
            mime="text/html;charset=utf-8"
            copyLabel="Copy tags"
          />
        </>
      }
    />
  )
}

function TwitterCardGenerator() {
  const id = useId()
  const [state, setState] = useState<TwitterState>(TWITTER_DEFAULTS)

  const set = <K extends keyof TwitterState>(key: K, value: TwitterState[K]) =>
    setState((prev) => ({ ...prev, [key]: value }))

  const imageProblem = urlError(state.image)

  const tags = useMemo(() => {
    const lines: string[] = []
    lines.push(`<meta name="twitter:card" content="${escapeHtml(state.card)}" />`)
    lines.push(`<meta name="twitter:title" content="${escapeHtml(state.title)}" />`)
    if (state.description) {
      lines.push(`<meta name="twitter:description" content="${escapeHtml(state.description)}" />`)
    }
    if (state.image && !imageProblem) {
      lines.push(`<meta name="twitter:image" content="${escapeHtml(state.image)}" />`)
    }
    const siteHandle = state.siteHandle.trim()
    if (siteHandle) {
      lines.push(`<meta name="twitter:site" content="${escapeHtml(siteHandle)}" />`)
    }
    if (state.creatorHandle) {
      lines.push(`<meta name="twitter:creator" content="${escapeHtml(state.creatorHandle)}" />`)
    }
    return lines.join('\n')
  }, [state, imageProblem])

  const isLarge = state.card === 'summary_large_image'

  return (
    <ToolShell
      inputTitle="Card details"
      outputTitle="Twitter card tags"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Title"
            htmlFor={`${id}-title`}
            count={state.title.length}
            max={TITLE_LIMIT}
            warn={state.title.length > TITLE_LIMIT}
          >
            <ToolInput id={`${id}-title`} value={state.title} onChange={(v) => set('title', v)} />
          </Field>
          <Field
            label="Description"
            htmlFor={`${id}-desc`}
            count={state.description.length}
            max={DESC_LIMIT}
            warn={state.description.length > DESC_LIMIT}
          >
            <ToolInput id={`${id}-desc`} value={state.description} onChange={(v) => set('description', v)} />
          </Field>
          <Field label="Image URL" htmlFor={`${id}-image`} hint="Absolute URL. 2:1 works well for large cards.">
            <ToolInput id={`${id}-image`} value={state.image} onChange={(v) => set('image', v)} />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Site name" htmlFor={`${id}-site`}>
              <ToolInput id={`${id}-site`} value={state.site} onChange={(v) => set('site', v)} placeholder="Trail Journal" />
            </Field>
            <Field label="Card type" htmlFor={`${id}-card`}>
              <select
                id={`${id}-card`}
                className="select"
                value={state.card}
                onChange={(e) => set('card', e.target.value)}
              >
                <option value="summary">summary</option>
                <option value="summary_large_image">summary_large_image</option>
                <option value="app">app</option>
                <option value="player">player</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="twitter:site" htmlFor={`${id}-handle`} hint="The website's @handle.">
              <ToolInput
                id={`${id}-handle`}
                value={state.siteHandle}
                onChange={(v) => set('siteHandle', v)}
                placeholder="@trailjournal"
              />
            </Field>
            <Field label="twitter:creator" htmlFor={`${id}-creator`} hint="The author's @handle.">
              <ToolInput
                id={`${id}-creator`}
                value={state.creatorHandle}
                onChange={(v) => set('creatorHandle', v)}
                placeholder="@alexrivera"
              />
            </Field>
          </div>
          <Button variant="secondary" onClick={() => setState(TWITTER_DEFAULTS)}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          {imageProblem && (
            <ErrorState
              title="Check the image URL"
              message={imageProblem}
              onRetry={() => set('image', '')}
            />
          )}
          <StatRow>
            <StatBox label="Tags" value={tags.split('\n').length} tone="yellow" />
            <StatBox label="Title" value={`${state.title.length} ch`} tone="blue" />
            <StatBox label="Description" value={`${state.description.length} ch`} tone="coral" />
            <StatBox label="Card" value={state.card} tone="mint" />
          </StatRow>

          <div className="border-2 border-ink bg-card">
            {isLarge && (
              <div className="flex h-32 items-center justify-center border-b-2 border-ink bg-accent-blue/30 px-3 text-center text-xs text-ink-600">
                {state.image ? (
                  <span className="font-mono break-all">{state.image}</span>
                ) : (
                  'No image set — large cards look empty without one.'
                )}
              </div>
            )}
            <div className="flex gap-3 p-3">
              {!isLarge && state.image && (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center border-2 border-ink bg-accent-blue/30 p-1 text-center text-[9px] text-ink-600">
                  img
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wide text-ink-400">{state.site || 'Site'}</p>
                <p className="mt-0.5 font-display text-base font-bold leading-snug">
                  {state.title || 'Title'}
                </p>
                <p className="mt-1 text-sm text-ink-600">{state.description || 'Description'}</p>
              </div>
            </div>
          </div>

          <ToolOutput
            value={tags}
            downloadName="twitter-card.html"
            mime="text/html;charset=utf-8"
            copyLabel="Copy tags"
          />
        </>
      }
    />
  )
}

export default function MetaTagsTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'meta-tag-generator':
      return <MetaTagGenerator />
    case 'open-graph-generator':
      return <OpenGraphGenerator />
    case 'twitter-card-generator':
      return <TwitterCardGenerator />
    default:
      return null
  }
}
