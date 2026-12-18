import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { CalendarClock, Hash } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import {
  CALENDAR_FORMATS,
  CADENCES,
  HASHTAG_KIND_LABELS,
  PLATFORM_LIMITS,
  buildContentCalendar,
  buildHashtagMix,
  cadence,
  hashtagGuard,
  splitHashtagMix,
  type Cadence,
  type HashtagKind,
} from './lib'
import {
  DetailRow,
  Field,
  NumberField,
  SelectField,
  SubHead,
  Tag,
  TemplateNotice,
  TextAreaField,
  TextField,
} from './ui'

/**
 * The content calendar and hashtag mix tools.
 *
 * One file serves two catalogue entries; each one branches on `tool.id`.
 */
export default function SocialPlanningTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'soc-content-calendar-planner':
      return <ContentCalendarTool />
    case 'soc-hashtag-mix-generator':
      return <HashtagMixTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No social planning tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  Content calendar                                                             */
/* -------------------------------------------------------------------------- */

const PLATFORM_OPTIONS = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'x', label: 'X (Twitter)' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'facebook', label: 'Facebook' },
]

function ContentCalendarTool() {
  const [topic, setTopic] = useState('home espresso')
  const [startDate, setStartDate] = useState('2026-01-05')
  const [weeks, setWeeks] = useState('4')
  const [cadenceId, setCadenceId] = useState<Cadence>('three-per-week')
  const [platform, setPlatform] = useState('instagram')
  const [pillarsText, setPillarsText] = useState('Tips\nGear reviews\nBehind the scenes')
  const [formats, setFormats] = useState<string[]>(['Image', 'Carousel', 'Short video'])

  const pillars = useMemo(
    () => pillarsText.split('\n').map((line) => line.trim()).filter((line) => line !== ''),
    [pillarsText],
  )

  const slots = useMemo(
    () =>
      buildContentCalendar({
        startDate,
        weeks: Number(weeks) || 4,
        postsPerWeek: cadence(cadenceId).postsPerWeek,
        pillars,
        platform,
        formats,
        topic,
      }),
    [startDate, weeks, cadenceId, pillars, platform, formats, topic],
  )

  const weeklyCounts = useMemo(() => {
    const counts = new Map<number, number>()
    for (const slot of slots) {
      counts.set(slot.week, (counts.get(slot.week) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => a[0] - b[0])
  }, [slots])

  const goodFits = useMemo(() => slots.filter((slot) => slot.fit === 'good').length, [slots])

  const calendarText = useMemo(
    () =>
      slots
        .map(
          (slot) =>
            `Week ${slot.week} · ${slot.day} ${slot.date}\n  ${slot.pillar} — ${slot.format}\n  ${slot.theme}\n  Fit: ${slot.fit} — ${slot.fitNote}`,
        )
        .join('\n\n'),
    [slots],
  )

  const reset = () => {
    setTopic('home espresso')
    setStartDate('2026-01-05')
    setWeeks('4')
    setCadenceId('three-per-week')
    setPlatform('instagram')
    setPillarsText('Tips\nGear reviews\nBehind the scenes')
    setFormats(['Image', 'Carousel', 'Short video'])
  }

  return (
    <ToolShell
      inputTitle="Your plan"
      outputTitle="Calendar"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <div className="flex flex-col gap-3">
          <TextField
            id="soc-cal-topic"
            label="Topic"
            value={topic}
            onChange={setTopic}
            placeholder="home espresso"
            hint="Named in every slot so the plan reads as one campaign."
          />

          <Field label="First Monday" htmlFor="soc-cal-start">
            <input
              id="soc-cal-start"
              type="date"
              className="input"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </Field>

          <NumberField
            id="soc-cal-weeks"
            label="Weeks to plan"
            value={weeks}
            onChange={setWeeks}
            min={1}
            max={26}
          />

          <SelectField<Cadence>
            label="Cadence"
            htmlFor="soc-cal-cadence"
            value={cadenceId}
            onChange={setCadenceId}
            options={CADENCES.map((entry) => ({ value: entry.id, label: entry.label }))}
            hint={`${cadence(cadenceId).postsPerWeek} posts a week, spread across the week.`}
          />

          <SelectField
            label="Platform"
            htmlFor="soc-cal-platform"
            value={platform}
            onChange={setPlatform}
            options={PLATFORM_OPTIONS}
            hint="Each slot is checked against how that platform treats the chosen format."
          />

          <TextAreaField
            id="soc-cal-pillars"
            label="Content pillars (one per line)"
            value={pillarsText}
            onChange={setPillarsText}
            rows={4}
            placeholder={'Tips\nGear reviews\nBehind the scenes'}
            hint="The calendar rotates through these in order."
          />

          <fieldset className="min-w-0 border-2 border-ink p-3">
            <legend className="px-2 font-display text-xs font-bold uppercase tracking-wider">
              Formats to rotate
            </legend>
            <div className="flex flex-wrap gap-2">
              {CALENDAR_FORMATS.map((format) => {
                const active = formats.includes(format)
                return (
                  <button
                    key={format}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setFormats((current) =>
                        current.includes(format)
                          ? current.filter((item) => item !== format)
                          : [...current, format],
                      )
                    }
                    className={`btn btn-sm ${active ? 'btn-dark' : 'btn-default'}`}
                  >
                    {format}
                  </button>
                )
              })}
            </div>
            <p className="hint mt-2">Pick at least one. Unchecked formats are left out of the plan.</p>
          </fieldset>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {slots.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-6 w-6" aria-hidden />}
              title="No slots yet"
              description="Set a start date, a cadence and at least one content pillar."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Posts" value={slots.length} tone="yellow" />
                <StatBox label="Weeks" value={weeklyCounts.length} tone="blue" />
                <StatBox
                  label="Per week"
                  value={cadence(cadenceId).postsPerWeek}
                  tone="mint"
                />
                <StatBox
                  label="Strong fits"
                  value={`${goodFits}/${slots.length}`}
                  tone="coral"
                  hint="format suits the platform"
                />
              </StatRow>

              <div>
                <SubHead>Posts per week</SubHead>
                <div className="mt-1">
                  {weeklyCounts.map(([week, count]) => (
                    <DetailRow
                      key={week}
                      label={`Week ${week}`}
                      value={
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[13px]">{count}</span>
                          <Tag tone="neutral">posts</Tag>
                        </span>
                      }
                    />
                  ))}
                </div>
              </div>

              <ol className="flex flex-col gap-2">
                {slots.map((slot, index) => (
                  <li key={`${slot.week}-${slot.position}-${index}`} className="border-2 border-ink bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-xs font-bold uppercase tracking-widest">
                        Week {slot.week} · {slot.day}
                      </span>
                      <Tag tone="neutral">{slot.date}</Tag>
                      <Tag tone={slot.fit === 'good' ? 'mint' : slot.fit === 'ok' ? 'yellow' : 'coral'}>
                        fit: {slot.fit}
                      </Tag>
                    </div>
                    <p className="mt-1 text-sm">
                      <span className="font-bold">{slot.pillar}</span> — {slot.format}
                    </p>
                    <p className="mt-0.5 text-sm text-ink-600">{slot.theme}</p>
                    <p className="mt-0.5 text-xs text-ink-600">{slot.fitNote}</p>
                  </li>
                ))}
              </ol>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={calendarText} label="Copy calendar" size="sm" />
              </div>
            </>
          )}
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  Hashtag mix                                                                  */
/* -------------------------------------------------------------------------- */

function HashtagMixTool() {
  const [topic, setTopic] = useState('home espresso')
  const [keywordsText, setKeywordsText] = useState('pourover, espresso machine')
  const [brand, setBrand] = useState('Acme Coffee')
  const [total, setTotal] = useState('15')
  const [reachShare, setReachShare] = useState('40')
  const [brandCount, setBrandCount] = useState('1')
  const [platform, setPlatform] = useState('instagram')

  const keywords = useMemo(
    () => keywordsText.split(/[,\n]/).map((word) => word.trim()).filter((word) => word !== ''),
    [keywordsText],
  )

  const split = useMemo(
    () => splitHashtagMix(Number(total) || 0, Number(reachShare) || 0),
    [total, reachShare],
  )

  const mix = useMemo(
    () =>
      buildHashtagMix({
        topic,
        keywords,
        brand,
        broadCount: split.broad,
        nicheCount: split.niche,
        brandCount: Number(brandCount) || 0,
      }),
    [topic, keywords, brand, split, brandCount],
  )

  const guard = useMemo(() => hashtagGuard(mix.all, platform), [mix.all, platform])

  const reset = () => {
    setTopic('home espresso')
    setKeywordsText('pourover, espresso machine')
    setBrand('Acme Coffee')
    setTotal('15')
    setReachShare('40')
    setBrandCount('1')
    setPlatform('instagram')
  }

  const kinds: HashtagKind[] = ['broad', 'niche', 'brand']

  return (
    <ToolShell
      inputTitle="Your tags"
      outputTitle="Hashtag mix"
      inputAccent="mint"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <TextField
            id="soc-tag-topic"
            label="Topic"
            value={topic}
            onChange={setTopic}
            placeholder="home espresso"
          />

          <TextAreaField
            id="soc-tag-keywords"
            label="Extra keywords (comma separated)"
            value={keywordsText}
            onChange={setKeywordsText}
            rows={2}
            placeholder="pourover, espresso machine"
            hint="Each one becomes a niche tag."
          />

          <TextField
            id="soc-tag-brand"
            label="Brand or handle (optional)"
            value={brand}
            onChange={setBrand}
            placeholder="Acme Coffee"
          />

          <NumberField
            id="soc-tag-total"
            label="Total tags"
            value={total}
            onChange={setTotal}
            min={0}
            max={60}
          />

          <Field label="Reach / niche split" htmlFor="soc-tag-split">
            <input
              id="soc-tag-split"
              type="range"
              className="w-full accent-[#171717]"
              value={reachShare}
              min={0}
              max={100}
              step={5}
              onChange={(event) => setReachShare(event.target.value)}
            />
            <p className="hint mt-1">
              {reachShare}% broad reach, {100 - Number(reachShare)}% niche — {split.broad} broad and{' '}
              {split.niche} niche tags.
            </p>
          </Field>

          <NumberField
            id="soc-tag-brand-count"
            label="Brand tags"
            value={brandCount}
            onChange={setBrandCount}
            min={0}
            max={2}
          />

          <SelectField
            label="Check against"
            htmlFor="soc-tag-platform"
            value={platform}
            onChange={setPlatform}
            options={PLATFORM_LIMITS.map((entry) => ({ value: entry.id, label: entry.label }))}
            hint="The character-count guard for the platform you post on."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <TemplateNotice>
            These tags are generated from patterns around your topic — there is no live trend data
            available in the browser. Treat them as a starting set and swap in tags you know work.
          </TemplateNotice>

          {mix.all.length === 0 ? (
            <EmptyState
              icon={<Hash className="h-6 w-6" aria-hidden />}
              title="No tags yet"
              description="Type a topic and pick a reach / niche split."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Tags" value={mix.all.length} tone="yellow" />
                <StatBox label="Broad" value={mix.groups.broad.length} tone="blue" />
                <StatBox label="Niche" value={mix.groups.niche.length} tone="mint" />
                <StatBox
                  label="Duplicates removed"
                  value={mix.duplicatesRemoved}
                  tone="coral"
                  hint="repeats of the same word"
                />
              </StatRow>

              <div>
                <SubHead>Grouped by type</SubHead>
                <div className="mt-1 flex flex-col gap-2">
                  {kinds.map((kind) => (
                    <div key={kind} className="border-2 border-ink bg-card p-2">
                      <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                        {HASHTAG_KIND_LABELS[kind]}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {mix.groups[kind].length === 0 ? (
                          <span className="text-xs text-ink-400">none</span>
                        ) : (
                          mix.groups[kind].map((tag) => (
                            <span key={tag} className="chip chip-blue">
                              {tag}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <SubHead>Character-count guard</SubHead>
                <div className="mt-1">
                  <DetailRow
                    label={guard.platform.label}
                    value={
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[13px]">{guard.used}</span>
                        <span className="text-ink-400">of {guard.platform.limit}</span>
                        <Tag tone={guard.fits ? 'mint' : 'coral'}>
                          {guard.fits ? 'fits' : `${-guard.remaining} over`}
                        </Tag>
                      </span>
                    }
                  />
                  {guard.maxTags !== undefined && (
                    <DetailRow
                      label="Tag count limit"
                      value={
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[13px]">{guard.count}</span>
                          <span className="text-ink-400">of {guard.maxTags}</span>
                          <Tag tone={guard.overTagLimit ? 'coral' : 'mint'}>
                            {guard.overTagLimit ? 'too many' : 'within limit'}
                          </Tag>
                        </span>
                      }
                    />
                  )}
                </div>
                <p className="hint mt-1">{guard.platform.note}</p>
              </div>

              <div>
                <SubHead>All tags</SubHead>
                <pre className="output-area mt-1 whitespace-pre-wrap break-words">
                  {mix.all.join(' ')}
                </pre>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={mix.all.join(' ')} label="Copy all tags" size="sm" />
              </div>
            </>
          )}
        </div>
      }
    />
  )
}
