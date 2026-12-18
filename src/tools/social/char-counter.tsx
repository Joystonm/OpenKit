import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { splitWords } from '@/utils/text'
import { POST_PLATFORMS, X_TCO_LENGTH, limitFor, platformFor, xEffectiveLength } from './shared'
import { LimitMeter, OutputHeading, Tag } from './social-ui'

/** How many URLs are present — X rewrites each one to a 23-character t.co link. */
function countUrls(text: string): number {
  return (text.match(/https?:\/\/[^\s]+/gi) ?? []).length
}

export default function SocialCharacterCounter({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [platformId, setPlatformId] = useState('x')

  const platform = platformFor(POST_PLATFORMS, platformId)
  const limit = limitFor(POST_PLATFORMS, platformId)

  const stats = useMemo(() => {
    const characters = text.length
    const urls = countUrls(text)
    const effective = xEffectiveLength(text)
    return {
      characters,
      urls,
      effective,
      words: splitWords(text).length,
      lines: text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length,
      over: characters - limit,
      effectiveOver: effective - limit,
    }
  }, [text, limit])

  const usesTco = platformId === 'x' && stats.urls > 0
  const effectiveCount = usesTco ? stats.effective : stats.characters
  const isOver = effectiveCount > limit

  return (
    <ToolShell
      inputTitle="Your post"
      outputTitle="Count"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <ToolTextArea
            id="scc-text"
            label="Post text"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Paste your caption, thread or post here…"
            hint="Counts update as you type."
          />

          <div>
            <label className="label" htmlFor="scc-platform">
              Platform
            </label>
            <select
              id="scc-platform"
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

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setText('')
                setPlatformId('x')
              }}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox
              label="Characters"
              value={stats.characters.toLocaleString()}
              tone="yellow"
              hint={`limit ${limit.toLocaleString()}`}
            />
            <StatBox label="Words" value={stats.words.toLocaleString()} tone="blue" />
            <StatBox label="Lines" value={stats.lines.toLocaleString()} tone="mint" />
            <StatBox
              label="Status"
              value={isOver ? 'Over limit' : 'Within limit'}
              tone={isOver ? 'coral' : 'mint'}
              hint={
                isOver
                  ? `${Math.abs(effectiveCount - limit).toLocaleString()} over`
                  : `${(limit - effectiveCount).toLocaleString()} left`
              }
            />
          </StatRow>

          <LimitMeter
            label={`${platform.name} post`}
            value={effectiveCount}
            limit={limit}
            className="mt-1"
          />

          {usesTco && (
            <div className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-sm">
              <p className="font-display text-xs font-bold uppercase tracking-wide">
                t.co shortening applies
              </p>
              <p className="mt-1 text-ink-600">
                {stats.urls} link{stats.urls === 1 ? '' : 's'} in this post. On X every URL is
                rewritten to a t.co link of exactly {X_TCO_LENGTH} characters, so the platform
                counts {stats.effective.toLocaleString()} characters instead of{' '}
                {stats.characters.toLocaleString()}.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Tag tone="blue">Raw: {stats.characters.toLocaleString()}</Tag>
                <Tag tone="coral">Counted by X: {stats.effective.toLocaleString()}</Tag>
              </div>
            </div>
          )}

          <OutputHeading>Breakdown</OutputHeading>
          <table className="w-full border-collapse text-sm">
            <tbody>
              <tr className="border-b border-ink-200">
                <th scope="row" className="py-1.5 pr-3 text-left font-display text-xs uppercase tracking-wide">
                  Characters
                </th>
                <td className="py-1.5 text-right font-mono font-bold">
                  {stats.characters.toLocaleString()}
                </td>
              </tr>
              <tr className="border-b border-ink-200">
                <th scope="row" className="py-1.5 pr-3 text-left font-display text-xs uppercase tracking-wide">
                  Characters (no spaces)
                </th>
                <td className="py-1.5 text-right font-mono font-bold">
                  {text.replace(/\s/g, '').length.toLocaleString()}
                </td>
              </tr>
              <tr className="border-b border-ink-200">
                <th scope="row" className="py-1.5 pr-3 text-left font-display text-xs uppercase tracking-wide">
                  Words
                </th>
                <td className="py-1.5 text-right font-mono font-bold">
                  {stats.words.toLocaleString()}
                </td>
              </tr>
              <tr className="border-b border-ink-200">
                <th scope="row" className="py-1.5 pr-3 text-left font-display text-xs uppercase tracking-wide">
                  URLs (count as {X_TCO_LENGTH} each on X)
                </th>
                <td className="py-1.5 text-right font-mono font-bold">{stats.urls}</td>
              </tr>
              <tr>
                <th scope="row" className="py-1.5 pr-3 text-left font-display text-xs uppercase tracking-wide">
                  {platform.name} limit
                </th>
                <td className="py-1.5 text-right font-mono font-bold">
                  {limit.toLocaleString()}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={text} label="Copy text" size="sm" />
          </div>
          <p className="hint">
            {tool.name} measures the same limits the platforms publish. Only X shortens links.
          </p>
        </>
      }
    />
  )
}
