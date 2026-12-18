import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import { AtSign, Hash } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import {
  POST_PLATFORMS,
  X_TCO_LENGTH,
  extractHashtags,
  extractMentions,
  limitFor,
  platformFor,
  tally,
  xEffectiveLength,
} from './shared'
import { LimitMeter, OutputHeading, Tag } from './social-ui'

export default function MentionsCounter({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [platformId, setPlatformId] = useState('instagram')

  const platform = platformFor(POST_PLATFORMS, platformId)
  const limit = limitFor(POST_PLATFORMS, platformId)

  const result = useMemo(() => {
    const mentions = extractMentions(text)
    const hashtags = extractHashtags(text)
    const urls = (text.match(/https?:\/\/[^\s]+/gi) ?? []).length
    const effective = xEffectiveLength(text)
    const mentionChars = mentions.reduce((total, m) => total + m.length + 1, 0)
    const hashtagChars = hashtags.reduce((total, h) => total + h.length + 1, 0)

    return {
      mentions: tally(mentions),
      hashtags: tally(hashtags),
      mentionTotal: mentions.length,
      hashtagTotal: hashtags.length,
      urls,
      characters: text.length,
      effective,
      mentionChars,
      hashtagChars,
      uniqueMentions: new Set(mentions).size,
      uniqueHashtags: new Set(hashtags).size,
    }
  }, [text])

  const counted = platformId === 'x' ? result.effective : result.characters
  const remaining = limit - counted
  const over = remaining < 0

  const listText = useMemo(() => {
    const lines: string[] = []
    lines.push('Mentions')
    if (result.mentions.length === 0) lines.push('(none)')
    else for (const entry of result.mentions) lines.push(`@${entry.value}\t${entry.count}`)
    lines.push('')
    lines.push('Hashtags')
    if (result.hashtags.length === 0) lines.push('(none)')
    else for (const entry of result.hashtags) lines.push(`#${entry.value}\t${entry.count}`)
    lines.push('')
    lines.push(
      `${platform.name}: ${counted} / ${limit} characters (${remaining >= 0 ? `${remaining} left` : `${Math.abs(remaining)} over`})`,
    )
    return lines.join('\n')
  }, [result, platform.name, counted, limit, remaining])

  const reset = () => {
    setText('')
    setPlatformId('instagram')
  }

  return (
    <ToolShell
      inputTitle="Your caption"
      outputTitle="Mentions & tags"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <ToolTextArea
            id="mc-text"
            label="Caption text"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Thanks @alex and @sam for joining us — #launch #newdrop"
            hint="Every @handle and #tag is counted, including repeats."
          />

          <div>
            <label className="label" htmlFor="mc-platform">
              Platform limit
            </label>
            <select
              id="mc-platform"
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
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {text.trim() === '' ? (
            <EmptyState
              icon={<AtSign className="h-6 w-6" aria-hidden />}
              title="Nothing counted yet"
              description="Paste a caption to see its mentions, hashtags and remaining space."
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Mentions"
                  value={result.mentionTotal.toLocaleString()}
                  tone="blue"
                  hint={`${result.uniqueMentions} unique`}
                />
                <StatBox
                  label="Hashtags"
                  value={result.hashtagTotal.toLocaleString()}
                  tone="yellow"
                  hint={`${result.uniqueHashtags} unique`}
                />
                <StatBox
                  label="Characters"
                  value={counted.toLocaleString()}
                  tone="mint"
                  hint={`limit ${limit.toLocaleString()}`}
                />
                <StatBox
                  label="Remaining"
                  value={Math.abs(remaining).toLocaleString()}
                  tone={over ? 'coral' : 'neutral'}
                  hint={over ? 'over the limit' : 'characters left'}
                />
              </StatRow>

              <LimitMeter
                label={`${platform.name} allowance`}
                value={counted}
                limit={limit}
              />

              <div className="flex flex-wrap gap-1">
                <Tag tone="blue">
                  Mentions use {result.mentionChars.toLocaleString()} characters
                </Tag>
                <Tag tone="yellow">
                  Hashtags use {result.hashtagChars.toLocaleString()} characters
                </Tag>
                {platformId === 'x' && result.urls > 0 && (
                  <Tag tone="coral">
                    {result.urls} link{result.urls === 1 ? '' : 's'} × {X_TCO_LENGTH} on X
                  </Tag>
                )}
              </div>

              <OutputHeading>Mentions</OutputHeading>
              {result.mentions.length === 0 ? (
                <p className="text-sm text-ink-400">No @mentions found.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {result.mentions.map((entry) => (
                    <li
                      key={entry.value}
                      className="flex items-center justify-between gap-2 border-2 border-ink bg-card px-2 py-1"
                    >
                      <span className="min-w-0 break-all font-mono text-sm font-bold">
                        @{entry.value}
                      </span>
                      <span className="shrink-0 font-display text-xs font-bold uppercase">
                        × {entry.count}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <OutputHeading>Hashtags</OutputHeading>
              {result.hashtags.length === 0 ? (
                <p className="text-sm text-ink-400">
                  No hashtags found. <Hash className="inline h-3 w-3" aria-hidden />
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {result.hashtags.map((entry) => (
                    <li
                      key={entry.value}
                      className="flex items-center justify-between gap-2 border-2 border-ink bg-card px-2 py-1"
                    >
                      <span className="min-w-0 break-all font-mono text-sm font-bold">
                        #{entry.value}
                      </span>
                      <span className="shrink-0 font-display text-xs font-bold uppercase">
                        × {entry.count}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap gap-2">
                <CopyButton value={listText} label="Copy list" size="sm" />
                <CopyButton value={text} label="Copy caption" size="sm" />
              </div>
              <p className="hint">
                {tool.name} counts every mention and tag, repeats included.
              </p>
            </>
          )}
        </>
      }
    />
  )
}
