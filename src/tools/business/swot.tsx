import { useMemo, useState } from 'react'
import { Plus, RotateCcw, Trash2 } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'

type QuadrantId = 'strengths' | 'weaknesses' | 'opportunities' | 'threats'

interface Quadrant {
  id: QuadrantId
  title: string
  prompt: string
  accent: 'yellow' | 'blue' | 'coral' | 'mint'
  entries: string[]
}

const QUADRANTS: Array<{
  id: QuadrantId
  title: string
  prompt: string
  accent: 'yellow' | 'blue' | 'coral' | 'mint'
}> = [
  {
    id: 'strengths',
    title: 'Strengths',
    prompt: 'What do you do better than anyone else?',
    accent: 'mint',
  },
  {
    id: 'weaknesses',
    title: 'Weaknesses',
    prompt: 'What do your competitors do better than you?',
    accent: 'coral',
  },
  {
    id: 'opportunities',
    title: 'Opportunities',
    prompt: 'What market trends could you ride?',
    accent: 'yellow',
  },
  {
    id: 'threats',
    title: 'Threats',
    prompt: 'What could go wrong, and who could take your market?',
    accent: 'blue',
  },
]

const ACCENT_CLASS: Record<QuadrantId, string> = {
  strengths: 'bg-accent-mint',
  weaknesses: 'bg-accent-coral',
  opportunities: 'bg-accent-yellow',
  threats: 'bg-accent-blue',
}

function emptyQuadrants(): Quadrant[] {
  return QUADRANTS.map((entry) => ({
    id: entry.id,
    title: entry.title,
    prompt: entry.prompt,
    accent: entry.accent,
    entries: [''],
  }))
}

export default function SwotAnalysisTool({ tool }: ToolComponentProps) {
  void tool

  const [quadrants, setQuadrants] = useState<Quadrant[]>(emptyQuadrants)

  const clean = (quadrant: Quadrant) =>
    quadrant.entries.map((entry) => entry.trim()).filter(Boolean)

  const summary = useMemo(() => {
    try {
      const strengths = clean(quadrants.find((q) => q.id === 'strengths') ?? quadrants[0])
      const weaknesses = clean(quadrants.find((q) => q.id === 'weaknesses') ?? quadrants[1])
      const opportunities = clean(quadrants.find((q) => q.id === 'opportunities') ?? quadrants[2])
      const threats = clean(quadrants.find((q) => q.id === 'threats') ?? quadrants[3])

      const lines: string[] = []
      lines.push('SWOT summary')
      lines.push('')
      lines.push(
        `Strengths to leverage (${strengths.length}): ${
          strengths.length > 0
            ? strengths.join('; ')
            : 'none recorded yet — add at least one strength to see what to lean on'
        }`,
      )
      lines.push(
        `Weaknesses to address (${weaknesses.length}): ${
          weaknesses.length > 0
            ? weaknesses.join('; ')
            : 'none recorded yet — add at least one weakness to see what to fix'
        }`,
      )
      lines.push('')
      lines.push(
        `Opportunities to chase (${opportunities.length}): ${
          opportunities.length > 0
            ? opportunities.join('; ')
            : 'none recorded yet'
        }`,
      )
      lines.push(
        `Threats to watch (${threats.length}): ${
          threats.length > 0 ? threats.join('; ') : 'none recorded yet'
        }`,
      )
      lines.push('')

      if (strengths.length > 0 && weaknesses.length > 0) {
        lines.push(
          `Recommendation: lead with ${strengths[0].toLowerCase()} while you fix ${
            weaknesses[0].toLowerCase()
          }.`,
        )
      } else if (strengths.length > 0) {
        lines.push(
          `Recommendation: build on ${strengths[0].toLowerCase()} — add weaknesses to get a balanced read.`,
        )
      } else if (weaknesses.length > 0) {
        lines.push(
          `Recommendation: address ${weaknesses[0].toLowerCase()} first — add strengths to see what you can offset it with.`,
        )
      } else {
        lines.push('Recommendation: fill in the quadrants to generate a recommendation.')
      }

      return { text: lines.join('\n'), strengths, weaknesses, opportunities, threats, error: null }
    } catch (caught) {
      return {
        text: '',
        strengths: [] as string[],
        weaknesses: [] as string[],
        opportunities: [] as string[],
        threats: [] as string[],
        error: caught instanceof Error ? caught.message : 'The SWOT summary could not be generated.',
      }
    }
  }, [quadrants])

  const markdown = useMemo(() => {
    const lines: string[] = ['# SWOT analysis', '']
    QUADRANTS.forEach((meta) => {
      const quadrant = quadrants.find((entry) => entry.id === meta.id)
      const entries = quadrant ? clean(quadrant) : []
      lines.push(`## ${meta.title}`)
      if (quadrant?.prompt.trim()) {
        lines.push(`_${quadrant.prompt.trim()}_`)
      }
      if (entries.length === 0) {
        lines.push('- _Nothing recorded._')
      } else {
        entries.forEach((entry) => lines.push(`- ${entry}`))
      }
      lines.push('')
    })
    lines.push('---')
    lines.push('')
    lines.push(summary.text)
    return lines.join('\n')
  }, [quadrants, summary.text])

  const gridTable = useMemo(() => {
    const row = (id: QuadrantId) => {
      const quadrant = quadrants.find((entry) => entry.id === id)
      const entries = quadrant ? clean(quadrant) : []
      return entries.length > 0 ? entries.join('<br />') : '—'
    }
    return [
      '| | Strengths | Weaknesses |',
      '| --- | --- | --- |',
      `| **Internal** | ${row('strengths')} | ${row('weaknesses')} |`,
      `| **External** | ${row('opportunities')} | ${row('threats')} |`,
    ].join('\n')
  }, [quadrants])

  const updatePrompt = (id: QuadrantId, value: string) => {
    setQuadrants((current) =>
      current.map((quadrant) =>
        quadrant.id === id ? { ...quadrant, prompt: value } : quadrant,
      ),
    )
  }

  const updateEntry = (id: QuadrantId, index: number, value: string) => {
    setQuadrants((current) =>
      current.map((quadrant) => {
        if (quadrant.id !== id) return quadrant
        const entries = [...quadrant.entries]
        entries[index] = value
        return { ...quadrant, entries }
      }),
    )
  }

  const removeEntry = (id: QuadrantId, index: number) => {
    setQuadrants((current) =>
      current.map((quadrant) => {
        if (quadrant.id !== id) return quadrant
        const entries = quadrant.entries.filter((_, position) => position !== index)
        return { ...quadrant, entries: entries.length === 0 ? [''] : entries }
      }),
    )
  }

  const addEntry = (id: QuadrantId) => {
    setQuadrants((current) =>
      current.map((quadrant) =>
        quadrant.id === id ? { ...quadrant, entries: [...quadrant.entries, ''] } : quadrant,
      ),
    )
  }

  const reset = () => {
    setQuadrants(emptyQuadrants())
  }

  return (
    <ToolShell
      inputTitle="Your analysis"
      outputTitle="Summary"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          {summary.error && (
            <ErrorState
              title="Analysis failed"
              message={summary.error}
              onRetry={reset}
            />
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {quadrants.map((quadrant) => (
              <fieldset
                key={quadrant.id}
                className="min-w-0 border-2 border-ink bg-card p-3"
              >
                <legend
                  className={`px-2 font-display text-xs font-bold uppercase tracking-wider ${ACCENT_CLASS[quadrant.id]}`}
                >
                  {quadrant.title}
                </legend>

                <div className="min-w-0">
                  <label className="label" htmlFor={`swot-prompt-${quadrant.id}`}>
                    Focus for this quadrant
                  </label>
                  <input
                    id={`swot-prompt-${quadrant.id}`}
                    className="input"
                    value={quadrant.prompt}
                    onChange={(e) => updatePrompt(quadrant.id, e.target.value)}
                    placeholder={quadrant.prompt}
                  />
                </div>

                <div className="mt-2 flex flex-col gap-2">
                  {quadrant.entries.map((entry, index) => (
                    <div key={`${quadrant.id}-${index}`} className="flex flex-wrap items-end gap-2">
                      <div className="min-w-[140px] flex-1">
                        <label
                          className="label"
                          htmlFor={`swot-${quadrant.id}-${index}`}
                        >
                          {quadrant.title} {index + 1}
                        </label>
                        <input
                          id={`swot-${quadrant.id}-${index}`}
                          className="input"
                          value={entry}
                          onChange={(e) =>
                            updateEntry(quadrant.id, index, e.target.value)
                          }
                          placeholder="Add a point…"
                        />
                      </div>
                      <IconButton
                        label={`Remove ${quadrant.title} point ${index + 1}`}
                        variant="danger"
                        onClick={() => removeEntry(quadrant.id, index)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </IconButton>
                    </div>
                  ))}
                </div>

                <div className="mt-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Plus className="h-4 w-4" aria-hidden />}
                    onClick={() => addEntry(quadrant.id)}
                  >
                    Add point
                  </Button>
                </div>
              </fieldset>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Strengths" value={summary.strengths.length} tone="mint" />
            <StatBox label="Weaknesses" value={summary.weaknesses.length} tone="coral" />
            <StatBox label="Opportunities" value={summary.opportunities.length} tone="yellow" />
            <StatBox label="Threats" value={summary.threats.length} tone="blue" />
          </StatRow>

          <div className="min-w-0">
            <div className="label">Generated summary</div>
            <div className="border-2 border-ink bg-accent-mint/40 p-3">
              <pre className="whitespace-pre-wrap break-words font-sans text-sm">
                {summary.text || 'Add points to generate a summary.'}
              </pre>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={summary.text} label="Copy summary" size="sm" />
            <CopyButton value={markdown} label="Copy grid as Markdown" size="sm" />
            <CopyButton value={gridTable} label="Copy grid as table" size="sm" />
          </div>

          <div className="min-w-0">
            <div className="label">SWOT grid</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="w-24 border-2 border-ink bg-ink px-2 py-1 text-left font-display text-xs uppercase tracking-wide text-paper">
                      &nbsp;
                    </th>
                    <th className="border-2 border-ink bg-accent-mint px-2 py-1 text-left font-display text-xs uppercase tracking-wide">
                      Strengths
                    </th>
                    <th className="border-2 border-ink bg-accent-coral px-2 py-1 text-left font-display text-xs uppercase tracking-wide">
                      Weaknesses
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th className="border-2 border-ink bg-accent-yellow px-2 py-1 text-left align-top font-display text-xs uppercase tracking-wide">
                      Internal
                    </th>
                    <td className="border-2 border-ink px-2 py-1 align-top">
                      {summary.strengths.length > 0 ? (
                        <ul className="flex list-disc flex-col gap-1 pl-4">
                          {summary.strengths.map((entry, index) => (
                            <li key={`${index}-${entry}`}>{entry}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-ink-400">Nothing recorded.</span>
                      )}
                    </td>
                    <td className="border-2 border-ink px-2 py-1 align-top">
                      {summary.weaknesses.length > 0 ? (
                        <ul className="flex list-disc flex-col gap-1 pl-4">
                          {summary.weaknesses.map((entry, index) => (
                            <li key={`${index}-${entry}`}>{entry}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-ink-400">Nothing recorded.</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th className="border-2 border-ink bg-accent-blue px-2 py-1 text-left align-top font-display text-xs uppercase tracking-wide">
                      External
                    </th>
                    <td className="border-2 border-ink px-2 py-1 align-top">
                      {summary.opportunities.length > 0 ? (
                        <ul className="flex list-disc flex-col gap-1 pl-4">
                          {summary.opportunities.map((entry, index) => (
                            <li key={`${index}-${entry}`}>{entry}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-ink-400">Nothing recorded.</span>
                      )}
                    </td>
                    <td className="border-2 border-ink px-2 py-1 align-top">
                      {summary.threats.length > 0 ? (
                        <ul className="flex list-disc flex-col gap-1 pl-4">
                          {summary.threats.map((entry, index) => (
                            <li key={`${index}-${entry}`}>{entry}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-ink-400">Nothing recorded.</span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="min-w-0">
            <div className="label">Markdown version</div>
            <pre className="output-area max-h-[420px] overflow-auto whitespace-pre-wrap break-words">
              {markdown}
            </pre>
          </div>
        </>
      }
    />
  )
}
