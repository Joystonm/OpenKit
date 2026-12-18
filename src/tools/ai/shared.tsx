import type { ChangeEvent, ReactNode } from 'react'
import { splitSentences } from '@/utils/text'

/**
 * Shared building blocks for the AI-tools category.
 *
 * Everything here is deterministic and local: a small English stop-word list,
 * term-scoring helpers and a handful of form controls so every AI tool uses
 * the same control vocabulary.
 */

/** Common English function words ignored when scoring terms. */
export const STOP_WORDS: ReadonlySet<string> = new Set([
  'a','about','above','after','again','against','all','also','am','an','and','any','are','as','at',
  'be','because','been','before','being','below','between','both','but','by',
  'can','cannot','could','couldn','did','do','does','doing','don','down','during',
  'each','few','for','from','further','had','has','have','having','he','her','here','hers','herself',
  'him','himself','his','how','i','if','in','into','is','it','its','itself',
  'just','me','more','most','my','myself','no','nor','not','now','of','off','on','once','only','or',
  'other','ought','our','ours','ourselves','out','over','own','same','she','should','so','some','such',
  'than','that','the','their','theirs','them','themselves','then','there','these','they','this','those',
  'through','to','too','under','until','up','very','was','we','were','what','when','where','which',
  'while','who','whom','why','will','with','would','you','your','yours','yourself','yourselves',
])

/** Lower-cased word list, punctuation removed. */
export function wordList(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
}

/** Word list with stop words and one-character tokens removed. */
export function contentWordList(text: string): string[] {
  return wordList(text).filter((word) => word.length > 1 && !STOP_WORDS.has(word))
}

/** Trimmed, non-empty sentences. */
export function sentenceList(text: string): string[] {
  return splitSentences(text)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0)
}

export interface ScoredTerm {
  term: string
  /** Total number of occurrences in the text. */
  count: number
  /** Number of sentences the term appears in. */
  sentenceCount: number
  /** tf-idf style score (higher = more important). */
  score: number
}

/**
 * Score terms in a passage.
 *
 * Frequency is counted over the whole text, while "inverse document frequency"
 * is approximated by treating every sentence as a document: a word that shows
 * up in nearly every sentence carries less information than one that appears
 * in only a few of them.
 */
export function scoreTerms(text: string, options: { bigrams?: boolean } = {}): ScoredTerm[] {
  const sentences = sentenceList(text)
  const totalSentences = Math.max(1, sentences.length)
  const frequency = new Map<string, number>()
  const documentFrequency = new Map<string, number>()

  for (const sentence of sentences) {
    const tokens = contentWordList(sentence)
    const terms: string[] = [...tokens]

    if (options.bigrams) {
      for (let i = 0; i + 1 < tokens.length; i += 1) {
        terms.push(`${tokens[i]} ${tokens[i + 1]}`)
      }
    }

    const seen = new Set<string>()
    for (const term of terms) {
      frequency.set(term, (frequency.get(term) ?? 0) + 1)
      seen.add(term)
    }
    for (const term of seen) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1)
    }
  }

  const results: ScoredTerm[] = []
  for (const [term, count] of frequency) {
    const sentenceCount = documentFrequency.get(term) ?? 1
    const inverse = Math.log(1 + totalSentences / sentenceCount)
    results.push({ term, count, sentenceCount, score: count * inverse })
  }

  return results.sort((a, b) => b.score - a.score || a.term.localeCompare(b.term))
}

/** The most important terms in a text, most important first. */
export function topTerms(text: string, limit: number, options: { bigrams?: boolean } = {}): ScoredTerm[] {
  return scoreTerms(text, options).slice(0, Math.max(0, limit))
}

/** Capitalise the first letter of a string. */
export function capitalise(text: string): string {
  if (!text) return ''
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Title Case, used for generated headings. */
export function titleCase(text: string): string {
  return text.replace(/[^\s]+/g, (word) => capitalise(word.toLowerCase()))
}

/** Sentence case: first letter up, the rest down. */
export function sentenceCase(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return ''
  return capitalise(trimmed.toLowerCase())
}

/** Trim a string to a maximum length, cutting on a word boundary. */
export function truncate(text: string, maxLength: number): string {
  if (maxLength <= 0) return ''
  if (text.length <= maxLength) return text
  const clipped = text.slice(0, maxLength)
  const lastSpace = clipped.lastIndexOf(' ')
  const body = lastSpace > maxLength * 0.6 ? clipped.slice(0, lastSpace) : clipped
  return `${body.replace(/[\s,.;:!?-]+$/, '')}…`
}

/** Escape a string for literal use inside a regular expression. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Keep a number inside a range. */
export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min
  return Math.min(max, Math.max(min, value))
}

/** Format a number of seconds as `m:ss`. */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/** Split a block of text into trimmed, non-empty lines. */
export function lineList(text: string): string[] {
  return text
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

/** Remove a leading bullet marker or list number from a line. */
export function stripBullet(line: string): string {
  return line.replace(/^\s*(?:[-*•‣▪]|\d+[.)])\s*/, '').trim()
}

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

/** A labelled control wrapper. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  className = '',
}: {
  label: string
  htmlFor: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled single-line text input. */
export function TextInput({
  label,
  htmlFor,
  value,
  onChange,
  placeholder,
  hint,
  type = 'text',
}: {
  label: string
  htmlFor: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  type?: string
}) {
  return (
    <Field label={label} htmlFor={htmlFor} hint={hint}>
      <input
        id={htmlFor}
        type={type}
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
      />
    </Field>
  )
}

/** A label for a group of controls (no single control to point at). */
export function GroupLabel({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      <span className="label">{label}</span>
      {children}
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled multi-line text input. */
export function TextAreaInput({
  label,
  htmlFor,
  value,
  onChange,
  rows = 5,
  placeholder,
  hint,
}: {
  label: string
  htmlFor: string
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
  hint?: string
}) {
  return (
    <Field label={label} htmlFor={htmlFor} hint={hint}>
      <textarea
        id={htmlFor}
        rows={rows}
        className="textarea font-mono text-[13px]"
        value={value}
        placeholder={placeholder}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value)}
        spellCheck={false}
      />
    </Field>
  )
}

/** A labelled `<select>`. */
export function SelectInput<T extends string>({
  label,
  htmlFor,
  value,
  onChange,
  options,
  hint,
}: {
  label: string
  htmlFor: string
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
  hint?: string
}) {
  return (
    <Field label={label} htmlFor={htmlFor} hint={hint}>
      <select
        id={htmlFor}
        className="select"
        value={value}
        onChange={(event: ChangeEvent<HTMLSelectElement>) => onChange(event.target.value as T)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

/** A labelled number input. */
export function NumberInput({
  label,
  htmlFor,
  value,
  onChange,
  min,
  max,
  step = 1,
  hint,
}: {
  label: string
  htmlFor: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  hint?: string
}) {
  return (
    <Field label={label} htmlFor={htmlFor} hint={hint}>
      <input
        id={htmlFor}
        type="number"
        className="input"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event: ChangeEvent<HTMLInputElement>) =>
          onChange(Number(event.target.value))
        }
      />
    </Field>
  )
}

/** A labelled check-box. */
export function CheckRow({
  label,
  htmlFor,
  checked,
  onChange,
  hint,
}: {
  label: string
  htmlFor: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <input
          id={htmlFor}
          type="checkbox"
          checked={checked}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.checked)}
          className="h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
        />
        <label
          className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
          htmlFor={htmlFor}
        >
          {label}
        </label>
      </div>
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A short note explaining what a tool actually does. */
export function MethodNote({ children }: { children: ReactNode }) {
  return (
    <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-xs leading-relaxed text-ink-700">
      {children}
    </p>
  )
}
