import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  CheckRow,
  MethodNote,
  NumberInput,
  SelectInput,
  TextAreaInput,
  TextInput,
  capitalise,
  clamp,
  contentWordList,
  scoreTerms,
  sentenceList,
  titleCase,
  truncate,
} from './shared'

/* ------------------------------------------------------------------ */
/* Tool 6 — Headline Generator                                          */
/* ------------------------------------------------------------------ */

interface HeadlineStrategy {
  id: string
  label: string
  description: string
  build: (context: HeadlineContext) => string
}

interface HeadlineContext {
  subject: string
  keyTerm: string
  secondTerm: string
  benefit: string
  number: number
  firstSentence: string
  keyPoint: string
}

const HEADLINE_STRATEGIES: HeadlineStrategy[] = [
  {
    id: 'keyword',
    label: 'Keyword lead',
    description: 'Leads with the most repeated meaningful word.',
    build: (context) => `${titleCase(context.keyTerm)}: ${truncate(context.firstSentence, 70)}`,
  },
  {
    id: 'howto',
    label: 'How-to',
    description: 'Frames the text as a practical walkthrough.',
    build: (context) => `How to ${context.keyTerm} ${truncate(context.firstSentence, 70)}`,
  },
  {
    id: 'question',
    label: 'Question',
    description: 'Turns the main point into a question.',
    build: (context) => `${capitalise(context.subject)} — what does it mean for ${context.keyTerm}?`,
  },
  {
    id: 'numbered',
    label: 'Numbered list',
    description: 'Classic listicle framing.',
    build: (context) => `${context.number} things to know about ${context.keyTerm}`,
  },
  {
    id: 'benefit',
    label: 'Benefit',
    description: 'Stresses the outcome the reader gets.',
    build: (context) =>
      `Get more from ${context.keyTerm}: ${truncate(context.benefit || context.firstSentence, 70)}`,
  },
  {
    id: 'short',
    label: 'Short & punchy',
    description: 'A short line built from the two strongest terms.',
    build: (context) => `${titleCase(context.keyTerm)} ${titleCase(context.secondTerm)}`,
  },
]

function HeadlineTool() {
  const [text, setText] = useState('')
  const [maxLength, setMaxLength] = useState(70)
  const [number, setNumber] = useState(5)
  const [useQuestion, setUseQuestion] = useState(true)

  const headlines = useMemo(() => {
    const trimmed = text.trim()
    if (!trimmed) return []

    const terms = scoreTerms(trimmed)
    const keyTerm = terms[0]?.term ?? trimmed.split(/\s+/)[0] ?? ''
    const secondTerm = terms[1]?.term ?? keyTerm
    const sentences = sentenceList(trimmed)
    const firstSentence = sentences[0] ?? trimmed
    const keyPoint = sentences.find((sentence) => sentence.length > 30) ?? firstSentence
    const subject = firstSentence.replace(/[.!?].*$/, '').trim()

    const context: HeadlineContext = {
      subject,
      keyTerm,
      secondTerm,
      benefit: keyPoint,
      number,
      firstSentence,
      keyPoint,
    }

    const limit = clamp(maxLength, 20, 140)
    return HEADLINE_STRATEGIES.filter((strategy) => useQuestion || strategy.id !== 'question').map(
      (strategy) => ({
        id: strategy.id,
        label: strategy.label,
        description: strategy.description,
        text: truncate(strategy.build(context).trim(), limit),
      }),
    )
  }, [text, maxLength, number, useQuestion])

  const headlineText = headlines.map((item) => `${item.label}: ${item.text}`).join('\n')

  return (
    <ToolShell
      inputTitle="Source text"
      outputTitle="Headlines"
      inputAccent="yellow"
      outputAccent="coral"
      input={
        <>
          <TextAreaInput
            label="Text to write headlines for"
            htmlFor="hl-text"
            value={text}
            onChange={setText}
            rows={10}
            placeholder="Paste the article, post or landing-page copy you want headlines for…"
          />
          <NumberInput
            label="Maximum headline length"
            htmlFor="hl-len"
            value={maxLength}
            onChange={(value) => setMaxLength(clamp(Math.round(value) || 20, 20, 140))}
            min={20}
            max={140}
            hint="Characters, including the ellipsis when a headline is cut."
          />
          <NumberInput
            label="Number in the list headline"
            htmlFor="hl-num"
            value={number}
            onChange={(value) => setNumber(clamp(Math.round(value) || 2, 2, 20))}
            min={2}
            max={20}
          />
          <CheckRow
            label="Include the question-style headline"
            htmlFor="hl-question"
            checked={useQuestion}
            onChange={setUseQuestion}
          />
          <Button
            variant="primary"
            onClick={() => {
              setText('')
              setMaxLength(70)
              setNumber(5)
              setUseQuestion(true)
            }}
            icon={<RotateCcw className="h-4 w-4" aria-hidden />}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Headlines" value={headlines.length} tone="yellow" />
            <StatBox label="Max length" value={maxLength} tone="blue" hint="characters" />
            <StatBox
              label="Longest"
              value={headlines.reduce((max, item) => Math.max(max, item.text.length), 0)}
              tone="coral"
            />
            <StatBox label="Strategies" value={HEADLINE_STRATEGIES.length} tone="mint" />
          </StatRow>
          <MethodNote>
            Every headline is assembled from a fixed template using the most repeated meaningful word
            in your text. Nothing is written for you — each variant is a starting point you can rewrite.
          </MethodNote>
          <div aria-live="polite" className="flex min-w-0 flex-col gap-2">
            {headlines.length === 0 ? (
              <p className="text-sm text-ink-400">Add some text to generate headline options.</p>
            ) : (
              headlines.map((item) => (
                <div key={item.id} className="border-2 border-ink bg-card">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink bg-accent-coral px-3 py-1.5">
                    <span className="font-display text-xs font-bold uppercase tracking-wide">
                      {item.label}
                    </span>
                    <span className="font-mono text-[10px] text-ink-700">{item.text.length} chars</span>
                  </div>
                  <p className="px-3 py-2 font-display text-base font-bold break-words">{item.text}</p>
                  <p className="px-3 pb-2 text-xs text-ink-500">{item.description}</p>
                </div>
              ))
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={headlines.map((item) => item.text).join('\n')} label="Copy headlines" size="sm" />
            <CopyButton value={headlineText} label="Copy with labels" size="sm" />
            <DownloadButton value={headlineText} filename="headlines.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Tool 9 — Product Description Generator                               */
/* ------------------------------------------------------------------ */

const PRODUCT_TONES = [
  {
    value: 'benefit',
    label: 'Benefit-led',
    opening: (product: string, audience: string) =>
      `${product} helps ${audience} get more done without the usual friction.`,
    closing: (audience: string) =>
      `If you are looking for a straightforward way to serve ${audience}, ${'this'} is built for exactly that.`,
  },
  {
    value: 'technical',
    label: 'Technical',
    opening: (product: string) =>
      `${product} is built around a small set of well-understood components, each documented and configurable.`,
    closing: () => 'Full technical detail is available in the documentation.',
  },
  {
    value: 'friendly',
    label: 'Friendly',
    opening: (product: string) => `Meet ${product} — the simple way to get on with your work.`,
    closing: () => 'Give it a try and see how it fits your day.',
  },
  {
    value: 'premium',
    label: 'Premium',
    opening: (product: string) =>
      `${product} is made for people who care about how the details land.`,
    closing: () => 'Every part has been considered, down to the last transition.',
  },
] as const

type ProductToneId = (typeof PRODUCT_TONES)[number]['value']

interface Feature {
  name: string
  detail: string
}

function parseFeatures(raw: string): Feature[] {
  return raw
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const match = line.match(/^([^:]{1,40}):\s*(.+)$/)
      if (match) return { name: match[1].trim(), detail: match[2].trim() }
      const words = line.split(/\s+/)
      if (words.length > 3) {
        return { name: words.slice(0, 3).join(' '), detail: words.slice(3).join(' ') }
      }
      return { name: line, detail: '' }
    })
}

function ProductTool() {
  const [product, setProduct] = useState('')
  const [audience, setAudience] = useState('')
  const [features, setFeatures] = useState('')
  const [tone, setTone] = useState<ProductToneId>('benefit')
  const [includeBullets, setIncludeBullets] = useState(true)
  const [includeLong, setIncludeLong] = useState(true)

  const parsedFeatures = useMemo(() => parseFeatures(features), [features])
  const toneConfig = PRODUCT_TONES.find((entry) => entry.value === tone) ?? PRODUCT_TONES[0]

  const description = useMemo(() => {
    const name = product.trim() || 'Your product'
    const who = audience.trim() || 'people who need it'
    const toneEntry = toneConfig

    const title = titleCase(name)

    const short = toneEntry.opening(name, who)

    const bullets = parsedFeatures.map(
      (feature) =>
        feature.detail
          ? `**${feature.name}** — ${feature.detail}`
          : `**${feature.name}**`,
    )

    const longParagraphs: string[] = []
    longParagraphs.push(
      `${name} is built for ${who}. ${toneEntry.opening(name, who)}`,
    )
    if (parsedFeatures.length > 0) {
      longParagraphs.push(
        `The core of ${name} is a short list of things that matter: ${parsedFeatures
          .map((feature) => feature.name.toLowerCase())
          .join(', ')}. Each one is there to remove a step, not to add a feature to admire.`,
      )
    }
    longParagraphs.push(toneEntry.closing(who))

    const sections: string[] = [`# ${title}`, '', short]
    if (includeBullets && bullets.length > 0) {
      sections.push('', '## Highlights', '')
      sections.push(...bullets.map((bullet) => `- ${bullet}`))
    }
    if (includeLong) {
      sections.push('', '## Overview', '')
      sections.push(...longParagraphs.map((paragraph) => `${paragraph}\n`))
    }

    return sections.join('\n').trim()
  }, [product, audience, parsedFeatures, toneConfig, includeBullets, includeLong])

  const bulletText = useMemo(
    () =>
      parsedFeatures
        .map((feature) =>
          feature.detail ? `${feature.name} — ${feature.detail}` : feature.name,
        )
        .join('\n'),
    [parsedFeatures],
  )

  return (
    <ToolShell
      inputTitle="Product details"
      outputTitle="Description"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextInput
            label="Product name"
            htmlFor="pd-name"
            value={product}
            onChange={setProduct}
            placeholder="e.g. OpenKit"
          />
          <TextInput
            label="Audience"
            htmlFor="pd-audience"
            value={audience}
            onChange={setAudience}
            placeholder="e.g. freelance designers who need quick exports"
            hint="Who the description is written for."
          />
          <TextAreaInput
            label="Features"
            htmlFor="pd-features"
            value={features}
            onChange={setFeatures}
            rows={7}
            placeholder={'Real-time preview: renders as you type\nBatch export: handles 50 files at once\nNo account needed: everything runs locally'}
            hint="One per line. Use 'Name: detail' to separate a label from its explanation."
          />
          <SelectInput
            label="Tone"
            htmlFor="pd-tone"
            value={tone}
            onChange={setTone}
            options={PRODUCT_TONES.map((entry) => ({ value: entry.value, label: entry.label }))}
          />
          <CheckRow
            label="Include a bullet list of features"
            htmlFor="pd-bullets"
            checked={includeBullets}
            onChange={setIncludeBullets}
          />
          <CheckRow
            label="Include a long description"
            htmlFor="pd-long"
            checked={includeLong}
            onChange={setIncludeLong}
          />
          <Button
            variant="primary"
            onClick={() => {
              setProduct('')
              setAudience('')
              setFeatures('')
              setTone('benefit')
              setIncludeBullets(true)
              setIncludeLong(true)
            }}
            icon={<RotateCcw className="h-4 w-4" aria-hidden />}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Features" value={parsedFeatures.length} tone="yellow" />
            <StatBox label="Tone" value={toneConfig.label} tone="blue" />
            <StatBox label="Sections" value={description.split(/\n## /).length} tone="coral" />
            <StatBox
              label="Words"
              value={contentWordList(description).length}
              tone="mint"
              hint={`${description.length} characters`}
            />
          </StatRow>
          <MethodNote>
            This assembles a structured description from the details you supply: a title, an opening
            sentence, your features as bullets and a short overview. The wording comes from a fixed
            set of templates, so edit it to sound like your brand.
          </MethodNote>
          <div aria-live="polite" className="min-w-0">
            {product.trim() || audience.trim() || features.trim() ? (
              <pre className="output-area whitespace-pre-wrap break-words">{description}</pre>
            ) : (
              <p className="text-sm text-ink-400">Fill in the product details to build a description.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={description} label="Copy description" size="sm" />
            <CopyButton value={bulletText} label="Copy bullets only" size="sm" />
            <DownloadButton value={description} filename="product-description.md" mime="text/markdown;charset=utf-8" label="Download .md" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function AiWritingTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'ai-headline-generator':
      return <HeadlineTool />
    case 'ai-product-description':
      return <ProductTool />
    default:
      return null
  }
}
