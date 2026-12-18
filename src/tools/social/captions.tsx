import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import { Captions } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { POST_PLATFORMS, limitFor, platformFor } from './shared'
import { LimitMeter, OutputHeading, Tag } from './social-ui'

type TemplateId =
  | 'launch'
  | 'tip'
  | 'question'
  | 'quote'
  | 'bts'
  | 'announcement'

interface CaptionTemplate {
  id: TemplateId
  label: string
  blurb: string
  /** Every template offers three phrasings so the user can cycle through. */
  variants: string[]
}

const TEMPLATES: CaptionTemplate[] = [
  {
    id: 'launch',
    label: 'Product launch',
    blurb: 'Introduce something new with energy and a clear reason to care.',
    variants: [
      'Introducing {topic}. {brand} built this for people who wanted {topic} without the usual friction — and it finally feels good to use.\n\n{callToAction}\n\n{hashtags}',
      '{topic} is here. After months of testing with {brand} customers, we are finally putting it in your hands.\n\n{callToAction}\n\n{hashtags}',
      'Big news from {brand}: {topic} just launched. No waitlist, no hype reel — just the thing itself.\n\n{callToAction}\n\n{hashtags}',
    ],
  },
  {
    id: 'tip',
    label: 'Tip / how-to',
    blurb: 'Share one actionable idea, then show how to use it.',
    variants: [
      'Quick tip on {topic}:\n\n1. Start with the smallest version you can actually finish.\n2. Fix the setup before you worry about the results.\n3. Write down what worked so you can repeat it.\n\n{callToAction}\n\n{hashtags}',
      'Most people get {topic} wrong for one reason — they try to do everything at once.\n\nHere is what I do instead:\n\n• One change at a time\n• A written record\n• A weekly review\n\n{callToAction}\n\n{hashtags}',
      'Save this for the next time {topic} comes up:\n\nThe goal is not to be perfect. It is to be repeatable.\n\n{callToAction}\n\n{hashtags}',
    ],
  },
  {
    id: 'question',
    label: 'Question',
    blurb: 'Open a conversation with something genuinely answerable.',
    variants: [
      'Question for you: what is the one thing about {topic} you would change if you could?\n\nI have been thinking about this a lot, and I am curious where everyone else lands.\n\n{callToAction}\n\n{hashtags}',
      'Genuine question — is {topic} actually worth the time everyone puts into it?\n\n{brand} spent months testing this, so I am curious what your experience has been.\n\n{callToAction}\n\n{hashtags}',
      'Over to you: what surprised you most about {topic}?\n\nWrong answers are welcome, that is usually where the best ideas come from.\n\n{callToAction}\n\n{hashtags}',
    ],
  },
  {
    id: 'quote',
    label: 'Quote',
    blurb: 'Lead with a line worth pinning and give it context.',
    variants: [
      '“{topic}.”\n\nThat single line has been sitting in my head all week. {brand} keeps coming back to the same idea — the work compounds when it is small and consistent.\n\n{callToAction}\n\n{hashtags}',
      'A line worth stealing: “{topic}.”\n\nIt reframed the way {brand} thinks about the whole week.\n\n{callToAction}\n\n{hashtags}',
      'Quote of the week: “{topic}.”\n\nPrint it, stick it up, whatever you need to do. Some sentences just earn their place.\n\n{callToAction}\n\n{hashtags}',
    ],
  },
  {
    id: 'bts',
    label: 'Behind the scenes',
    blurb: 'Show the process, the mess and the people behind it.',
    variants: [
      'Behind the scenes of {topic}.\n\nIt took three attempts, one very soggy afternoon and a lot of second guesses — but it came together.\n\n{callToAction}\n\n{hashtags}',
      'No polished studio, no perfect setup — just the actual process behind {topic}.\n\nHere is what {brand} looks like when nobody is filming the highlight reel.\n\n{callToAction}\n\n{hashtags}',
      'The unglamorous version of {topic}:\n\n• The drafts that did not work\n• The bit that took longest\n• The moment it finally clicked\n\n{callToAction}\n\n{hashtags}',
    ],
  },
  {
    id: 'announcement',
    label: 'Announcement',
    blurb: 'Share news, updates or a schedule change.',
    variants: [
      'Announcement from {brand}:\n\n{topic} is happening, and we would love for you to be part of it.\n\n{callToAction}\n\n{hashtags}',
      'A quick update on {topic}.\n\nSome things have changed at {brand} since you last checked — for the better, we hope.\n\n{callToAction}\n\n{hashtags}',
      'Quick announcement — {topic}.\n\nShort version: something we have been working on is ready.\n\n{callToAction}\n\n{hashtags}',
    ],
  },
]

/** Derive a handful of hashtags from the topic text. */
function deriveHashtags(topic: string, template: TemplateId): string {
  const words = topic
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2)
  const unique: string[] = []
  for (const word of words) {
    if (!unique.includes(word)) unique.push(word)
    if (unique.length >= 4) break
  }
  const tags = unique.map((w) => `#${w}`)
  const extras = ['#socialmediatips', '#contentcreator', '#behindthescenes']
  const chosen = extras[Math.abs(template.length) % extras.length]
  tags.push(chosen)
  return tags.join(' ')
}

export default function CaptionTemplates({ tool }: ToolComponentProps) {
  const [templateId, setTemplateId] = useState<TemplateId>('launch')
  const [topic, setTopic] = useState('')
  const [brand, setBrand] = useState('')
  const [cta, setCta] = useState('')
  const [variantIndex, setVariantIndex] = useState(0)
  const [platformId, setPlatformId] = useState('instagram')
  const [includeHashtags, setIncludeHashtags] = useState(true)

  const template = useMemo(
    () => TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0],
    [templateId],
  )

  const platform = platformFor(POST_PLATFORMS, platformId)
  const limit = limitFor(POST_PLATFORMS, platformId)

  const caption = useMemo(() => {
    const cleanTopic = topic.trim() || 'your topic'
    const cleanBrand = brand.trim() || 'we'
    const cleanCta = cta.trim() || 'Tell me in the comments what you think.'
    const variant = template.variants[variantIndex % template.variants.length]

    let body = variant
      .split('{topic}').join(cleanTopic)
      .split('{brand}').join(cleanBrand)
      .split('{callToAction}').join(cleanCta)

    if (includeHashtags) {
      body += `\n\n${deriveHashtags(cleanTopic, template.id)}`
    }
    return body.trim()
  }, [topic, brand, cta, variantIndex, template, includeHashtags])

  const count = caption.length
  const over = count > limit

  const reset = () => {
    setTemplateId('launch')
    setTopic('')
    setBrand('')
    setCta('')
    setVariantIndex(0)
    setPlatformId('instagram')
    setIncludeHashtags(true)
  }

  const cycleVariant = () => {
    setVariantIndex((i) => (i + 1) % template.variants.length)
  }

  return (
    <ToolShell
      inputTitle="Caption brief"
      outputTitle="Caption"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <div>
            <label className="label" htmlFor="caption-template">
              Template
            </label>
            <select
              id="caption-template"
              className="select"
              value={templateId}
              onChange={(e) => {
                setTemplateId(e.target.value as TemplateId)
                setVariantIndex(0)
              }}
            >
              {TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <p className="hint mt-1">{template.blurb}</p>
          </div>

          <ToolInput
            id="caption-topic"
            label="Topic"
            value={topic}
            onChange={setTopic}
            placeholder="our new sourdough starter"
            hint="What the caption is about."
          />

          <ToolInput
            id="caption-brand"
            label="Brand name (optional)"
            value={brand}
            onChange={setBrand}
            placeholder="Wild Crumb"
            hint="Left blank, the caption says “we”."
          />

          <ToolInput
            id="caption-cta"
            label="Call to action (optional)"
            value={cta}
            onChange={setCta}
            placeholder="Link in bio for the full recipe."
            hint="Left blank, a friendly default is used."
          />

          <div>
            <label className="label" htmlFor="caption-platform">
              Platform
            </label>
            <select
              id="caption-platform"
              className="select"
              value={platformId}
              onChange={(e) => setPlatformId(e.target.value)}
            >
              {POST_PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.limit.toLocaleString()} characters
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-start gap-2 border-2 border-ink bg-accent-yellow/40 px-3 py-2">
            <input
              id="caption-hashtags"
              type="checkbox"
              checked={includeHashtags}
              onChange={(e) => setIncludeHashtags(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#171717]"
            />
            <label htmlFor="caption-hashtags" className="text-sm font-medium">
              Append hashtags
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={cycleVariant}>
              Next variant
            </Button>
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>
          <p className="hint">
            {tool.name} offers {template.variants.length} phrasings per template.
          </p>
        </>
      }
      output={
        <>
          {topic.trim() === '' && cta.trim() === '' && brand.trim() === '' ? (
            <EmptyState
              icon={<Captions className="h-6 w-6" aria-hidden />}
              title="Nothing to write yet"
              description="Add a topic and the caption appears here, ready to copy."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Characters" value={count} tone="yellow" />
                <StatBox label="Limit" value={limit.toLocaleString()} tone="blue" />
                <StatBox
                  label="Status"
                  value={over ? 'Too long' : 'Fits'}
                  tone={over ? 'coral' : 'mint'}
                />
                <StatBox
                  label="Variant"
                  value={`${(variantIndex % template.variants.length) + 1} of ${template.variants.length}`}
                />
              </StatRow>

              <LimitMeter
                label={`${platform.name} caption`}
                value={count}
                limit={limit}
              />

              <OutputHeading>Preview</OutputHeading>
              <pre className="output-area max-h-[420px] overflow-auto whitespace-pre-wrap break-words">
                {caption}
              </pre>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={caption} label="Copy caption" size="sm" />
                <DownloadButton
                  value={caption}
                  filename={`${template.id}-caption.txt`}
                  label="Download .txt"
                  size="sm"
                />
                <Button variant="secondary" size="sm" onClick={cycleVariant}>
                  Next variant
                </Button>
              </div>

              <div className="flex flex-wrap gap-1">
                <Tag tone="coral">{template.label}</Tag>
                {includeHashtags && <Tag tone="mint">Hashtags included</Tag>}
                {platform.note && <Tag>{platform.note}</Tag>}
              </div>
            </>
          )}
        </>
      }
    />
  )
}
