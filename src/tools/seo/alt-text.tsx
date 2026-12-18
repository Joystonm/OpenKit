import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, SubHead } from './shared'

/**
 * Alt text generator.
 *
 * Turns a filename and/or a short description into a handful of alt-text
 * suggestions using descriptive templates, with a character guideline and an
 * accessibility note.
 */

const MIN_LENGTH = 100
const MAX_LENGTH = 125

interface Suggestion {
  id: string
  label: string
  text: string
}

interface State {
  filename: string
  description: string
}

const DEFAULTS: State = {
  filename: 'IMG_4821-beach-sunset.jpg',
  description: 'A wide sandy beach at sunset with the tide coming in',
}

const NOISE_TOKENS = new Set([
  'img',
  'dsc',
  'dscn',
  'photo',
  'image',
  'picture',
  'pic',
  'screenshot',
  'screenshot-',
  'untitled',
  'default',
  'final',
  'copy',
  'new',
  'export',
  'download',
])

/** Strip a file extension and split a filename into readable words. */
function filenameWords(filename: string): string[] {
  const base = filename.trim().replace(/\.[a-z0-9]+$/i, '')
  if (!base) return []
  return base
    .split(/[\s._-]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0)
    .filter((token) => !NOISE_TOKENS.has(token.toLowerCase()))
    .filter((token) => !/^\d{2,}$/.test(token))
    .filter((token) => !/^img\d+$/i.test(token))
}

function sentenceCase(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ')
  if (!clean) return ''
  const lower = clean.toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

function titleCase(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/** Remove a leading article so the phrase reads directly. */
function stripArticle(text: string): string {
  return text.replace(/^(?:a|an|the)\s+/i, '').trim()
}

export default function AltTextTool(_props: ToolComponentProps) {
  const id = useId()
  const [state, setState] = useState<State>(DEFAULTS)

  const set = <K extends keyof State>(key: K, value: State[K]) =>
    setState((prev) => ({ ...prev, [key]: value }))

  const suggestions = useMemo<Suggestion[]>(() => {
    const words = filenameWords(state.filename)
    const description = state.description.trim().replace(/\s+/g, ' ')
    const out: Suggestion[] = []

    if (words.length > 0) {
      out.push({
        id: 'filename',
        label: 'Descriptive phrase (from filename)',
        text: sentenceCase(titleCase(words.join(' '))),
      })
    }

    if (description) {
      out.push({
        id: 'description',
        label: 'From your description',
        text: sentenceCase(description),
      })

      // Concise: the first clause of the description, without a leading article.
      const firstClause = description.split(/,|;|\s+with\s+/i)[0].trim()
      const concise = sentenceCase(stripArticle(firstClause)).slice(0, 120)
      if (concise) {
        out.push({ id: 'concise', label: 'Concise', text: concise })
      }

      // Context based: the subject plus where the action happens.
      const placeMatch = description.match(
        /\b(at|in|on|near|beside|by|inside|outside|under|over)\s+(.{3,})$/i,
      )
      if (placeMatch) {
        const before = description.slice(0, placeMatch.index).trim()
        const subject = stripArticle(before)
        const preposition = placeMatch[1].toLowerCase()
        const place = placeMatch[2].trim()
        if (subject && place) {
          out.push({
            id: 'context',
            label: 'Context based',
            text: sentenceCase(`${subject} ${preposition} ${place}`),
          })
        }
      }

      // Action based: the subject plus what is being done.
      const gerundMatch = description.match(/\b(\w+ing)\b/i)
      if (gerundMatch && gerundMatch.index !== undefined) {
        const before = description.slice(0, gerundMatch.index).trim()
        const subject = stripArticle(before)
        const action = description.slice(gerundMatch.index).trim()
        if (subject && action) {
          out.push({
            id: 'action',
            label: 'Action + object',
            text: sentenceCase(`${subject} ${action}`),
          })
        }
      }
    }

    // De-duplicate near-identical suggestions (ignore case and a leading article).
    const seen = new Set<string>()
    return out.filter((s) => {
      const key = stripArticle(s.text).toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [state.filename, state.description])

  const report = useMemo(
    () =>
      suggestions.map((s) => `${s.label}: ${s.text} (${s.text.length} characters)`).join('\n'),
    [suggestions],
  )

  const allWithinRange = suggestions.every(
    (s) => s.text.length >= MIN_LENGTH && s.text.length <= MAX_LENGTH,
  )

  return (
    <ToolShell
      inputTitle="Image details"
      outputTitle="Suggestions"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Image filename"
            htmlFor={`${id}-filename`}
            hint="e.g. IMG_4821-beach-sunset.jpg — camera prefixes are ignored."
          >
            <ToolInput
              id={`${id}-filename`}
              value={state.filename}
              onChange={(v) => set('filename', v)}
              placeholder="IMG_4821-beach-sunset.jpg"
            />
          </Field>
          <Field
            label="Short description"
            htmlFor={`${id}-desc`}
            hint="A few words about what the picture shows."
          >
            <ToolInput
              id={`${id}-desc`}
              value={state.description}
              onChange={(v) => set('description', v)}
              placeholder="A wide sandy beach at sunset with the tide coming in"
            />
          </Field>
          <Button
            variant="secondary"
            onClick={() => setState(DEFAULTS)}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Suggestions" value={suggestions.length} tone="yellow" />
            <StatBox
              label="Guideline"
              value={`${MIN_LENGTH}–${MAX_LENGTH}`}
              tone="blue"
              hint="characters"
            />
            <StatBox
              label="Lengths"
              value={
                suggestions.length
                  ? `${Math.min(...suggestions.map((s) => s.text.length))}–${Math.max(
                      ...suggestions.map((s) => s.text.length),
                    )}`
                  : '—'
              }
              tone="coral"
            />
            <StatBox
              label="All in range"
              value={suggestions.length ? (allWithinRange ? 'Yes' : 'No') : '—'}
              tone="mint"
            />
          </StatRow>

          {suggestions.length === 0 ? (
            <EmptyState
              title="Nothing to work with"
              description="Enter a filename or a short description of the image to generate alt text suggestions."
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {suggestions.map((s) => {
                const tooShort = s.text.length < MIN_LENGTH
                const tooLong = s.text.length > MAX_LENGTH
                return (
                  <li key={s.id} className="border-2 border-ink bg-paper p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <SubHead>{s.label}</SubHead>
                      <span className="font-display text-[11px] font-bold text-ink-600">
                        {s.text.length} characters
                        {tooShort && ' · short'}
                        {tooLong && ' · long'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm">{s.text}</p>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="border-2 border-ink bg-accent-mint/40 px-3 py-2 text-sm">
            <strong>Accessibility note —</strong> alt text describes the purpose of the image for people
            who cannot see it. Do not start with "image of" or "picture of", and leave the alt attribute
            empty for purely decorative images.
          </div>

          <CopyButton value={report} label="Copy suggestions" size="sm" disabled={suggestions.length === 0} />
        </>
      }
    />
  )
}
