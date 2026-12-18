import { useCallback, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { downloadBlob, formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  BADGE_STYLES,
  DEFAULT_BADGE,
  LOGOS,
  badgeMarkdown,
  badgeSvg,
  logoById,
  measureBadge,
  type BadgeSpec,
  type BadgeStyle,
} from './lib/badges'

/**
 * Badge Generator — draws a status badge as an SVG.
 *
 * The SVG is built here, in this tab. Nothing is fetched from a badge service,
 * so the file can be saved and used offline.
 */

const COLOUR_PRESETS = [
  { label: 'Green', value: '#4C1' },
  { label: 'Bright green', value: '#97CA00' },
  { label: 'Yellow', value: '#DFB317' },
  { label: 'Orange', value: '#FE7D37' },
  { label: 'Red', value: '#E05D44' },
  { label: 'Blue', value: '#007EC6' },
  { label: 'Grey', value: '#555555' },
  { label: 'Black', value: '#171717' },
]

export default function BadgeGeneratorTool(_props: ToolComponentProps) {
  const [label, setLabel] = useState(DEFAULT_BADGE.label)
  const [message, setMessage] = useState(DEFAULT_BADGE.message)
  const [style, setStyle] = useState<BadgeStyle>(DEFAULT_BADGE.style)
  const [labelColour, setLabelColour] = useState(DEFAULT_BADGE.labelColour)
  const [messageColour, setMessageColour] = useState(DEFAULT_BADGE.messageColour)
  const [labelTextColour, setLabelTextColour] = useState(DEFAULT_BADGE.labelTextColour)
  const [messageTextColour, setMessageTextColour] = useState(DEFAULT_BADGE.messageTextColour)
  const [logo, setLogo] = useState(DEFAULT_BADGE.logo)

  const spec: BadgeSpec = useMemo(
    () => ({
      style,
      label,
      message,
      labelColour,
      messageColour,
      labelTextColour,
      messageTextColour,
      align: 'left',
      logo,
    }),
    [
      label,
      labelColour,
      labelTextColour,
      logo,
      message,
      messageColour,
      messageTextColour,
      style,
    ],
  )

  const svg = useMemo(() => badgeSvg(spec), [spec])
  const metrics = useMemo(() => measureBadge(spec), [spec])
  const markdown = useMemo(() => badgeMarkdown(spec), [spec])

  const download = useCallback(() => {
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), 'badge.svg')
  }, [svg])

  const reset = useCallback(() => {
    setLabel(DEFAULT_BADGE.label)
    setMessage(DEFAULT_BADGE.message)
    setStyle(DEFAULT_BADGE.style)
    setLabelColour(DEFAULT_BADGE.labelColour)
    setMessageColour(DEFAULT_BADGE.messageColour)
    setLabelTextColour(DEFAULT_BADGE.labelTextColour)
    setMessageTextColour(DEFAULT_BADGE.messageTextColour)
    setLogo(DEFAULT_BADGE.logo)
  }, [])

  return (
    <ToolShell
      inputTitle="Badge"
      outputTitle="Preview"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label" htmlFor="badge-style">
                Style
              </label>
              <select
                id="badge-style"
                className="select"
                value={style}
                onChange={(event) => setStyle(event.target.value as BadgeStyle)}
              >
                {BADGE_STYLES.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.label}
                  </option>
                ))}
              </select>
              <p className="hint mt-1">
                {BADGE_STYLES.find((entry) => entry.value === style)?.hint}
              </p>
            </div>
            <div>
              <label className="label" htmlFor="badge-logo">
                Logo
              </label>
              <select
                id="badge-logo"
                className="select"
                value={logo}
                onChange={(event) => setLogo(event.target.value)}
              >
                {LOGOS.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="badge-label-colour">
                Label colour
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="badge-label-colour"
                  type="color"
                  className="h-10 w-14 shrink-0 cursor-pointer border-2 border-ink bg-card p-1"
                  value={labelColour}
                  onChange={(event) => setLabelColour(event.target.value)}
                />
                <input
                  type="text"
                  className="input font-mono text-xs"
                  value={labelColour}
                  onChange={(event) => setLabelColour(event.target.value)}
                  aria-label="Label colour hex value"
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="badge-message-colour">
                Message colour
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="badge-message-colour"
                  type="color"
                  className="h-10 w-14 shrink-0 cursor-pointer border-2 border-ink bg-card p-1"
                  value={messageColour}
                  onChange={(event) => setMessageColour(event.target.value)}
                />
                <input
                  type="text"
                  className="input font-mono text-xs"
                  value={messageColour}
                  onChange={(event) => setMessageColour(event.target.value)}
                  aria-label="Message colour hex value"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="badge-label-text">
                Label text colour
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="badge-label-text"
                  type="color"
                  className="h-10 w-14 shrink-0 cursor-pointer border-2 border-ink bg-card p-1"
                  value={labelTextColour}
                  onChange={(event) => setLabelTextColour(event.target.value)}
                />
                <input
                  type="text"
                  className="input font-mono text-xs"
                  value={labelTextColour}
                  onChange={(event) => setLabelTextColour(event.target.value)}
                  aria-label="Label text colour hex value"
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="badge-message-text">
                Message text colour
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="badge-message-text"
                  type="color"
                  className="h-10 w-14 shrink-0 cursor-pointer border-2 border-ink bg-card p-1"
                  value={messageTextColour}
                  onChange={(event) => setMessageTextColour(event.target.value)}
                />
                <input
                  type="text"
                  className="input font-mono text-xs"
                  value={messageTextColour}
                  onChange={(event) => setMessageTextColour(event.target.value)}
                  aria-label="Message text colour hex value"
                />
              </div>
            </div>
          </div>

          <div>
            <p className="label">Quick colours</p>
            <div className="flex flex-wrap gap-2">
              {COLOUR_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  className="border-2 border-ink px-2 py-1 font-mono text-[11px]"
                  style={{ backgroundColor: preset.value, color: '#FFFFFF' }}
                  onClick={() => setMessageColour(preset.value)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <Button size="sm" variant="ghost" onClick={reset}>
            Reset
          </Button>
        </div>
      }
      input={
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <ToolInput
              label="Label"
              id="badge-label"
              value={label}
              onChange={setLabel}
              placeholder="build"
            />
            <ToolInput
              label="Message"
              id="badge-message"
              value={message}
              onChange={setMessage}
              placeholder="passing"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={download} disabled={!label && !message}>
              Download the SVG
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Size" value={`${metrics.width} × ${metrics.height} px`} tone="yellow" />
            <StatBox label="Style" value={BADGE_STYLES.find((entry) => entry.value === style)?.label ?? style} tone="blue" />
            <StatBox label="Logo" value={logoById(logo).label} tone="mint" />
            <StatBox label="SVG size" value={formatBytes(new Blob([svg]).size)} />
          </StatRow>

          <div className="flex min-h-[90px] items-center justify-center border-2 border-ink bg-card p-4">
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
              alt={`Badge: ${label} ${message}`}
              className="max-w-full"
            />
          </div>

          <ToolOutput
            value={markdown}
            emptyMessage="The Markdown snippet appears here."
          />

          <details className="border-2 border-ink bg-card p-3">
            <summary className="cursor-pointer font-display text-xs font-bold uppercase tracking-wider">
              SVG source
            </summary>
            <pre className="mt-2 max-h-[240px] overflow-auto whitespace-pre-wrap font-mono text-[11px] text-ink-600">
              {svg}
            </pre>
          </details>

          <p className="hint">
            The badge is drawn here as an SVG, so the download works offline and can be edited in
            any vector editor. The Markdown snippet points at the public shields.io service — use it
            only if you are happy for that request to be made.
          </p>
        </>
      }
    />
  )
}
