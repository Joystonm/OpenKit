import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import { LayoutGrid } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { OutputHeading, Tag } from './social-ui'

interface Pillar {
  id: string
  name: string
  purpose: string
  description: (ctx: PillarContext) => string
  formats: string[]
  cadence: string
  rationale: (ctx: PillarContext) => string
  mix: number
}

interface PillarContext {
  brand: string
  topic: string
  audience: string
  goal: string
}

const PILLARS: Pillar[] = [
  {
    id: 'educate',
    name: 'Teach',
    purpose: 'Authority',
    description: (ctx) =>
      `Step-by-step guides, breakdowns and "how to" posts that show ${ctx.brand} knows ${ctx.topic} inside out.`,
    formats: ['Carousel', 'Long-form post', 'Short video', 'Checklist post'],
    cadence: '2× / week',
    rationale: (ctx) =>
      `Teachable content is the most reliable way to earn trust with ${ctx.audience}, and it keeps working long after it is posted.`,
    mix: 30,
  },
  {
    id: 'inspire',
    name: 'Inspire',
    purpose: 'Identity',
    description: (ctx) =>
      `Stories, quotes and before-and-after posts that connect ${ctx.topic} to the life ${ctx.audience} wants to lead.`,
    formats: ['Single image', 'Short video', 'Quote card', 'Story'],
    cadence: '1× / week',
    rationale: (ctx) =>
      `People follow brands that reflect who they are — inspiration gives ${ctx.audience} a reason to stay rather than buy once.`,
    mix: 20,
  },
  {
    id: 'entertain',
    name: 'Entertain',
    purpose: 'Reach',
    description: (ctx) =>
      `Relatable humour, trends and hot takes about ${ctx.topic} that are worth sharing even to people who have never heard of ${ctx.brand}.`,
    formats: ['Meme', 'Short video', 'Reel', 'Text post'],
    cadence: '2× / week',
    rationale: (ctx) =>
      `Entertainment is the pillar that gets shared, which is what widens reach beyond the existing audience around ${ctx.brand}.`,
    mix: 20,
  },
  {
    id: 'behind',
    name: 'Behind the scenes',
    purpose: 'Trust',
    description: (ctx) =>
      `The process, the people and the failures behind ${ctx.brand} — what actually happens while ${ctx.topic} is being made.`,
    formats: ['Story set', 'Short video', 'Photo set', 'Q&A post'],
    cadence: '1× / week',
    rationale: (ctx) =>
      `Showing the work humanises ${ctx.brand} and gives ${ctx.audience} a glimpse that competitors keep private.`,
    mix: 15,
  },
  {
    id: 'community',
    name: 'Community',
    purpose: 'Loyalty',
    description: (ctx) =>
      `Customer stories, questions and replies that make ${ctx.audience} part of the conversation about ${ctx.topic}.`,
    formats: ['Carousel', 'Comment reply post', 'User story', 'Live Q&A'],
    cadence: '1× / week',
    rationale: (ctx) =>
      `Featuring the community builds the proof that sells better than any campaign, and it gives ${ctx.audience} a reason to reply.`,
    mix: 10,
  },
  {
    id: 'convert',
    name: 'Convert',
    purpose: 'Action',
    description: (ctx) =>
      `Offers, product spotlights and clear calls to action that move ${ctx.audience} towards the next step with ${ctx.brand}.`,
    formats: ['Single image', 'Carousel', 'Story', 'Short video'],
    cadence: '1× / week',
    rationale: () =>
      `Promotion belongs in a pillar of its own — mixed in evenly it reads as noise, isolated it reads as a clear offer.`,
    mix: 5,
  },
]

const GOAL_NOTES: Record<string, string> = {
  awareness: 'Reach and brand recall',
  engagement: 'Comments, saves and shares',
  community: 'Followers and replies',
  sales: 'Traffic and conversions',
  authority: 'Credibility in the field',
}

function clean(value: string, fallback: string): string {
  const trimmed = value.trim()
  return trimmed === '' ? fallback : trimmed
}

export default function ContentPillarGenerator({ tool }: ToolComponentProps) {
  const [brand, setBrand] = useState('')
  const [topic, setTopic] = useState('')
  const [audience, setAudience] = useState('')
  const [goal, setGoal] = useState('engagement')
  const [pillarCount, setPillarCount] = useState(5)

  const ctx = useMemo<PillarContext>(
    () => ({
      brand: clean(brand, 'your brand'),
      topic: clean(topic, 'your topic'),
      audience: clean(audience, 'your audience'),
      goal: clean(goal, 'engagement'),
    }),
    [brand, topic, audience, goal],
  )

  const selected = useMemo(
    () => PILLARS.slice(0, Math.max(4, Math.min(6, pillarCount))),
    [pillarCount],
  )

  const weeklySlots = useMemo(() => {
    // Two posts a week is the baseline; the mix percentages scale to that.
    const total = selected.reduce((sum, pillar) => sum + pillar.mix, 0)
    if (total <= 0) return []
    const raw = selected.map((pillar) => (pillar.mix / total) * 100)
    const shares = raw.map((value) => Math.floor(value))
    // Hand the rounding remainder to the largest pillar so the column totals 100.
    let remainder = 100 - shares.reduce((sum, value) => sum + value, 0)
    const order = raw
      .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
      .sort((a, b) => b.fraction - a.fraction || a.index - b.index)
    for (const entry of order) {
      if (remainder <= 0) break
      shares[entry.index] += 1
      remainder -= 1
    }
    return selected.map((pillar, index) => ({
      name: pillar.name,
      share: shares[index],
      cadence: pillar.cadence,
    }))
  }, [selected])

  const markdown = useMemo(() => {
    const lines: string[] = [
      `# Content pillars for ${ctx.brand}`,
      '',
      `**Topic:** ${ctx.topic}`,
      `**Audience:** ${ctx.audience}`,
      `**Goal:** ${GOAL_NOTES[ctx.goal] ?? ctx.goal}`,
      '',
    ]
    for (const [index, pillar] of selected.entries()) {
      lines.push(
        `## ${index + 1}. ${pillar.name} — ${pillar.purpose}`,
        '',
        pillar.description(ctx),
        '',
        `**Recommended formats:** ${pillar.formats.join(', ')}`,
        `**Posting cadence:** ${pillar.cadence}`,
        `**Why it works:** ${pillar.rationale(ctx)}`,
        '',
      )
    }
    lines.push('## Suggested weekly mix', '')
    for (const slot of weeklySlots) {
      lines.push(`- **${slot.name}** (${slot.cadence}) — ${slot.share}% of posts`)
    }
    lines.push('', '**Total:** 100%')
    return lines.join('\n')
  }, [ctx, selected, weeklySlots])

  const reset = () => {
    setBrand('')
    setTopic('')
    setAudience('')
    setGoal('engagement')
    setPillarCount(5)
  }

  const hasInput = brand.trim() !== '' || topic.trim() !== '' || audience.trim() !== ''

  return (
    <ToolShell
      inputTitle="Your brand"
      outputTitle="Content pillars"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <ToolInput
            id="cp-brand"
            label="Brand"
            value={brand}
            onChange={setBrand}
            placeholder="Northwind Coffee"
          />
          <ToolInput
            id="cp-topic"
            label="Topic or niche"
            value={topic}
            onChange={setTopic}
            placeholder="speciality coffee"
          />
          <ToolInput
            id="cp-audience"
            label="Audience"
            value={audience}
            onChange={setAudience}
            placeholder="home baristas in their 30s"
            hint="Who you are talking to, in their own words."
          />

          <div>
            <label className="label" htmlFor="cp-goal">
              Main goal
            </label>
            <select
              id="cp-goal"
              className="select"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            >
              <option value="awareness">Grow awareness</option>
              <option value="engagement">Drive engagement</option>
              <option value="community">Build community</option>
              <option value="sales">Increase sales</option>
              <option value="authority">Establish authority</option>
            </select>
            <p className="hint mt-1">{GOAL_NOTES[goal]}</p>
          </div>

          <div>
            <label className="label" htmlFor="cp-count">
              How many pillars
            </label>
            <select
              id="cp-count"
              className="select"
              value={pillarCount}
              onChange={(e) => setPillarCount(Number(e.target.value))}
            >
              <option value={4}>4 pillars</option>
              <option value={5}>5 pillars</option>
              <option value={6}>6 pillars</option>
            </select>
            <p className="hint mt-1">Four to six pillars keeps the plan usable.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {!hasInput ? (
            <EmptyState
              icon={<LayoutGrid className="h-6 w-6" aria-hidden />}
              title="No brand details yet"
              description="Fill in the brand, topic and audience to get a full pillar plan."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Pillars" value={selected.length} tone="yellow" />
                <StatBox
                  label="Formats"
                  value={new Set(selected.flatMap((p) => p.formats)).size}
                  tone="blue"
                  hint="distinct"
                />
                <StatBox
                  label="Formats per pillar"
                  value={(
                    selected.reduce((sum, p) => sum + p.formats.length, 0) / selected.length
                  ).toFixed(1)}
                  tone="mint"
                  hint="on average"
                />
                <StatBox
                  label="Goal"
                  value={GOAL_NOTES[ctx.goal] ?? ctx.goal}
                  tone="coral"
                />
              </StatRow>

              <OutputHeading>Pillar plan</OutputHeading>
              <div className="flex flex-col gap-3">
                {selected.map((pillar, index) => (
                  <article key={pillar.id} className="border-2 border-ink bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Tag tone="yellow">Pillar {index + 1}</Tag>
                      <Tag tone="blue">{pillar.purpose}</Tag>
                      <Tag tone="coral">{pillar.cadence}</Tag>
                    </div>
                    <h4 className="mt-2 font-display text-base font-bold">{pillar.name}</h4>
                    <p className="mt-1 text-sm">{pillar.description(ctx)}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {pillar.formats.map((format) => (
                        <Tag key={format}>{format}</Tag>
                      ))}
                    </div>
                    <p className="mt-2 border-l-4 border-accent-blue bg-card px-2 py-1 text-sm">
                      <span className="font-display text-[10px] font-bold uppercase tracking-wide">
                        Why
                      </span>
                      <br />
                      {pillar.rationale(ctx)}
                    </p>
                  </article>
                ))}
              </div>

              <OutputHeading>Suggested weekly mix</OutputHeading>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-ink">
                    <th scope="col" className="py-1 pr-3 text-left font-display text-xs uppercase tracking-wide">
                      Pillar
                    </th>
                    <th scope="col" className="py-1 pr-3 text-left font-display text-xs uppercase tracking-wide">
                      Cadence
                    </th>
                    <th scope="col" className="py-1 text-right font-display text-xs uppercase tracking-wide">
                      Share
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {weeklySlots.map((slot) => (
                    <tr key={slot.name} className="border-b border-ink-200">
                      <th scope="row" className="py-1.5 pr-3 text-left font-medium">
                        {slot.name}
                      </th>
                      <td className="py-1.5 pr-3 text-ink-600">{slot.cadence}</td>
                      <td className="py-1.5 text-right font-mono font-bold">{slot.share}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={markdown} label="Copy as Markdown" size="sm" />
                <DownloadButton
                  value={markdown}
                  filename="content-pillars.md"
                  label="Download .md"
                  size="sm"
                />
              </div>

              <p className="hint">
                {tool.name} builds the plan from your inputs — adjust the cadences to match the
                time you actually have.
              </p>
            </>
          )}
        </>
      }
    />
  )
}
