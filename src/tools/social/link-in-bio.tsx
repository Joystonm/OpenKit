import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { downloadText } from '@/utils/download'
import { OutputHeading, Tag } from './social-ui'

interface BioLink {
  id: string
  title: string
  url: string
  note: string
  enabled: boolean
}

let nextId = 100
function makeLink(): BioLink {
  nextId += 1
  return { id: `link-${nextId}`, title: '', url: '', note: '', enabled: true }
}

const STARTER_LINKS: BioLink[] = [
  { id: 'link-1', title: 'Shop my ceramics', url: 'https://example.com/shop', note: 'New mugs every Friday', enabled: true },
  { id: 'link-2', title: 'Read the newsletter', url: 'https://example.com/newsletter', note: '', enabled: true },
  { id: 'link-3', title: 'Work with me', url: 'https://example.com/contact', note: 'Commissions open', enabled: false },
]

/** Escape a string for safe inclusion in an HTML attribute or text node. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Only allow http(s) URLs through to the preview as a link target. */
function safeUrl(url: string): string {
  const trimmed = url.trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed === '') return ''
  return `https://${trimmed}`
}

export default function LinkInBioBuilder({ tool }: ToolComponentProps) {
  const [handle, setHandle] = useState('@yourhandle')
  const [bio, setBio] = useState('Sharing what I make and where to find it.')
  const [links, setLinks] = useState<BioLink[]>(STARTER_LINKS)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<BioLink>(makeLink())
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const enabledLinks = useMemo(() => links.filter((link) => link.enabled), [links])

  const update = (id: string, patch: Partial<BioLink>) => {
    setLinks((prev) => prev.map((link) => (link.id === id ? { ...link, ...patch } : link)))
  }

  const addLink = () => {
    if (!draft.title.trim() && !draft.url.trim()) return
    const link: BioLink = { ...draft, id: `link-${nextId}` }
    nextId += 1
    setLinks((prev) => [...prev, link])
    setDraft(makeLink())
  }

  const startEdit = (link: BioLink) => {
    setEditingId(link.id)
    setDraft({ ...link })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setDraft(makeLink())
  }

  const saveEdit = () => {
    if (!editingId) return
    update(editingId, draft)
    setEditingId(null)
    setDraft(makeLink())
  }

  const remove = (id: string) => {
    setLinks((prev) => prev.filter((link) => link.id !== id))
    if (editingId === id) cancelEdit()
  }

  const move = (index: number, direction: -1 | 1) => {
    setLinks((prev) => {
      const next = [...prev]
      const target = index + direction
      if (target < 0 || target >= next.length) return prev
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  const copyLink = async (link: BioLink) => {
    const text = link.note ? `${link.title} — ${link.url}\n${link.note}` : `${link.title} — ${link.url}`
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = text
        textarea.setAttribute('readonly', '')
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopiedId(link.id)
      window.setTimeout(() => setCopiedId((current) => (current === link.id ? null : current)), 1600)
    } catch {
      setCopiedId(null)
    }
  }

  const asText = useMemo(
    () =>
      enabledLinks
        .map((link) => (link.note ? `${link.title} — ${link.url}\n  ${link.note}` : `${link.title} — ${link.url}`))
        .join('\n'),
    [enabledLinks],
  )

  const asJson = useMemo(
    () =>
      JSON.stringify(
        { handle, bio, links: enabledLinks.map(({ title, url, note }) => ({ title, url, note })) },
        null,
        2,
      ),
    [handle, bio, enabledLinks],
  )

  const asHtml = useMemo(() => {
    const items = enabledLinks
      .map(
        (link) =>
          `    <li><a href="${escapeHtml(safeUrl(link.url))}">${escapeHtml(link.title)}</a>${
            link.note ? `<span>${escapeHtml(link.note)}</span>` : ''
          }</li>`,
      )
      .join('\n')
    return `<div class="link-in-bio">
  <h1>${escapeHtml(handle)}</h1>
  <p>${escapeHtml(bio)}</p>
  <ul>
${items || '    <!-- add links -->'}
  </ul>
</div>`
  }, [handle, bio, enabledLinks])

  const reset = () => {
    setHandle('@yourhandle')
    setBio('Sharing what I make and where to find it.')
    setLinks(STARTER_LINKS)
    setEditingId(null)
    setDraft(makeLink())
    setCopiedId(null)
  }

  return (
    <ToolShell
      inputTitle="Your links"
      outputTitle="Preview"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <ToolInput
            id="lib-handle"
            label="Handle"
            value={handle}
            onChange={setHandle}
            placeholder="@yourhandle"
          />

          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="lib-bio">
              Bio text
            </label>
            <textarea
              id="lib-bio"
              className="textarea"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="One line about you."
            />
          </div>

          <OutputHeading>{editingId ? 'Edit link' : 'Add a link'}</OutputHeading>
          <ToolInput
            id="lib-title"
            label="Title"
            value={draft.title}
            onChange={(value) => setDraft((d) => ({ ...d, title: value }))}
            placeholder="Shop my ceramics"
          />
          <ToolInput
            id="lib-url"
            label="URL"
            value={draft.url}
            onChange={(value) => setDraft((d) => ({ ...d, url: value }))}
            placeholder="https://example.com/shop"
          />
          <ToolInput
            id="lib-note"
            label="Note (optional)"
            value={draft.note}
            onChange={(value) => setDraft((d) => ({ ...d, note: value }))}
            placeholder="New mugs every Friday"
          />

          <div className="flex flex-wrap gap-2">
            {editingId ? (
              <>
                <Button variant="primary" onClick={saveEdit}>
                  Save changes
                </Button>
                <Button variant="ghost" onClick={cancelEdit}>
                  Cancel
                </Button>
              </>
            ) : (
              <Button variant="primary" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={addLink}>
                Add link
              </Button>
            )}
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>

          <OutputHeading>Your link list ({links.length})</OutputHeading>
          {links.length === 0 ? (
            <p className="text-sm text-ink-400">No links yet — add one above.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {links.map((link, index) => (
                <li key={link.id} className="border-2 border-ink bg-card p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 flex-1 truncate font-display text-sm font-bold">
                      {link.title || '(untitled)'}
                    </span>
                    {!link.enabled && <Tag tone="coral">Hidden</Tag>}
                  </div>
                  <p className="mt-0.5 break-all font-mono text-[11px] text-ink-600">
                    {link.url || '(no URL)'}
                  </p>
                  {link.note && <p className="mt-0.5 text-[11px] text-ink-600">{link.note}</p>}
                  <div className="mt-2 flex flex-wrap gap-1">
                    <IconButton
                      label={`Move ${link.title || 'link'} up`}
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden />
                    </IconButton>
                    <IconButton
                      label={`Move ${link.title || 'link'} down`}
                      onClick={() => move(index, 1)}
                      disabled={index === links.length - 1}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden />
                    </IconButton>
                    <IconButton label={`Edit ${link.title || 'link'}`} onClick={() => startEdit(link)}>
                      <Pencil className="h-4 w-4" aria-hidden />
                    </IconButton>
                    <IconButton
                      label={link.enabled ? `Hide ${link.title || 'link'}` : `Show ${link.title || 'link'}`}
                      onClick={() => update(link.id, { enabled: !link.enabled })}
                    >
                      {link.enabled ? (
                        <ChevronUp className="h-4 w-4" aria-hidden />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden />
                      )}
                    </IconButton>
                    <IconButton label={`Copy ${link.title || 'link'}`} onClick={() => void copyLink(link)}>
                      <Copy className="h-4 w-4" aria-hidden />
                    </IconButton>
                    <IconButton
                      label={`Delete ${link.title || 'link'}`}
                      variant="danger"
                      onClick={() => remove(link.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </IconButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p role="status" className="min-h-[18px] text-xs font-medium text-ink-600">
            {copiedId
              ? `Copied “${links.find((link) => link.id === copiedId)?.title || 'link'}” to the clipboard.`
              : ''}
          </p>
          <p className="hint">
            {tool.name} keeps hidden links out of the preview and every export.
          </p>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Links" value={links.length} tone="yellow" />
            <StatBox label="Visible" value={enabledLinks.length} tone="mint" />
            <StatBox
              label="Hidden"
              value={links.length - enabledLinks.length}
              tone="coral"
            />
            <StatBox label="Bio length" value={bio.length} tone="blue" />
          </StatRow>

          {enabledLinks.length === 0 ? (
            <EmptyState
              icon={<ExternalLink className="h-6 w-6" aria-hidden />}
              title="No visible links"
              description="Add a link or enable a hidden one to see the preview."
            />
          ) : (
            <div className="flex justify-center">
              <div className="w-full max-w-[320px] border-2 border-ink bg-card shadow-brutal">
                <div className="flex flex-col items-center gap-2 border-b-2 border-ink bg-accent-yellow/40 px-4 py-5">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink bg-accent-coral font-display text-xl font-bold">
                    {handle.replace(/^@/, '').slice(0, 2).toUpperCase() || 'YO'}
                  </div>
                  <p className="font-display text-base font-bold">{handle}</p>
                  <p className="text-center text-xs text-ink-600">{bio}</p>
                </div>
                <ul className="flex flex-col gap-2 p-4">
                  {enabledLinks.map((link) => (
                    <li key={link.id}>
                      <a
                        href={safeUrl(link.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex flex-col items-center gap-0.5 border-2 border-ink bg-accent-mint px-3 py-2 text-center hover:bg-accent-blue/40"
                      >
                        <span className="font-display text-sm font-bold">{link.title}</span>
                        {link.note && <span className="text-[10px] text-ink-600">{link.note}</span>}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <OutputHeading>Export</OutputHeading>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={asText} label="Copy link list" size="sm" />
            <CopyButton value={asHtml} label="Copy HTML" size="sm" />
            <DownloadButton
              value={asHtml}
              filename="link-in-bio.html"
              mime="text/html;charset=utf-8"
              label="Download HTML"
              size="sm"
            />
            <DownloadButton
              value={asJson}
              filename="link-in-bio.json"
              mime="application/json;charset=utf-8"
              label="Download JSON"
              size="sm"
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => downloadText(asText, 'link-in-bio.txt')}
            >
              Download .txt
            </Button>
          </div>
        </>
      }
    />
  )
}
