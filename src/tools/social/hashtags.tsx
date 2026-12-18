import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import { Hash } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { toSlug } from '@/utils/text'
import { CATEGORY_OPTIONS, CATEGORY_POOLS, GENERIC_POOL } from './hashtag-pool'
import type { PoolTag } from './hashtag-pool'
import { LimitMeter, OutputHeading, Tag } from './social-ui'

interface Suggestion {
  tag: string
  uses: number
  origin: 'keyword' | 'category' | 'generic'
}

/** Character budget for the two most common caption fields. */
const IG_LIMIT = 2200
const X_LIMIT = 280

/** Turn a free-text keyword into a hashtag-safe token. */
function keywordToTag(raw: string): string {
  return toSlug(raw).replace(/-/g, '')
}

/**
 * Describe how crowded a tag is. `uses` is a coarse saturation score from the
 * curated pool, so the wording stays honest — it is guidance, not measured
 * analytics.
 */
function usageNote(uses: number): string {
  if (uses >= 8) return `used ${uses}× → saturated, heavy competition`
  if (uses >= 5) return `used ${uses}× → busy but findable`
  if (uses >= 3) return `used ${uses}× → a reasonable general tag`
  return `used ${uses}× → a focused niche tag`
}

export default function HashtagGenerator({ tool }: ToolComponentProps) {
  const [keywords, setKeywords] = useState('')
  const [category, setCategory] = useState('general')
  const [mixGeneric, setMixGeneric] = useState(false)
  const [maxTags, setMaxTags] = useState(15)
  const [removed, setRemoved] = useState<string[]>([])

  const parsedKeywords = useMemo(
    () =>
      keywords
        .split(/[,;\n]/)
        .map((k) => k.trim())
        .filter(Boolean),
    [keywords],
  )

  const suggestions = useMemo<Suggestion[]>(() => {
    const seen = new Set<string>()
    const out: Suggestion[] = []

    const push = (tag: string, uses: number, origin: Suggestion['origin']) => {
      const clean = tag.replace(/^#/, '').toLowerCase()
      if (!clean || seen.has(clean)) return
      seen.add(clean)
      out.push({ tag: clean, uses, origin })
    }

    // 1. Tags derived directly from the user's own keywords.
    for (const keyword of parsedKeywords) {
      const tag = keywordToTag(keyword)
      if (tag) push(tag, 2, 'keyword')
    }

    // 2. Curated pool for the chosen category.
    const pool: PoolTag[] = CATEGORY_POOLS[category] ?? []
    const ranked = [...pool].sort((a, b) => {
      const aHit = keywordScore(a.tag, parsedKeywords)
      const bHit = keywordScore(b.tag, parsedKeywords)
      if (aHit !== bHit) return bHit - aHit
      if (a.uses !== b.uses) return a.uses - b.uses
      return a.tag.localeCompare(b.tag)
    })
    for (const entry of ranked) push(entry.tag, entry.uses, 'category')

    // 3. Optional broad, high-volume tags.
    if (mixGeneric) {
      for (const entry of GENERIC_POOL) push(entry.tag, entry.uses, 'generic')
    }

    return out
  }, [parsedKeywords, category, mixGeneric])

  const visible = useMemo(
    () => suggestions.filter((s) => !removed.includes(s.tag)).slice(0, maxTags),
    [suggestions, removed, maxTags],
  )

  const joined = useMemo(() => visible.map((s) => `#${s.tag}`).join(' '), [visible])
  const withNewlines = useMemo(() => visible.map((s) => `#${s.tag}`).join('\n'), [visible])
  const total = joined.length

  const reset = () => {
    setKeywords('')
    setCategory('general')
    setMixGeneric(false)
    setMaxTags(15)
    setRemoved([])
  }

  return (
    <ToolShell
      inputTitle="Your topic"
      outputTitle="Suggested hashtags"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <ToolInput
            id="hashtag-keywords"
            label="Topic or keywords"
            value={keywords}
            onChange={setKeywords}
            placeholder="sourdough bread, baking at home, starter tips"
            hint="Separate each idea with a comma. Every keyword becomes a hashtag of its own."
          />

          <div>
            <label className="label" htmlFor="hashtag-category">
              Category
            </label>
            <select
              id="hashtag-category"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="hint mt-1">
              Adds a hand-picked pool of relevant tags from this category.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="hashtag-count">
              How many hashtags
            </label>
            <select
              id="hashtag-count"
              className="select"
              value={maxTags}
              onChange={(e) => setMaxTags(Number(e.target.value))}
            >
              {[5, 10, 15, 20, 25, 30].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-start gap-2 border-2 border-ink bg-accent-yellow/40 px-3 py-2">
            <input
              id="hashtag-generic"
              type="checkbox"
              checked={mixGeneric}
              onChange={(e) => setMixGeneric(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#171717]"
            />
            <label htmlFor="hashtag-generic" className="text-sm font-medium">
              Mix in generic high-volume tags
              <span className="mt-0.5 block text-xs text-ink-600">
                Broad tags like #explore and #viral reach more people but are far
                more crowded.
              </span>
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {visible.length === 0 ? (
            <EmptyState
              icon={<Hash className="h-6 w-6" aria-hidden />}
              title="No hashtags yet"
              description="Type a topic or pick a category to build a tag set."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Tags" value={visible.length} tone="yellow" />
                <StatBox label="Characters" value={total} tone="blue" />
                <StatBox
                  label="From keywords"
                  value={visible.filter((s) => s.origin === 'keyword').length}
                  tone="mint"
                />
                <StatBox
                  label="Removed"
                  value={removed.length}
                  tone="coral"
                />
              </StatRow>

              <OutputHeading>Usage notes</OutputHeading>
              <div className="flex flex-col gap-2">
                {visible.map((suggestion) => (
                  <div
                    key={suggestion.tag}
                    className="flex flex-wrap items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="font-mono text-sm font-bold">#{suggestion.tag}</span>
                    <Tag tone={suggestion.origin === 'keyword' ? 'mint' : 'neutral'}>
                      {suggestion.origin}
                    </Tag>
                    <span className="min-w-0 flex-1 text-[11px] text-ink-600">
                      {usageNote(suggestion.uses)}
                    </span>
                    <IconButton
                      label={`Remove #${suggestion.tag}`}
                      variant="danger"
                      onClick={() =>
                        setRemoved((prev) =>
                          prev.includes(suggestion.tag) ? prev : [...prev, suggestion.tag],
                        )
                      }
                    >
                      <span aria-hidden className="text-xs font-bold">
                        ×
                      </span>
                    </IconButton>
                  </div>
                ))}
              </div>

              {removed.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRemoved([])}
                >
                  Restore {removed.length} removed tag{removed.length === 1 ? '' : 's'}
                </Button>
              )}

              <OutputHeading>Character budget</OutputHeading>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <LimitMeter label="Instagram caption" value={total} limit={IG_LIMIT} />
                <LimitMeter label="X post" value={total} limit={X_LIMIT} />
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={joined} label="Copy all" size="sm" />
                <CopyButton value={withNewlines} label="Copy one per line" size="sm" />
              </div>
              <p className="hint">
                {tool.name} builds the same set for the same input every time — nothing is
                randomised.
              </p>
            </>
          )}
        </>
      }
    />
  )
}

/**
 * How many of a pool tag's words appear in the user's keywords. Used only to
 * order the pool sensibly; ties fall back to the curated saturation score.
 */
function keywordScore(tag: string, keywords: string[]): number {
  if (keywords.length === 0) return 0
  const haystack = keywords.join(' ').toLowerCase()
  const parts = tag.split(/(?=[A-Z])/)
  let score = 0
  for (const part of parts) {
    if (part.length >= 3 && haystack.includes(part.toLowerCase())) score += 1
  }
  return score
}
