import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Link2 } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import {
  PREVIEW_PLATFORMS,
  defaultTitle,
  parsePreviewUrl,
  previewLines,
  truncate,
  type PreviewPlatform,
} from './lib/link-preview'

/**
 * Link Preview Mockup — shows how a link card will look when it is pasted
 * into a chat app or posted on X.
 *
 * The page is never fetched: the visitor types the title and description
 * themselves and the tool draws the card from that. The image is loaded from
 * the local file the visitor picks, so nothing is uploaded.
 */

const TITLE_LIMIT = 70
const DESCRIPTION_LIMIT = 200

/** The mock meta tags a page needs for the card to render properly. */
function metaTags(host: string, url: string, title: string, description: string, image: string): string {
  const lines = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:site_name" content="${host}" />`,
    `<meta property="og:title" content="${title}" />`,
  ]
  if (description) lines.push(`<meta property="og:description" content="${description}" />`)
  if (image) lines.push(`<meta property="og:image" content="${image}" />`)
  lines.push(`<meta name="twitter:card" content="summary_large_image" />`)
  lines.push(`<meta name="twitter:title" content="${title}" />`)
  if (description) lines.push(`<meta name="twitter:description" content="${description}" />`)
  if (image) lines.push(`<meta name="twitter:image" content="${image}" />`)
  return `<title>${title}</title>\n${lines.join('\n')}`
}

export default function LinkPreviewMockupTool(_props: ToolComponentProps) {
  const [url, setUrl] = useState('https://example.com/blog/why-local-first-apps-win')
  const [title, setTitle] = useState('Why local-first apps win')
  const [description, setDescription] = useState(
    'Your notes should not need a network connection. Here is what we learned building a local-first editor.',
  )
  const [platform, setPlatform] = useState<PreviewPlatform>('x')
  const [imageName, setImageName] = useState<string | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)

  const parsed = useMemo(() => parsePreviewUrl(url), [url])

  const host = parsed.ok ? parsed.value.host : ''
  const path = useMemo(() => {
    if (!parsed.ok) return ''
    try {
      return new URL(parsed.value.href).pathname
    } catch {
      return ''
    }
  }, [parsed])

  const lines = useMemo(
    () => previewLines({ host, path, title, description }),
    [description, host, path, title],
  )

  const shownTitle = truncate(title, TITLE_LIMIT)
  const shownDescription = truncate(description, DESCRIPTION_LIMIT)

  const tags = useMemo(() => {
    if (!parsed.ok) return ''
    return metaTags(host, parsed.value.href, title, description, imageUrl ?? '')
  }, [description, host, imageUrl, parsed, title])

  const handleImage = (file: File | undefined) => {
    if (!file) return
    if (imageUrl) URL.revokeObjectURL(imageUrl)
    setImageUrl(URL.createObjectURL(file))
    setImageName(file.name)
  }

  const reset = () => {
    setUrl('https://example.com/blog/why-local-first-apps-win')
    setTitle('Why local-first apps win')
    setDescription(
      'Your notes should not need a network connection. Here is what we learned building a local-first editor.',
    )
    setPlatform('x')
    if (imageUrl) URL.revokeObjectURL(imageUrl)
    setImageUrl(null)
    setImageName(null)
  }

  return (
    <ToolShell
      inputTitle="Link"
      outputTitle="Card preview"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <ToolInput
            label="Link"
            id="preview-url"
            value={url}
            onChange={setUrl}
            placeholder="https://example.com/page"
            hint="The domain is read from the link. The page itself is never loaded."
          />

          {!parsed.ok && (
            <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-xs">{parsed.message}</p>
          )}

          <ToolInput
            label="Title"
            id="preview-title"
            value={title}
            onChange={setTitle}
            placeholder={host ? defaultTitle(host) : 'The page title'}
            hint={`${title.length} characters — cards cut off around ${TITLE_LIMIT}.`}
          />

          <div>
            <label className="label" htmlFor="preview-description">
              Description
            </label>
            <textarea
              id="preview-description"
              className="textarea"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="One or two lines about the page"
            />
            <p className="hint mt-1">
              {description.length} characters — cards cut off around {DESCRIPTION_LIMIT}.
            </p>
          </div>

          <div>
            <p className="label">Image</p>
            <input
              type="file"
              accept="image/*"
              className="input file:mr-3 file:border-0 file:bg-accent-yellow file:px-3 file:py-1 file:font-display file:text-xs file:font-bold"
              onChange={(event) => handleImage(event.target.files?.[0])}
            />
            <p className="hint mt-1">
              {imageName
                ? `Showing “${imageName}”. The file stays on your machine.`
                : 'Optional. The file is read in your browser and never uploaded.'}
            </p>
          </div>

          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          {!parsed.ok ? (
            <EmptyState
              icon={<Link2 className="h-6 w-6" aria-hidden />}
              title="No link yet"
              description="Enter a valid http or https link to see the card."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Host" value={host} tone="blue" />
                <StatBox label="Title" value={`${title.length} chars`} tone="yellow" />
                <StatBox label="Description" value={`${description.length} chars`} tone="mint" />
                <StatBox label="Path" value={path || '/'} />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                {PREVIEW_PLATFORMS.map((entry) => (
                  <Button
                    key={entry.value}
                    size="sm"
                    variant={platform === entry.value ? 'primary' : 'secondary'}
                    onClick={() => setPlatform(entry.value)}
                  >
                    {entry.label}
                  </Button>
                ))}
              </div>

              {platform === 'x' && (
                <div className="border-2 border-ink bg-white p-3">
                  <div className="flex items-start gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-accent-yellow font-display text-[11px] font-bold">
                      EX
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold">Example</p>
                      <p className="text-[11px] text-ink-400">@example · now</p>
                    </div>
                  </div>
                  <p className="mt-2 text-sm">{shownTitle}</p>
                  <div className="mt-2 overflow-hidden border-2 border-ink">
                    {imageUrl ? (
                      <img src={imageUrl} alt="" className="block w-full" />
                    ) : (
                      <div className="flex h-32 items-center justify-center bg-accent-blue/40 text-xs text-ink-600">
                        Preview image
                      </div>
                    )}
                    <div className="border-t-2 border-ink bg-card p-2">
                      <p className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-600">
                        {host}
                      </p>
                      <p className="mt-0.5 text-sm font-bold">{shownTitle}</p>
                      {shownDescription && (
                        <p className="mt-0.5 text-xs text-ink-600">{shownDescription}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {platform === 'slack' && (
                <div className="border-2 border-ink bg-white p-3">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-xs font-bold">Example</span>
                    <span className="text-[11px] text-ink-400">11:04</span>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <div className="w-1 shrink-0 bg-accent-coral" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">{shownTitle}</p>
                      <div className="mt-2 overflow-hidden border-2 border-ink bg-card">
                        {imageUrl && (
                          <img src={imageUrl} alt="" className="block w-full" />
                        )}
                        <div className="p-2">
                          <p className="font-display text-[11px] font-bold">{host}</p>
                          <p className="text-sm font-bold">{shownTitle}</p>
                          {shownDescription && (
                            <p className="mt-0.5 text-xs text-ink-600">{shownDescription}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {platform === 'discord' && (
                <div className="border-2 border-ink bg-[#313338] p-3 text-white">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-blue font-display text-[11px] font-bold text-ink">
                      EX
                    </div>
                    <div>
                      <p className="font-display text-xs font-bold">Example</p>
                      <p className="text-[11px] text-white/60">Today at 11:04</p>
                    </div>
                  </div>
                  <p className="mt-2 text-sm">Check this out</p>
                  <div className="mt-2 overflow-hidden rounded border-2 border-black/40 bg-[#2B2D31]">
                    {imageUrl && <img src={imageUrl} alt="" className="block w-full" />}
                    <div className="p-2">
                      <p className="font-display text-[11px] font-bold text-[#00A8FC]">{host}</p>
                      <p className="text-sm font-bold">{shownTitle}</p>
                      {shownDescription && (
                        <p className="mt-0.5 text-xs text-white/70">{shownDescription}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="border-2 border-ink bg-card p-3">
                <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                  Card lines
                </p>
                <ul className="mt-1 flex flex-col gap-0.5 font-mono text-[11px] text-ink-600">
                  {lines.length ? (
                    lines.map((line) => <li key={line}>{line}</li>)
                  ) : (
                    <li>—</li>
                  )}
                </ul>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                    Meta tags
                  </span>
                  <CopyButton value={tags} label="Copy tags" size="sm" />
                </div>
                <pre className="output-area mt-2 max-h-[260px] overflow-auto whitespace-pre-wrap font-mono text-[11px]">
                  {tags}
                </pre>
              </div>

              <p className="hint">
                The card is drawn from what you typed — no request is made to the site. Paste the
                meta tags into the page&apos;s <code>&lt;head&gt;</code> so that a real share does
                render the same way.
              </p>
            </>
          )}
        </>
      }
    />
  )
}
