import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import { Monitor } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { LimitMeter, OutputHeading, Tag } from './social-ui'

interface PreviewPlatform {
  id: string
  name: string
  limit: number
  /** How the platform visually marks a cut-off post. */
  accent: string
  handle: string
  time: string
  /** X shows the URL separately, so the body itself has more room. */
  showLink?: boolean
}

const PLATFORMS: PreviewPlatform[] = [
  { id: 'x', name: 'X', limit: 280, accent: 'bg-accent-blue', handle: '@yourhandle', time: 'now' },
  {
    id: 'instagram',
    name: 'Instagram',
    limit: 2200,
    accent: 'bg-accent-coral',
    handle: 'yourhandle',
    time: '2 min ago',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    limit: 3000,
    accent: 'bg-accent-blue',
    handle: 'Your Name',
    time: '1 hr',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    limit: 63206,
    accent: 'bg-accent-mint',
    handle: 'Your Page',
    time: '3 hr',
  },
]

export default function PlatformPreview({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')

  const previews = useMemo(
    () =>
      PLATFORMS.map((platform) => {
        const truncated = text.length > platform.limit
        const visible = truncated ? text.slice(0, platform.limit) : text
        const remainder = text.length - platform.limit
        return { platform, visible, truncated, remainder }
      }),
    [text],
  )

  const reset = () => setText('')

  return (
    <ToolShell
      inputTitle="Your caption"
      outputTitle="Mock previews"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <ToolTextArea
            id="pp-text"
            label="Caption text"
            value={text}
            onChange={setText}
            rows={14}
            placeholder="Paste your caption to see how it looks on each platform…"
            hint="Each mock truncates at that platform's real character limit."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
            <CopyButton value={text} label="Copy caption" size="sm" />
          </div>
        </>
      }
      output={
        <>
          {text.trim() === '' ? (
            <EmptyState
              icon={<Monitor className="h-6 w-6" aria-hidden />}
              title="Nothing to preview"
              description="Paste a caption and all four platform cards appear here."
            />
          ) : (
            <>
              <StatRow>
                {PLATFORMS.map((platform) => (
                  <StatBox
                    key={platform.id}
                    label={platform.name}
                    value={`${text.length.toLocaleString()} / ${platform.limit.toLocaleString()}`}
                    tone={
                      text.length > platform.limit ? 'coral' : 'mint'
                    }
                    hint={text.length > platform.limit ? 'truncated' : 'fits'}
                  />
                ))}
              </StatRow>

              <OutputHeading>Side by side</OutputHeading>
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {previews.map(({ platform, visible, truncated, remainder }) => (
                  <div key={platform.id} className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-xs font-bold uppercase tracking-widest">
                        {platform.name}
                      </span>
                      <Tag tone={truncated ? 'coral' : 'mint'}>
                        {truncated ? `${remainder.toLocaleString()} cut` : 'full post'}
                      </Tag>
                    </div>

                    <div className="border-2 border-ink bg-card">
                      <div className={`h-2 w-full ${platform.accent}`} />
                      <div className="p-3">
                        <div className="flex items-center gap-2">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-accent-yellow font-display text-xs font-bold">
                            {platform.handle.replace(/[@\s]/g, '').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold">
                              {platform.handle}
                            </p>
                            <p className="text-[11px] text-ink-400">{platform.time}</p>
                          </div>
                        </div>
                        <p className="mt-3 whitespace-pre-wrap break-words text-sm">
                          {visible}
                          {truncated && (
                            <span className="font-bold text-ink-600"> … more</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <LimitMeter
                      label={`${platform.name} characters`}
                      value={text.length}
                      limit={platform.limit}
                    />
                  </div>
                ))}
              </div>

              <p className="hint">
                {tool.name} uses each platform&apos;s published character limit — the mock layout
                is simplified, the limits are not.
              </p>
            </>
          )}
        </>
      }
    />
  )
}
