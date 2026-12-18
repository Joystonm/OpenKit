import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { decodeEntities, encodeEntities, NAMED_ENTITIES } from './lib/entities'
import type { EncodeOptions } from './lib/entities'
import {
  escapeHtml,
  escapeXml,
  Field,
  ProblemList,
  ProblemRow,
  Segmented,
  SelectField,
  SubHead,
  Toggle,
  urlError,
} from './shared'

/**
 * The Web category's markup tools: entities, sitemaps and the social tag
 * generator.
 */
export default function WebMarkupTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'html-entity-encoder':
      return <HtmlEntityTool />
    case 'sitemap-generator':
      return <SitemapTool />
    case 'og-preview-generator':
      return <OgPreviewTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No web markup tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  5. HTML Entity Encoder / Decoder                                           */
/* -------------------------------------------------------------------------- */

const NON_ASCII_OPTIONS: { value: 'keep' | 'numeric' | 'named'; label: string }[] = [
  { value: 'keep', label: 'Keep as-is' },
  { value: 'numeric', label: 'Numeric (&#233;)' },
  { value: 'named', label: 'Named (&eacute;)' },
]

const ENTITY_DIRECTIONS: { value: 'encode' | 'decode'; label: string }[] = [
  { value: 'encode', label: 'Encode' },
  { value: 'decode', label: 'Decode' },
]

const ENTITY_TOGGLES: { key: keyof EncodeOptions & string; label: string; character: string }[] = [
  { key: 'amp', label: 'Ampersand', character: '&' },
  { key: 'lt', label: 'Less-than', character: '<' },
  { key: 'gt', label: 'Greater-than', character: '>' },
  { key: 'quot', label: 'Double quote', character: '"' },
  { key: 'apos', label: 'Single quote', character: "'" },
]

function HtmlEntityTool() {
  const inputId = useId()
  const [text, setText] = useState('Tom & Jerry <script>alert("x")</script> café')
  const [mode, setMode] = useState<'encode' | 'decode'>('encode')
  const [nonAscii, setNonAscii] = useState<'keep' | 'numeric' | 'named'>('keep')
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    amp: true,
    lt: true,
    gt: true,
    quot: true,
    apos: true,
  })

  const options: EncodeOptions = useMemo(
    () => ({
      amp: toggles.amp ?? true,
      lt: toggles.lt ?? true,
      gt: toggles.gt ?? true,
      quot: toggles.quot ?? true,
      apos: toggles.apos ?? true,
      nonAscii,
    }),
    [nonAscii, toggles],
  )

  const encoded = useMemo(() => encodeEntities(text, options), [options, text])
  const decoded = useMemo(() => decodeEntities(text), [text])
  const output = mode === 'encode' ? encoded : decoded.text

  const stats = useMemo(() => {
    const entities = (output.match(/&(#[Xx]?[0-9A-Fa-f]+|[A-Za-z][A-Za-z0-9]*);/g) ?? []).length
    const named = new Set(
      [...output.matchAll(/&([A-Za-z][A-Za-z0-9]*);/g)].map((match) => match[1]),
    )
    return {
      entities,
      growth: output.length - text.length,
      uniqueNamed: named.size,
      unknown: decoded.unknown.length,
    }
  }, [decoded.unknown.length, output, text.length])

  return (
    <ToolShell
      inputTitle="Text"
      outputTitle="Result"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <Segmented
            legend="Direction"
            value={mode}
            onChange={setMode}
            options={ENTITY_DIRECTIONS}
          />

          <ToolTextArea
            id={inputId}
            label="Input text"
            value={text}
            onChange={setText}
            rows={8}
            placeholder="Text with & < > &quot; characters"
          />

          {mode === 'encode' ? (
            <div className="flex flex-col gap-2">
              <SubHead>Characters to escape</SubHead>
              {ENTITY_TOGGLES.map((toggle) => (
                <Toggle
                  key={toggle.key}
                  id={`${inputId}-${toggle.key}`}
                  label={`${toggle.label}  (${toggle.character})`}
                  checked={toggles[toggle.key] ?? true}
                  onChange={(checked) =>
                    setToggles((current) => ({ ...current, [toggle.key]: checked }))
                  }
                />
              ))}
              <Segmented
                legend="Non-ASCII characters"
                value={nonAscii}
                onChange={setNonAscii}
                options={NON_ASCII_OPTIONS}
                hint="Characters above U+007F are left alone, converted to numbers, or replaced by named entities where one exists."
              />
            </div>
          ) : (
            <p className="hint">
              Named, decimal (&#233;) and hexadecimal (&#xE9;) entities are all decoded.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => setText('')} disabled={text === ''}>
              Clear
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          <StatRow>
            <StatBox label="Entities" value={stats.entities} tone="blue" />
            <StatBox
              label="Size change"
              value={`${stats.growth >= 0 ? '+' : ''}${stats.growth}`}
              tone={stats.growth > 0 ? 'yellow' : 'mint'}
            />
            <StatBox label="Distinct named" value={stats.uniqueNamed} />
            <StatBox
              label="Unknown entities"
              value={stats.unknown}
              tone={stats.unknown > 0 ? 'coral' : 'mint'}
            />
          </StatRow>

          {stats.unknown > 0 && mode === 'decode' && (
            <ProblemList>
              <ProblemRow tone="warn">
                These entities are not in the built-in table and were left unchanged:{' '}
                <span className="font-mono">{decoded.unknown.join(', ')}</span>
              </ProblemRow>
            </ProblemList>
          )}

          <ToolOutput
            value={output}
            emptyMessage="The converted text appears here."
            downloadName="entities.txt"
          />

          <div>
            <SubHead>Common entities</SubHead>
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {['amp', 'lt', 'gt', 'quot', 'apos', 'nbsp', 'copy', 'reg', 'hellip', 'mdash', 'eacute', 'euro'].map(
                (name) => (
                  <div
                    key={name}
                    className="border-2 border-ink-100 px-2 py-1 font-mono text-[12px]"
                  >
                    &amp;{name}; → {NAMED_ENTITIES[name]}
                  </div>
                ),
              )}
            </div>
          </div>
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  11. Sitemap generator                                                      */
/* -------------------------------------------------------------------------- */

const CHANGEFREQ_OPTIONS = [
  { value: 'always', label: 'always' },
  { value: 'hourly', label: 'hourly' },
  { value: 'daily', label: 'daily' },
  { value: 'weekly', label: 'weekly' },
  { value: 'monthly', label: 'monthly' },
  { value: 'yearly', label: 'yearly' },
  { value: 'never', label: 'never' },
]

function SitemapTool() {
  const id = useId()
  const [baseUrl, setBaseUrl] = useState('https://example.com')
  const [paths, setPaths] = useState('/\n/blog/launch-post\n/pricing\n/about')
  const [changeFreq, setChangeFreq] = useState('weekly')
  const [priority, setPriority] = useState('0.8')
  const [lastMod, setLastMod] = useState('')

  const baseError = useMemo(() => urlError(baseUrl), [baseUrl])

  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])

  const entries = useMemo(() => {
    return paths
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '')
      .map((line) => {
        let loc = line
        if (!/^https?:\/\//i.test(line)) {
          const base = baseUrl.trim().replace(/\/+$/, '')
          loc = `${base}${line.startsWith('/') ? '' : '/'}${line}`
        }
        return { loc, source: line }
      })
  }, [baseUrl, paths])

  const invalid = useMemo(
    () => entries.filter((entry) => !/^https?:\/\/[^\s]+$/i.test(entry.loc)),
    [entries],
  )

  const output = useMemo(() => {
    const lines: string[] = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for (const entry of entries) {
      if (!/^https?:\/\/[^\s]+$/i.test(entry.loc)) continue
      lines.push('  <url>')
      lines.push(`    <loc>${escapeXmlText(entry.loc)}</loc>`)
      if (lastMod.trim() !== '') {
        lines.push(`    <lastmod>${lastMod.trim()}</lastmod>`)
      }
      lines.push(`    <changefreq>${changeFreq}</changefreq>`)
      lines.push(`    <priority>${priority}</priority>`)
      lines.push('  </url>')
    }
    lines.push('</urlset>')
    return lines.join('\n')
  }, [changeFreq, entries, lastMod, priority])

  return (
    <ToolShell
      inputTitle="Pages"
      outputTitle="sitemap.xml"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <ToolInput
            id={`${id}-base`}
            label="Base URL"
            value={baseUrl}
            onChange={setBaseUrl}
            placeholder="https://example.com"
            hint="Relative paths are joined to this base."
          />

          <Field
            label="Paths"
            htmlFor={`${id}-paths`}
            hint="One path per line. Full URLs are also accepted."
          >
            <textarea
              id={`${id}-paths`}
              className="textarea font-mono text-[13px]"
              rows={8}
              value={paths}
              onChange={(e) => setPaths(e.target.value)}
              placeholder="/\n/about"
            />
          </Field>

          <SelectField
            label="Change frequency"
            htmlFor={`${id}-freq`}
            value={changeFreq}
            options={CHANGEFREQ_OPTIONS}
            onChange={setChangeFreq}
          />

          <Field label="Priority" htmlFor={`${id}-priority`} hint="Between 0.0 and 1.0.">
            <input
              id={`${id}-priority`}
              type="number"
              min={0}
              max={1}
              step={0.1}
              className="input"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            />
          </Field>

          <ToolInput
            id={`${id}-lastmod`}
            label="Last modified date"
            value={lastMod}
            onChange={setLastMod}
            placeholder={today}
            hint="Leave blank to omit the lastmod tag. Format: YYYY-MM-DD."
          />
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {baseError && <ErrorState title="Check the base URL" message={baseError} />}
          {invalid.length > 0 && (
            <ProblemList>
              {invalid.map((entry) => (
                <ProblemRow key={entry.source} tone="error">
                  "{entry.source}" does not produce a valid absolute URL and was skipped.
                </ProblemRow>
              ))}
            </ProblemList>
          )}
          <StatRow>
            <StatBox label="URLs" value={entries.length - invalid.length} tone="blue" />
            <StatBox label="Skipped" value={invalid.length} tone={invalid.length > 0 ? 'coral' : 'mint'} />
            <StatBox label="Change freq" value={changeFreq} tone="yellow" />
            <StatBox label="Priority" value={priority} tone="mint" />
          </StatRow>
          <ToolOutput
            value={output}
            emptyMessage="The sitemap XML appears here."
            downloadName="sitemap.xml"
            mime="application/xml;charset=utf-8"
          />
        </div>
      }
    />
  )
}

/** Escape text for inclusion in XML character data. */
function escapeXmlText(value: string): string {
  return escapeXml(value)
}


/* -------------------------------------------------------------------------- */
/*  12. Open Graph preview generator                                           */
/* -------------------------------------------------------------------------- */

const OG_TYPE_OPTIONS = [
  { value: 'website', label: 'website' },
  { value: 'article', label: 'article' },
  { value: 'profile', label: 'profile' },
  { value: 'video.other', label: 'video.other' },
]

const TWITTER_CARD_OPTIONS = [
  { value: 'summary', label: 'summary' },
  { value: 'summary_large_image', label: 'summary_large_image' },
  { value: 'player', label: 'player' },
]

function OgPreviewTool() {
  const id = useId()
  const [title, setTitle] = useState('How we cut our build time by 60%')
  const [description, setDescription] = useState('A practical walkthrough of the caching changes that sped up our CI pipeline.')
  const [image, setImage] = useState('https://example.com/og-cover.png')
  const [url, setUrl] = useState('https://example.com/blog/build-time')
  const [type, setType] = useState('article')
  const [siteName, setSiteName] = useState('Example Blog')
  const [locale, setLocale] = useState('en_GB')
  const [twitterCard, setTwitterCard] = useState('summary_large_image')
  const [twitterSite, setTwitterSite] = useState('@example')
  const [twitterTitle, setTwitterTitle] = useState('')
  const [twitterDescription, setTwitterDescription] = useState('')
  const [twitterImage, setTwitterImage] = useState('')

  const tags = useMemo(() => {
    const lines: string[] = []
    const add = (property: string, content: string) => {
      if (content.trim() === '') return
      // Open Graph uses `property`, Twitter cards use `name`.
      const attribute = property.startsWith('twitter:') ? 'name' : 'property'
      lines.push(
        `<meta ${attribute}="${property}" content="${escapeAttribute(content.trim())}" />`,
      )
    }
    add('og:title', title)
    add('og:description', description)
    add('og:image', image)
    add('og:url', url)
    add('og:type', type)
    add('og:site_name', siteName)
    add('og:locale', locale)
    add('twitter:card', twitterCard)
    add('twitter:site', twitterSite)
    add('twitter:title', twitterTitle || title)
    add('twitter:description', twitterDescription || description)
    add('twitter:image', twitterImage || image)
    return lines.join('\n')
  }, [
    description,
    image,
    locale,
    siteName,
    title,
    twitterCard,
    twitterDescription,
    twitterImage,
    twitterSite,
    twitterTitle,
    type,
    url,
  ])

  const urlProblem = useMemo(() => urlError(url), [url])
  const imageProblem = useMemo(() => urlError(image), [image])

  return (
    <ToolShell
      inputTitle="Card details"
      outputTitle="Tags & preview"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <Field label="Title" htmlFor={`${id}-title`} count={title.length} max={60} warn={title.length > 60}>
            <input
              id={`${id}-title`}
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Page title"
            />
          </Field>

          <Field
            label="Description"
            htmlFor={`${id}-description`}
            count={description.length}
            max={200}
            warn={description.length > 200}
          >
            <textarea
              id={`${id}-description`}
              className="textarea"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A short summary"
            />
          </Field>

          <ToolInput
            id={`${id}-image`}
            label="Image URL"
            value={image}
            onChange={setImage}
            placeholder="https://example.com/og-cover.png"
            hint="The preview below shows the URL as text — the image is never fetched."
          />

          <ToolInput
            id={`${id}-url`}
            label="Canonical URL"
            value={url}
            onChange={setUrl}
            placeholder="https://example.com/page"
          />

          <SelectField
            label="Type"
            htmlFor={`${id}-type`}
            value={type}
            options={OG_TYPE_OPTIONS}
            onChange={setType}
          />

          <ToolInput
            id={`${id}-site`}
            label="Site name"
            value={siteName}
            onChange={setSiteName}
          />

          <ToolInput
            id={`${id}-locale`}
            label="Locale"
            value={locale}
            onChange={setLocale}
            placeholder="en_GB"
          />

          <div className="border-t-2 border-ink-100 pt-3">
            <SubHead>Twitter card</SubHead>
            <div className="mt-2 flex flex-col gap-3">
              <SelectField
                label="Card type"
                htmlFor={`${id}-card`}
                value={twitterCard}
                options={TWITTER_CARD_OPTIONS}
                onChange={setTwitterCard}
              />
              <ToolInput
                id={`${id}-tw-site`}
                label="Site handle"
                value={twitterSite}
                onChange={setTwitterSite}
                placeholder="@example"
              />
              <ToolInput
                id={`${id}-tw-title`}
                label="Title override"
                value={twitterTitle}
                onChange={setTwitterTitle}
                placeholder="Falls back to the Open Graph title"
              />
              <ToolInput
                id={`${id}-tw-desc`}
                label="Description override"
                value={twitterDescription}
                onChange={setTwitterDescription}
                placeholder="Falls back to the Open Graph description"
              />
              <ToolInput
                id={`${id}-tw-image`}
                label="Image override"
                value={twitterImage}
                onChange={setTwitterImage}
                placeholder="Falls back to the Open Graph image"
              />
            </div>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {urlProblem && <ErrorState title="Check the canonical URL" message={urlProblem} />}
          {imageProblem && <ErrorState title="Check the image URL" message={imageProblem} />}

          <StatRow>
            <StatBox
              label="Title length"
              value={title.length}
              tone={title.length > 60 ? 'coral' : 'mint'}
              hint="60 characters is the usual limit"
            />
            <StatBox
              label="Description length"
              value={description.length}
              tone={description.length > 200 ? 'coral' : 'mint'}
              hint="200 characters is the usual limit"
            />
            <StatBox label="Tags" value={tags.split('\n').filter((line) => line !== '').length} tone="blue" />
            <StatBox label="Type" value={type} tone="yellow" />
          </StatRow>

          <div>
            <SubHead>Preview</SubHead>
            <div className="mt-2 border-2 border-ink bg-card p-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div
                  role="img"
                  className="flex h-32 w-full shrink-0 items-center justify-center border-2 border-dashed border-ink-200 bg-card px-2 text-center font-mono text-[11px] text-ink-400 sm:w-48"
                  aria-label={`Image placeholder for ${image || 'no image URL'}`}
                >
                  {image || 'No image URL'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] uppercase tracking-wide text-ink-400">
                    {siteName || 'example.com'}
                  </div>
                  <div className="font-display text-base font-bold leading-tight">{title || 'Untitled'}</div>
                  <div className="mt-1 text-sm text-ink-600">{description || 'No description'}</div>
                </div>
              </div>
            </div>
          </div>

          <ToolOutput
            value={tags}
            emptyMessage="The meta tags appear here."
            downloadName="open-graph-tags.html"
            mime="text/html;charset=utf-8"
          />
        </div>
      }
    />
  )
}

/** Escape a value for use inside a double-quoted HTML attribute. */
function escapeAttribute(value: string): string {
  return escapeHtml(value)
}
