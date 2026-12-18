import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadText, safeFilename } from '@/utils/download'
import { escapeHtml } from './shared'

interface SignatureFields {
  name: string
  title: string
  company: string
  phone: string
  email: string
  website: string
  address: string
  linkedin: string
  twitter: string
  instagram: string
  github: string
}

const EMPTY: SignatureFields = {
  name: '',
  title: '',
  company: '',
  phone: '',
  email: '',
  website: '',
  address: '',
  linkedin: '',
  twitter: '',
  instagram: '',
  github: '',
}

function cleanUrl(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

function plainSignature(fields: SignatureFields): string {
  const lines: string[] = []
  if (fields.name) lines.push(fields.name)
  const roleLine = [fields.title, fields.company].filter(Boolean).join(' | ')
  if (roleLine) lines.push(roleLine)
  if (fields.phone || fields.email) {
    lines.push([fields.phone, fields.email].filter(Boolean).join(' | '))
  }
  if (fields.website) lines.push(cleanUrl(fields.website))
  if (fields.address) lines.push(fields.address)

  const socials: string[] = []
  if (fields.linkedin) socials.push(`LinkedIn: ${cleanUrl(fields.linkedin)}`)
  if (fields.twitter) socials.push(`X: ${cleanUrl(fields.twitter)}`)
  if (fields.instagram) socials.push(`Instagram: ${cleanUrl(fields.instagram)}`)
  if (fields.github) socials.push(`GitHub: ${cleanUrl(fields.github)}`)
  if (socials.length > 0) lines.push(socials.join(' | '))

  return lines.join('\n')
}

function htmlSignature(fields: SignatureFields): string {
  const accent = '#FFE45C'
  const ink = '#171717'
  const muted = '#555555'

  const left: string[] = []
  if (fields.name) {
    left.push(
      `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:${ink};">${escapeHtml(
        fields.name,
      )}</div>`,
    )
  }
  const roleLine = [fields.title, fields.company].filter(Boolean).join(' | ')
  if (roleLine) {
    left.push(
      `<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:${muted};padding-top:2px;">${escapeHtml(
        roleLine,
      )}</div>`,
    )
  }
  if (fields.website) {
    left.push(
      `<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;padding-top:4px;"><a href="${escapeHtml(
        cleanUrl(fields.website),
      )}" style="color:${ink};text-decoration:underline;">${escapeHtml(
        cleanUrl(fields.website),
      )}</a></div>`,
    )
  }

  const right: string[] = []
  if (fields.phone) {
    right.push(
      `<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:${ink};">${escapeHtml(
        fields.phone,
      )}</div>`,
    )
  }
  if (fields.email) {
    right.push(
      `<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:${ink};"><a href="mailto:${escapeHtml(
        fields.email,
      )}" style="color:${ink};text-decoration:underline;">${escapeHtml(fields.email)}</a></div>`,
    )
  }
  if (fields.address) {
    right.push(
      `<div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:${muted};padding-top:2px;">${escapeHtml(
        fields.address,
      ).replace(/\n/g, '<br />')}</div>`,
    )
  }

  const socialCells: string[] = []
  const socials: Array<[string, string]> = [
    ['LinkedIn', fields.linkedin],
    ['X', fields.twitter],
    ['Instagram', fields.instagram],
    ['GitHub', fields.github],
  ]
  socials.forEach(([label, value]) => {
    if (!value.trim()) return
    socialCells.push(
      `<a href="${escapeHtml(cleanUrl(value))}" style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:${ink};text-decoration:none;">${label}</a>`,
    )
  })

  const socialRow =
    socialCells.length > 0
      ? `<tr><td colspan="2" style="padding-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:${muted};">${socialCells.join(
          '&nbsp;&nbsp;&middot;&nbsp;&nbsp;',
        )}</td></tr>`
      : ''

  return `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;">
  <tr>
    <td style="padding:0 16px 0 0;border-right:2px solid ${accent};vertical-align:top;">
      ${left.join('\n      ')}
    </td>
    <td style="padding:0 0 0 16px;vertical-align:top;">
      ${right.join('\n      ')}
    </td>
  </tr>
  ${socialRow}
</table>`
}

export default function EmailSignatureGeneratorTool({ tool }: ToolComponentProps) {
  void tool

  const [fields, setFields] = useState<SignatureFields>(EMPTY)

  const set = (key: keyof SignatureFields) => (value: string) =>
    setFields((current) => ({ ...current, [key]: value }))

  const result = useMemo(() => {
    try {
      const text = plainSignature(fields)
      const html = htmlSignature(fields)
      if (!text.trim() && !fields.name.trim()) {
        return { text: '', html: '', error: null }
      }
      return { text, html, error: null }
    } catch (error) {
      return {
        text: '',
        html: '',
        error:
          error instanceof Error ? error.message : 'Could not build the email signature.',
      }
    }
  }, [fields])

  const reset = () => setFields(EMPTY)

  const hasContent = Boolean(result.text.trim())

  return (
    <ToolShell
      inputTitle="Your details"
      outputTitle="Signature"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="sig-name">
                Full name
              </label>
              <input
                id="sig-name"
                className="input"
                value={fields.name}
                onChange={(e) => set('name')(e.target.value)}
                placeholder="Ada Lovelace"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="sig-title">
                Job title
              </label>
              <input
                id="sig-title"
                className="input"
                value={fields.title}
                onChange={(e) => set('title')(e.target.value)}
                placeholder="Head of Product"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="sig-company">
                Company
              </label>
              <input
                id="sig-company"
                className="input"
                value={fields.company}
                onChange={(e) => set('company')(e.target.value)}
                placeholder="Northwind Studio"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="sig-phone">
                Phone
              </label>
              <input
                id="sig-phone"
                className="input"
                value={fields.phone}
                onChange={(e) => set('phone')(e.target.value)}
                placeholder="+44 20 7946 0958"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="sig-email">
                Email
              </label>
              <input
                id="sig-email"
                className="input"
                type="email"
                value={fields.email}
                onChange={(e) => set('email')(e.target.value)}
                placeholder="ada@northwind.studio"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="sig-website">
                Website
              </label>
              <input
                id="sig-website"
                className="input"
                value={fields.website}
                onChange={(e) => set('website')(e.target.value)}
                placeholder="northwind.studio"
              />
            </div>
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="sig-address">
              Address
            </label>
            <textarea
              id="sig-address"
              className="textarea"
              rows={2}
              value={fields.address}
              onChange={(e) => set('address')(e.target.value)}
              placeholder={'14 Market Street\nBristol BS1 4QD'}
            />
          </div>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Social links
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <label className="label" htmlFor="sig-linkedin">
                  LinkedIn
                </label>
                <input
                  id="sig-linkedin"
                  className="input"
                  value={fields.linkedin}
                  onChange={(e) => set('linkedin')(e.target.value)}
                  placeholder="linkedin.com/in/ada"
                />
              </div>
              <div className="min-w-0">
                <label className="label" htmlFor="sig-twitter">
                  X / Twitter
                </label>
                <input
                  id="sig-twitter"
                  className="input"
                  value={fields.twitter}
                  onChange={(e) => set('twitter')(e.target.value)}
                  placeholder="@ada"
                />
              </div>
              <div className="min-w-0">
                <label className="label" htmlFor="sig-instagram">
                  Instagram
                </label>
                <input
                  id="sig-instagram"
                  className="input"
                  value={fields.instagram}
                  onChange={(e) => set('instagram')(e.target.value)}
                  placeholder="@ada.studio"
                />
              </div>
              <div className="min-w-0">
                <label className="label" htmlFor="sig-github">
                  GitHub
                </label>
                <input
                  id="sig-github"
                  className="input"
                  value={fields.github}
                  onChange={(e) => set('github')(e.target.value)}
                  placeholder="github.com/ada"
                />
              </div>
            </div>
          </fieldset>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {result.error && (
            <ErrorState
              title="Signature could not be built"
              message={result.error}
              onRetry={reset}
            />
          )}

          {!hasContent && !result.error && (
            <p className="text-sm text-ink-400">
              Fill in your name and details on the left to build a signature.
            </p>
          )}

          {hasContent && (
            <>
              <div className="min-w-0">
                <div className="label">Plain text preview</div>
                <pre className="output-area whitespace-pre-wrap break-words">
                  {result.text}
                </pre>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={result.text} label="Copy plain text" size="sm" />
                <CopyButton value={result.html} label="Copy HTML" size="sm" />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    downloadText(
                      result.html,
                      `${safeFilename(fields.name || 'email-signature')}.html`,
                      'text/html;charset=utf-8',
                    )
                  }
                >
                  Download HTML
                </Button>
              </div>

              <div className="min-w-0">
                <div className="label">HTML source</div>
                <pre className="code-area max-h-[280px] overflow-auto whitespace-pre-wrap break-words">
                  {result.html}
                </pre>
                <p className="hint mt-1">
                  The HTML uses a single table with inline styles, so it survives Gmail, Outlook
                  and Apple Mail. Paste it into your email client&rsquo;s signature editor.
                </p>
              </div>
            </>
          )}
        </>
      }
    />
  )
}
