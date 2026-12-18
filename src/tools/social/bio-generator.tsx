import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import { User } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { BIO_PLATFORMS, limitFor, platformFor } from './shared'
import { LimitMeter, OutputHeading, Tag } from './social-ui'

interface BioVariant {
  id: string
  label: string
  text: string
}

/** Split a comma-separated skills list into clean entries. */
function parseList(value: string): string[] {
  return value
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export default function BioGenerator({ tool }: ToolComponentProps) {
  const [platformId, setPlatformId] = useState('instagram')
  const [role, setRole] = useState('')
  const [skills, setSkills] = useState('')
  const [goal, setGoal] = useState('')

  const platform = platformFor(BIO_PLATFORMS, platformId)
  const limit = limitFor(BIO_PLATFORMS, platformId)

  const variants = useMemo<BioVariant[]>(() => {
    const cleanRole = role.trim()
    const skillList = parseList(skills)
    const cleanGoal = goal.trim()

    if (!cleanRole && skillList.length === 0 && !cleanGoal) return []

    const r = cleanRole || 'creator'
    const g = cleanGoal || 'sharing what I learn'
    const s1 = skillList[0] ?? 'storytelling'
    const s2 = skillList[1] ?? 'community'
    const s3 = skillList[2] ?? 'consistency'
    const s4 = skillList[3]
    const skillsInline = skillList.length > 0 ? skillList.join(' · ') : 'content · community · consistency'

    return [
      {
        id: 'classic',
        label: 'Classic',
        text: `${r} | ${skillsInline}`,
      },
      {
        id: 'goal-first',
        label: 'Goal first',
        text: `${g}\n${r} — ${s1}, ${s2}${s3 ? `, ${s3}` : ''}`,
      },
      {
        id: 'emoji',
        label: 'With emoji',
        text: `${r} ✨ ${s1} · ${s2}${s3 ? ` · ${s3}` : ''}\n${g}`,
      },
      {
        id: 'personality',
        label: 'Personality',
        text: `Mostly ${s1}. Sometimes ${s2}. Always ${s3}.\n${r}`,
      },
      {
        id: 'service',
        label: 'Service-led',
        text: `${r} helping brands with ${s1} & ${s2}. ${g}.`,
      },
      {
        id: 'minimal',
        label: 'Minimal',
        text: `${r}\n${s1} · ${s2}${s4 ? ` · ${s4}` : ''}`,
      },
      {
        id: 'statement',
        label: 'Statement',
        text: `I make ${s1} happen. ${r}. ${g}.`,
      },
    ]
  }, [role, skills, goal])

  const reset = () => {
    setPlatformId('instagram')
    setRole('')
    setSkills('')
    setGoal('')
  }

  const longest = useMemo(
    () => variants.reduce((max, v) => (v.text.length > max.length ? v.text : max), ''),
    [variants],
  )

  return (
    <ToolShell
      inputTitle="Your details"
      outputTitle="Bio variants"
      inputAccent="mint"
      outputAccent="yellow"
      input={
        <>
          <div>
            <label className="label" htmlFor="bio-platform">
              Platform
            </label>
            <select
              id="bio-platform"
              className="select"
              value={platformId}
              onChange={(e) => setPlatformId(e.target.value)}
            >
              {BIO_PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.limit.toLocaleString()} characters
                </option>
              ))}
            </select>
          </div>

          <ToolInput
            id="bio-role"
            label="Role"
            value={role}
            onChange={setRole}
            placeholder="Landscape photographer"
            hint="What you do, in a few words."
          />

          <ToolInput
            id="bio-skills"
            label="Skills"
            value={skills}
            onChange={setSkills}
            placeholder="wedding photography, editing, colour grading"
            hint="Separate with commas. The first three shape the suggestions."
          />

          <ToolInput
            id="bio-goal"
            label="Goal"
            value={goal}
            onChange={setGoal}
            placeholder="booking 2025 weddings"
            hint="What you want the bio to achieve."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {variants.length === 0 ? (
            <EmptyState
              icon={<User className="h-6 w-6" aria-hidden />}
              title="No bios yet"
              description="Fill in your role, skills and goal to get seven ready-to-use bios."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Variants" value={variants.length} tone="yellow" />
                <StatBox label="Limit" value={limit.toLocaleString()} tone="blue" />
                <StatBox
                  label="Fits"
                  value={variants.filter((v) => v.text.length <= limit).length}
                  tone="mint"
                />
                <StatBox
                  label="Too long"
                  value={variants.filter((v) => v.text.length > limit).length}
                  tone="coral"
                />
              </StatRow>

              <LimitMeter
                label={`Longest variant vs ${platform.name} limit`}
                value={longest.length}
                limit={limit}
              />

              <OutputHeading>Suggestions</OutputHeading>
              <div className="flex flex-col gap-3">
                {variants.map((variant) => {
                  const over = variant.text.length - limit
                  const isOver = over > 0
                  return (
                    <div
                      key={variant.id}
                      className="flex flex-col gap-2 border-2 border-ink bg-card p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-xs font-bold uppercase tracking-widest">
                          {variant.label}
                        </span>
                        <Tag tone={isOver ? 'coral' : 'mint'}>
                          {variant.text.length} / {limit}
                        </Tag>
                        {isOver && (
                          <span className="text-[11px] font-bold text-ink">
                            {over} characters over the {platform.name} limit
                          </span>
                        )}
                      </div>
                      <pre className="output-area whitespace-pre-wrap break-words">
                        {variant.text}
                      </pre>
                      <div className="flex flex-wrap gap-2">
                        <CopyButton value={variant.text} label="Copy" size="sm" />
                        {isOver && (
                          <CopyButton
                            value={variant.text.slice(0, limit - 1).trimEnd() + '…'}
                            label="Copy trimmed"
                            size="sm"
                          />
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              <p className="hint">
                {tool.name} writes every variant within {platform.name}&apos;s{' '}
                {limit.toLocaleString()}-character bio limit unless the flag above says otherwise.
              </p>
            </>
          )}
        </>
      }
    />
  )
}
