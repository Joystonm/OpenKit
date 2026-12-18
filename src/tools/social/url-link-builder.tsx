import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { Link as LinkIcon, Plus, Trash2 } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { CHANNEL_PRESETS, EMPTY_UTM, UTM_FIELDS, buildTrackedUrl, shortAlias } from './utm'
import type { UtmParams } from './utm'
import { OutputHeading, Tag } from './social-ui'

interface ChannelRow {
  id: string
  channel: string
  source: string
  medium: string
  campaign: string
  content: string
}

let rowId = 0
function makeRow(): ChannelRow {
  rowId += 1
  return {
    id: `row-${rowId}`,
    channel: '',
    source: '',
    medium: 'social',
    campaign: '',
    content: '',
  }
}

export default function UrlLinkBuilder({ tool }: ToolComponentProps) {
  const [baseUrl, setBaseUrl] = useState('')
  const [utm, setUtm] = useState<UtmParams>(EMPTY_UTM)
  const [presetId, setPresetId] = useState<string>('')
  const [rows, setRows] = useState<ChannelRow[]>([makeRow()])
  const [error, setError] = useState<string | null>(null)

  const trackedUrl = useMemo(() => buildTrackedUrl(baseUrl, utm), [baseUrl, utm])
  const invalid = baseUrl.trim() !== '' && trackedUrl === ''

  const applyPreset = (id: string) => {
    setPresetId(id)
    const preset = CHANNEL_PRESETS.find((p) => p.id === id)
    if (!preset) return
    setUtm((prev) => ({ ...prev, source: preset.source, medium: preset.medium }))
  }

  const rowUrls = useMemo(
    () =>
      rows.map((row) => ({
        row,
        url: buildTrackedUrl(baseUrl, {
          source: row.source,
          medium: row.medium,
          campaign: row.campaign,
          term: '',
          content: row.content,
        }),
        alias: shortAlias(baseUrl, {
          source: row.source,
          medium: row.medium,
          campaign: row.campaign,
          term: '',
          content: row.content,
        }),
      })),
    [rows, baseUrl],
  )

  const tableText = useMemo(
    () =>
      rowUrls
        .map(({ row, url, alias }) =>
          [row.channel || row.source || 'channel', alias, url].join('\t'),
        )
        .join('\n'),
    [rowUrls],
  )

  const updateRow = (id: string, patch: Partial<ChannelRow>) => {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }

  const reset = () => {
    setBaseUrl('')
    setUtm(EMPTY_UTM)
    setPresetId('')
    setRows([makeRow()])
    setError(null)
  }

  return (
    <ToolShell
      inputTitle="Your link"
      outputTitle="Tracked link"
      inputAccent="coral"
      outputAccent="blue"
      input={
        <>
          <ToolInput
            id="ulb-url"
            label="Destination URL"
            value={baseUrl}
            onChange={(value) => {
              setBaseUrl(value)
              setError(null)
            }}
            placeholder="https://example.com/landing-page"
            hint="Query parameters already on the URL are kept."
          />

          <div>
            <label className="label" htmlFor="ulb-preset">
              Channel preset
            </label>
            <select
              id="ulb-preset"
              className="select"
              value={presetId}
              onChange={(e) => applyPreset(e.target.value)}
            >
              <option value="">No preset</option>
              {CHANNEL_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label} — {preset.source} / {preset.medium}
                </option>
              ))}
            </select>
            {presetId && (
              <p className="hint mt-1">
                {CHANNEL_PRESETS.find((p) => p.id === presetId)?.hint}
              </p>
            )}
          </div>

          <OutputHeading>UTM parameters</OutputHeading>
          {UTM_FIELDS.map((field) => (
            <ToolInput
              key={field.key}
              id={`ulb-${field.key}`}
              label={field.label}
              value={utm[field.key]}
              onChange={(value) => setUtm((prev) => ({ ...prev, [field.key]: value }))}
              placeholder=""
              hint={field.hint}
            />
          ))}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setError(
                  invalid
                    ? 'That URL could not be parsed. Enter a full address such as https://example.com.'
                    : null,
                )
              }}
            >
              Validate link
            </Button>
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Base URL" value={baseUrl.trim() ? 'set' : '—'} tone="yellow" />
            <StatBox
              label="Parameters"
              value={UTM_FIELDS.filter((f) => utm[f.key].trim() !== '').length}
              tone="mint"
            />
            <StatBox label="Link length" value={trackedUrl.length} tone="blue" />
            <StatBox label="Channels" value={rows.length} tone="coral" />
          </StatRow>

          {invalid && (
            <ErrorState
              message="That destination could not be parsed. Enter a full address such as https://example.com."
              onRetry={() => {
                setBaseUrl('')
                setError(null)
              }}
            />
          )}

          {!invalid && error && <ErrorState message={error} onRetry={() => setError(null)} />}

          <OutputHeading>Preview</OutputHeading>
          {trackedUrl === '' ? (
            <div className="flex min-h-[80px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              The tracked link appears here once you enter a destination URL.
            </div>
          ) : (
            <pre className="output-area break-all whitespace-pre-wrap">{trackedUrl}</pre>
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={trackedUrl} label="Copy tracked link" size="sm" />
            <DownloadButton
              value={trackedUrl}
              filename="tracked-link.txt"
              label="Download .txt"
              size="sm"
            />
          </div>

          <OutputHeading>Per-channel short links</OutputHeading>
          <p className="hint">
            Add one row per channel to get a separate tracked link for each.
          </p>
          <div className="flex flex-col gap-3">
            {rows.map((row) => {
              const built = rowUrls.find((r) => r.row.id === row.id)
              return (
                <div key={row.id} className="border-2 border-ink bg-card p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      className="input flex-1"
                      value={row.channel}
                      onChange={(e) => updateRow(row.id, { channel: e.target.value })}
                      placeholder="Channel name"
                      aria-label={`Channel name for row ${row.id}`}
                    />
                    <Button
                      size="sm"
                      variant="danger"
                      aria-label={`Remove row ${row.id}`}
                      icon={<Trash2 className="h-4 w-4" aria-hidden />}
                      onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <input
                      className="input"
                      value={row.source}
                      onChange={(e) => updateRow(row.id, { source: e.target.value })}
                      placeholder="utm_source"
                      aria-label={`Source for ${row.channel || row.id}`}
                    />
                    <input
                      className="input"
                      value={row.medium}
                      onChange={(e) => updateRow(row.id, { medium: e.target.value })}
                      placeholder="utm_medium"
                      aria-label={`Medium for ${row.channel || row.id}`}
                    />
                    <input
                      className="input"
                      value={row.campaign}
                      onChange={(e) => updateRow(row.id, { campaign: e.target.value })}
                      placeholder="utm_campaign"
                      aria-label={`Campaign for ${row.channel || row.id}`}
                    />
                    <input
                      className="input"
                      value={row.content}
                      onChange={(e) => updateRow(row.id, { content: e.target.value })}
                      placeholder="utm_content"
                      aria-label={`Content for ${row.channel || row.id}`}
                    />
                  </div>
                  {built && built.url !== '' && (
                    <p className="mt-2 break-all font-mono text-[11px] text-ink-600">{built.url}</p>
                  )}
                </div>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus className="h-4 w-4" aria-hidden />}
              onClick={() => setRows((prev) => [...prev, makeRow()])}
            >
              Add channel row
            </Button>
            <CopyButton value={tableText} label="Copy table" size="sm" />
            <DownloadButton
              value={tableText}
              filename="channel-links.tsv"
              mime="text/tab-separated-values;charset=utf-8"
              label="Download TSV"
              size="sm"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            <Tag tone="coral">
              <LinkIcon className="mr-1 inline h-3 w-3" aria-hidden />
              Tracking is local
            </Tag>
            <Tag>{tool.name}</Tag>
          </div>
        </>
      }
    />
  )
}
