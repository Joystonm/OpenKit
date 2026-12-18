import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { capitalise, createRng, hashString, shuffle, uncapitalise } from './shared'

type Tone = 'bold' | 'friendly' | 'premium' | 'technical' | 'playful' | 'minimal'

const TONES: Array<{ id: Tone; label: string }> = [
  { id: 'bold', label: 'Bold' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'premium', label: 'Premium' },
  { id: 'technical', label: 'Technical' },
  { id: 'playful', label: 'Playful' },
  { id: 'minimal', label: 'Minimal' },
]

const SHORT_TEMPLATES: Record<Tone, string[]> = {
  bold: [
    '{value}.',
    'Built for {audience} who mean it.',
    'The {industry} {noun}.',
    '{industry} without the soft edges.',
    'Own your {industry}.',
    'Straight answers for {audience}.',
  ],
  friendly: [
    '{value}, made simple.',
    'Made for {audience}.',
    'Your friendly {industry} helper.',
    'We make {industry} feel easy.',
    'A calmer way to do {industry}.',
    'Hello, {audience}. Let’s get started.',
  ],
  premium: [
    '{value}.',
    'The considered {industry}.',
    'For {audience} who choose better.',
    'Quietly excellent {industry}.',
    'Refined {industry} for {audience}.',
    'Nothing more than it needs to be.',
  ],
  technical: [
    '{value}.',
    'The {industry} platform.',
    'Built for {audience}. Engineered for scale.',
    '{industry} tooling that just works.',
    'Dependable {industry}, documented end to end.',
    'Every detail, accounted for.',
  ],
  playful: [
    '{value}.',
    'A {industry} adventure.',
    'Made for {audience} (and their dogs).',
    '{industry} but fun.',
    'Let’s do {industry} differently.',
    'Good {industry} times.',
  ],
  minimal: [
    '{value}.',
    'Just {industry}.',
    'For {audience}.',
    'Simple {industry}.',
    'Less, but better {industry}.',
    '{industry}, quietly.',
  ],
}

const LONG_TEMPLATES: string[] = [
  'We help {audience} {valueLower} — without the usual {industry} overhead.',
  '{industry} for {audience} who want {valueLower}.',
  'The {industry} way to {valueLower}, built for {audience}.',
]

const TONE_NOUN: Record<Tone, string> = {
  bold: 'leader',
  friendly: 'helper',
  premium: 'standard',
  technical: 'platform',
  playful: 'sidekick',
  minimal: 'tool',
}

const TONE_CLOSER: Record<Tone, string> = {
  bold: 'We are not here to be one of many. We are here to be the one you keep.',
  friendly: 'If it feels harder than it should, that’s on us — we’ll make it right.',
  premium: 'We do less, and we do it to a higher standard.',
  technical: 'Every part is documented, versioned and tested before it ships.',
  playful: 'No jargon, no drama — just a genuinely good time getting it done.',
  minimal: 'No bloat, no noise. Just the part you need.',
}

function fill(template: string, values: {
  industry: string
  audience: string
  value: string
  noun: string
}): string {
  return template
    .replace(/\{industry\}/g, values.industry)
    .replace(/\{audience\}/g, values.audience)
    .replace(/\{valueLower\}/g, uncapitalise(values.value))
    .replace(/\{value\}/g, capitalise(values.value))
    .replace(/\{noun\}/g, values.noun)
    .replace(/\s+/g, ' ')
    .trim()
}

interface Tagline {
  text: string
  chars: number
}

export default function TaglineGeneratorTool({ tool }: ToolComponentProps) {
  void tool

  const [industry, setIndustry] = useState('')
  const [audience, setAudience] = useState('')
  const [value, setValue] = useState('')
  const [tone, setTone] = useState<Tone>('bold')

  const isDescription = tool.id === 'company-description-generator'

  const result = useMemo(() => {
    try {
      const industryLabel = industry.trim() || 'business'
      const audienceLabel = audience.trim() || 'teams'
      const valueLabel = value.trim() || 'get more done'
      const noun = TONE_NOUN[tone]

      const rng = createRng(hashString(`${industry}|${audience}|${value}|${tone}`))
      const shortPool = shuffle(SHORT_TEMPLATES[tone], rng)
      const longPool = shuffle(LONG_TEMPLATES, rng)

      const short: Tagline[] = shortPool.map((template) => {
        const text = fill(template, {
          industry: industryLabel,
          audience: audienceLabel,
          value: valueLabel,
          noun,
        })
        return { text, chars: text.length }
      })

      const long: Tagline[] = longPool.map((template) => {
        const text = fill(template, {
          industry: industryLabel,
          audience: audienceLabel,
          value: valueLabel,
          noun,
        })
        return { text, chars: text.length }
      })

      const shortDescription = `${capitalise(valueLabel)} for ${audienceLabel}. We build ${industryLabel} that stays out of your way and gets the job done.`
      const mediumDescription = `${capitalise(valueLabel)} for ${audienceLabel}. We build ${industryLabel} that stays out of your way and gets the job done.\n\nEverything starts with the job someone is trying to do, and everything else is designed around it. That means fewer steps, clearer outcomes, and support from people who know ${industryLabel} inside out. Whether you are just getting started or scaling quickly, ${industryLabel} should never be the bottleneck.\n\n${TONE_CLOSER[tone]}`
      const aboutUs = `About ${capitalise(industryLabel)}\n\nWe started with a simple frustration: ${uncapitalise(valueLabel)} should not take a whole team and a stack of tools. So we built ${industryLabel} for ${audienceLabel} that does the work without the ceremony.\n\n${capitalise(valueLabel)} is what we optimise for. Not feature counts, not jargon — the moment where a ${audienceLabel.replace(/s$/, '')} member realises something that used to take an afternoon now takes a minute. We build, test and ship with that moment in mind, and we measure ourselves by how quickly we get there.\n\n${TONE_CLOSER[tone]}`

      return { short, long, shortDescription, mediumDescription, aboutUs, error: null }
    } catch (error) {
      return {
        short: [] as Tagline[],
        long: [] as Tagline[],
        shortDescription: '',
        mediumDescription: '',
        aboutUs: '',
        error:
          error instanceof Error
            ? error.message
            : 'Could not generate copy with these inputs.',
      }
    }
  }, [industry, audience, value, tone])

  const reset = () => {
    setIndustry('')
    setAudience('')
    setValue('')
    setTone('bold')
  }

  return (
    <ToolShell
      inputTitle="Your business"
      outputTitle={isDescription ? 'Descriptions' : 'Taglines'}
      inputAccent="yellow"
      outputAccent="coral"
      input={
        <>
          <div className="min-w-0">
            <label className="label" htmlFor="tag-industry">
              Industry / what you do
            </label>
            <input
              id="tag-industry"
              className="input"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="speciality coffee roastery"
            />
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="tag-audience">
              Audience
            </label>
            <input
              id="tag-audience"
              className="input"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="independent cafés"
            />
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="tag-value">
              Value proposition
            </label>
            <textarea
              id="tag-value"
              className="textarea"
              rows={2}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="roast and ship the same week"
            />
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="tag-tone">
              Tone of voice
            </label>
            <select
              id="tag-tone"
              className="select"
              value={tone}
              onChange={(e) => setTone(e.target.value as Tone)}
            >
              {TONES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              Reset
            </Button>
          </div>

          <p className="hint">
            Copy is generated locally from your inputs using tone-specific templates — the same
            inputs always give the same variants.
          </p>
        </>
      }
      output={
        <>
          {result.error && (
            <ErrorState
              title="Copy could not be generated"
              message={result.error}
              onRetry={reset}
            />
          )}

          {!isDescription ? (
            <>
              <div className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-sm">
                <strong>Shorter is usually better.</strong> Most taglines that get remembered sit
                between 4 and 7 words. A tagline is a memory hook, not a description — put the
                detail in your About page.
              </div>

              <div className="min-w-0">
                <div className="label">Short taglines</div>
                <ul className="flex flex-col gap-2">
                  {result.short.map((tagline, index) => (
                    <li
                      key={`${index}-${tagline.text}`}
                      className="flex flex-wrap items-center justify-between gap-2 border-2 border-ink bg-card px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-base font-bold break-words">
                          {tagline.text}
                        </p>
                        <p className="font-mono text-xs text-ink-400">
                          {tagline.chars} characters
                        </p>
                      </div>
                      <CopyButton value={tagline.text} label="Copy tagline" size="sm" />
                    </li>
                  ))}
                </ul>
              </div>

              <div className="min-w-0">
                <div className="label">Longer options</div>
                <ul className="flex flex-col gap-2">
                  {result.long.map((tagline, index) => (
                    <li
                      key={`${index}-${tagline.text}`}
                      className="flex flex-wrap items-center justify-between gap-2 border-2 border-ink bg-card px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="break-words">{tagline.text}</p>
                        <p className="font-mono text-xs text-ink-400">
                          {tagline.chars} characters
                        </p>
                      </div>
                      <CopyButton value={tagline.text} label="Copy" size="sm" />
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <>
              <div className="min-w-0">
                <div className="label">Short description (1–2 sentences)</div>
                <div className="border-2 border-ink bg-card p-3">
                  <p className="whitespace-pre-wrap">{result.shortDescription}</p>
                  <div className="mt-2">
                    <CopyButton value={result.shortDescription} label="Copy" size="sm" />
                  </div>
                </div>
              </div>

              <div className="min-w-0">
                <div className="label">Medium description (a paragraph)</div>
                <div className="border-2 border-ink bg-card p-3">
                  <p className="whitespace-pre-wrap">{result.mediumDescription}</p>
                  <div className="mt-2">
                    <CopyButton value={result.mediumDescription} label="Copy" size="sm" />
                  </div>
                </div>
              </div>

              <div className="min-w-0">
                <div className="label">About us (long form)</div>
                <div className="border-2 border-ink bg-card p-3">
                  <pre className="output-area whitespace-pre-wrap break-words">
                    {result.aboutUs}
                  </pre>
                  <div className="mt-2">
                    <CopyButton value={result.aboutUs} label="Copy" size="sm" />
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      }
    />
  )
}
