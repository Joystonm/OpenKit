import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  CheckRow,
  GroupLabel,
  MethodNote,
  NumberInput,
  SelectInput,
  TextAreaInput,
  TextInput,
  escapeRegExp,
} from './shared'

/* ------------------------------------------------------------------ */
/* Tool 14 — Regex Generator                                            */
/* ------------------------------------------------------------------ */

const PATTERN_TYPES = [
  { value: 'email', label: 'Email address' },
  { value: 'url', label: 'Web URL' },
  { value: 'date', label: 'ISO date (yyyy-mm-dd)' },
  { value: 'phone', label: 'Phone number' },
  { value: 'number', label: 'Number' },
  { value: 'hex', label: 'Hex colour' },
  { value: 'custom', label: 'Custom literal text' },
] as const

type PatternType = (typeof PATTERN_TYPES)[number]['value']

const CHARACTER_CLASSES = [
  { value: 'digits', label: 'Digits (0-9)', content: '0-9' },
  { value: 'letters', label: 'Letters (a-zA-Z)', content: 'a-zA-Z' },
  { value: 'lowercase', label: 'Lowercase (a-z)', content: 'a-z' },
  { value: 'uppercase', label: 'Uppercase (A-Z)', content: 'A-Z' },
  { value: 'word', label: 'Word characters', content: 'a-zA-Z0-9_' },
  { value: 'alphanumeric', label: 'Alphanumeric', content: 'a-zA-Z0-9' },
  { value: 'hex', label: 'Hex digits', content: '0-9a-fA-F' },
  { value: 'custom', label: 'Custom range', content: '' },
] as const

type CharacterClassId = (typeof CHARACTER_CLASSES)[number]['value']

const REPETITIONS = [
  { value: 'one', label: 'Exactly one' },
  { value: 'plus', label: 'One or more (+)' },
  { value: 'star', label: 'Zero or more (*)' },
  { value: 'optional', label: 'Optional (?)' },
  { value: 'exact', label: 'Exact count {n}' },
  { value: 'range', label: 'Range {n,m}' },
] as const

type RepetitionId = (typeof REPETITIONS)[number]['value']

const LOOKAROUNDS = [
  { value: 'none', label: 'None' },
  { value: 'ahead', label: 'Positive lookahead (?=…)' },
  { value: 'nAhead', label: 'Negative lookahead (?!…)' },
  { value: 'behind', label: 'Positive lookbehind (?<=…)' },
  { value: 'nBehind', label: 'Negative lookbehind (?<!…)' },
] as const

type LookaroundId = (typeof LOOKAROUNDS)[number]['value']

const FLAG_OPTIONS = [
  { id: 'i', label: 'i — ignore case' },
  { id: 'm', label: 'm — ^ and $ match each line' },
  { id: 's', label: 's — dot matches newlines' },
  { id: 'g', label: 'g — find every match' },
]

/** The character class each pattern type starts from. */
const DEFAULT_CLASS: Record<PatternType, CharacterClassId> = {
  email: 'alphanumeric',
  url: 'alphanumeric',
  date: 'digits',
  phone: 'digits',
  number: 'digits',
  hex: 'hex',
  custom: 'digits',
}

interface Match {
  index: number
  length: number
  text: string
}

/** A single-character matcher for the chosen class. */
function classFragment(content: string): string {
  return content === '0-9' ? '\\d' : `[${content}]`
}

/** A set matcher for the chosen class (always bracketed). */
function classSet(content: string): string {
  return `[${content}]`
}

/** Sanitise a user-supplied character class so it cannot break the pattern. */
function sanitiseClass(content: string): string {
  return content.replace(/[\\\]\^-]/g, '')
}

/** Build the "core" of the pattern for the chosen type and character class. */
function buildCore(
  type: PatternType,
  classContent: string,
  customText: string,
): string {
  const single = classFragment(classContent)
  const set = classSet(classContent)

  switch (type) {
    case 'email':
      return `[\\w.%+-]+@${set}+(?:\\.${set}+)+`
    case 'url':
      return `https?:\\/\\/${set}+[^\\s]*`
    case 'date':
      return `${single}{4}-${single}{2}-${single}{2}`
    case 'phone':
      return `\\+?${single}[\\d\\s().-]{7,}\\d`
    case 'number':
      return `-?${single}+(?:\\.${single}+)?`
    case 'hex':
      return `#${set}{6}`
    case 'custom':
      return escapeRegExp(customText)
    default:
      return ''
  }
}

function buildRepetition(body: string, repetition: RepetitionId, exact: number, max: number): string {
  switch (repetition) {
    case 'one':
      return `(?:${body})`
    case 'plus':
      return `(?:${body})+`
    case 'star':
      return `(?:${body})*`
    case 'optional':
      return `(?:${body})?`
    case 'exact':
      return `(?:${body}){${Math.max(0, exact)}}`
    case 'range': {
      const low = Math.max(0, Math.min(exact, max))
      const high = Math.max(low, max)
      return `(?:${body}){${low},${high}}`
    }
    default:
      return `(?:${body})`
  }
}

function RegexTool() {
  const [type, setType] = useState<PatternType>('email')
  const [customText, setCustomText] = useState('')
  const [classId, setClassId] = useState<CharacterClassId>('alphanumeric')
  const [customClass, setCustomClass] = useState('a-z0-9')
  const [repetition, setRepetition] = useState<RepetitionId>('one')
  const [exact, setExact] = useState(3)
  const [max, setMax] = useState(6)
  const [anchorStart, setAnchorStart] = useState(false)
  const [anchorEnd, setAnchorEnd] = useState(false)
  const [wholeWord, setWholeWord] = useState(false)
  const [lookaround, setLookaround] = useState<LookaroundId>('none')
  const [lookaroundText, setLookaroundText] = useState('')
  const [flags, setFlags] = useState<string[]>(['g'])
  const [sample, setSample] = useState('')

  const classContent = useMemo(() => {
    const entry = CHARACTER_CLASSES.find((item) => item.value === classId)
    if (!entry) return '0-9'
    if (entry.value === 'custom') {
      const cleaned = sanitiseClass(customClass)
      return cleaned.length > 0 ? cleaned : '0-9'
    }
    return entry.content
  }, [classId, customClass])

  const pattern = useMemo(() => {
    const core = buildCore(type, classContent, customText)
    if (!core) return ''

    const repeated = buildRepetition(core, repetition, exact, max)

    let prefix = ''
    let suffix = ''

    if (anchorStart) prefix += '^'
    if (wholeWord) prefix += '\\b'

    const escapedLookaround = lookaroundText ? escapeRegExp(lookaroundText) : ''
    switch (lookaround) {
      case 'ahead':
        suffix += `(?=${escapedLookaround})`
        break
      case 'nAhead':
        suffix += `(?!${escapedLookaround})`
        break
      case 'behind':
        prefix = `(?<=${escapedLookaround})${prefix}`
        break
      case 'nBehind':
        prefix = `(?<!${escapedLookaround})${prefix}`
        break
      default:
        break
    }

    if (wholeWord) suffix += '\\b'
    if (anchorEnd) suffix += '$'

    return `${prefix}${repeated}${suffix}`
  }, [type, classContent, customText, repetition, exact, max, anchorStart, anchorEnd, wholeWord, lookaround, lookaroundText])

  const flagString = useMemo(() => {
    const ordered = FLAG_OPTIONS.map((flag) => flag.id)
    return ordered.filter((flag) => flags.includes(flag)).join('')
  }, [flags])

  const test = useMemo(() => {
    if (!pattern) return { error: 'Build a pattern first.', matches: [] as Match[] }
    try {
      const testFlags = flagString.includes('g') ? flagString : `${flagString}g`
      const regex = new RegExp(pattern, testFlags)
      const matches: Match[] = []
      let match = regex.exec(sample)
      while (match !== null) {
        if (match[0].length === 0) {
          regex.lastIndex += 1
        } else {
          matches.push({ index: match.index, length: match[0].length, text: match[0] })
        }
        match = regex.exec(sample)
        if (matches.length > 500) break
      }
      return { error: '', matches }
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'That pattern is not valid.',
        matches: [] as Match[],
      }
    }
  }, [pattern, flagString, sample])

  const segments = useMemo(() => {
    if (sample.length === 0) return []
    const result: { text: string; matched: boolean }[] = []
    let cursor = 0
    for (const match of test.matches) {
      if (match.index < cursor) continue
      if (match.index > cursor) {
        result.push({ text: sample.slice(cursor, match.index), matched: false })
      }
      result.push({ text: match.text, matched: true })
      cursor = match.index + match.length
    }
    if (cursor < sample.length) {
      result.push({ text: sample.slice(cursor), matched: false })
    }
    return result
  }, [sample, test.matches])

  const toggleFlag = (id: string) => {
    setFlags((current) =>
      current.includes(id) ? current.filter((flag) => flag !== id) : [...current, id],
    )
  }

  const resetAll = () => {
    setType('email')
    setCustomText('')
    setClassId('alphanumeric')
    setCustomClass('a-z0-9')
    setRepetition('one')
    setExact(3)
    setMax(6)
    setAnchorStart(false)
    setAnchorEnd(false)
    setWholeWord(false)
    setLookaround('none')
    setLookaroundText('')
    setFlags(['g'])
    setSample('')
  }

  return (
    <ToolShell
      inputTitle="Pattern"
      outputTitle="Tester"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <SelectInput
            label="Pattern type"
            htmlFor="rg-type"
            value={type}
            onChange={(value) => {
              setType(value)
              setClassId(DEFAULT_CLASS[value])
            }}
            options={PATTERN_TYPES.map((entry) => ({ value: entry.value, label: entry.label }))}
          />
          {type === 'custom' && (
            <TextInput
              label="Literal text"
              htmlFor="rg-text"
              value={customText}
              onChange={setCustomText}
              placeholder="e.g. order-"
              hint="Matched literally — special characters are escaped for you."
            />
          )}
          <SelectInput
            label="Character class"
            htmlFor="rg-class"
            value={classId}
            onChange={setClassId}
            options={CHARACTER_CLASSES.map((entry) => ({ value: entry.value, label: entry.label }))}
            hint={`The class used for the variable part of the pattern. ${PATTERN_TYPES.find((entry) => entry.value === type)?.label ?? ''} defaults to ${CHARACTER_CLASSES.find((entry) => entry.value === DEFAULT_CLASS[type])?.label ?? 'digits'}.`}
          />
          {classId === 'custom' && (
            <TextInput
              label="Custom class content"
              htmlFor="rg-custom-class"
              value={customClass}
              onChange={setCustomClass}
              placeholder="a-z0-9"
              hint="Characters between the brackets, e.g. a-z0-9_."
            />
          )}
          <SelectInput
            label="Repetition"
            htmlFor="rg-rep"
            value={repetition}
            onChange={setRepetition}
            options={REPETITIONS.map((entry) => ({ value: entry.value, label: entry.label }))}
            hint="Applied to the whole pattern as a group."
          />
          {repetition === 'exact' && (
            <NumberInput
              label="Exact count"
              htmlFor="rg-exact"
              value={exact}
              onChange={(value) => setExact(Math.max(0, Math.round(value) || 0))}
              min={0}
              max={100}
            />
          )}
          {repetition === 'range' && (
            <>
              <NumberInput
                label="Minimum count"
                htmlFor="rg-min"
                value={exact}
                onChange={(value) => setExact(Math.max(0, Math.round(value) || 0))}
                min={0}
                max={100}
              />
              <NumberInput
                label="Maximum count"
                htmlFor="rg-max"
                value={max}
                onChange={(value) => setMax(Math.max(0, Math.round(value) || 0))}
                min={0}
                max={100}
              />
            </>
          )}
          <GroupLabel label="Anchors">
            <div className="flex flex-col gap-2 border-2 border-ink bg-card p-3">
              <CheckRow
                label="Start of line (^)"
                htmlFor="rg-anchor-start"
                checked={anchorStart}
                onChange={setAnchorStart}
              />
              <CheckRow
                label="End of line ($)"
                htmlFor="rg-anchor-end"
                checked={anchorEnd}
                onChange={setAnchorEnd}
              />
              <CheckRow
                label="Whole word only (\b)"
                htmlFor="rg-word"
                checked={wholeWord}
                onChange={setWholeWord}
              />
            </div>
          </GroupLabel>
          <SelectInput
            label="Lookaround"
            htmlFor="rg-look"
            value={lookaround}
            onChange={setLookaround}
            options={LOOKAROUNDS.map((entry) => ({ value: entry.value, label: entry.label }))}
          />
          {lookaround !== 'none' && (
            <TextInput
              label="Lookaround text"
              htmlFor="rg-look-text"
              value={lookaroundText}
              onChange={setLookaroundText}
              placeholder="e.g. invoice-"
              hint="Matched literally next to the pattern."
            />
          )}
          <GroupLabel label="Flags">
            <div className="flex flex-col gap-2 border-2 border-ink bg-card p-3">
              {FLAG_OPTIONS.map((flag) => (
                <CheckRow
                  key={flag.id}
                  label={flag.label}
                  htmlFor={`rg-flag-${flag.id}`}
                  checked={flags.includes(flag.id)}
                  onChange={() => toggleFlag(flag.id)}
                />
              ))}
            </div>
          </GroupLabel>
          <TextAreaInput
            label="Sample text"
            htmlFor="rg-sample"
            value={sample}
            onChange={setSample}
            rows={6}
            placeholder="Paste some text to test the pattern against…"
          />
          <Button
            variant="primary"
            onClick={resetAll}
            icon={<RotateCcw className="h-4 w-4" aria-hidden />}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Matches" value={test.matches.length} tone="yellow" />
            <StatBox label="Pattern length" value={pattern.length} tone="blue" hint="characters" />
            <StatBox label="Flags" value={flagString || 'none'} tone="coral" />
            <StatBox label="Sample" value={sample.length} tone="mint" hint="characters" />
          </StatRow>
          <MethodNote>
            The pattern is assembled piece by piece from the controls on the left — nothing is
            guessed. The tester runs that exact pattern against your sample text and highlights every
            match.
          </MethodNote>
          <div className="min-w-0">
            <p className="label">Generated pattern</p>
            <pre
              id="rg-result"
              className="output-area overflow-x-auto break-all whitespace-pre-wrap font-mono text-[13px]"
            >
              {pattern || '—'}
            </pre>
          </div>
          {test.error ? (
            <p className="border-2 border-ink bg-accent-coral/40 px-3 py-2 text-xs">
              {test.error}
            </p>
          ) : null}
          <div aria-live="polite" className="min-w-0">
            <p className="label">Highlighted matches</p>
            {sample.length === 0 ? (
              <p className="text-sm text-ink-400">Add sample text to see the pattern at work.</p>
            ) : (
              <div className="border-2 border-ink bg-card px-3 py-2 whitespace-pre-wrap break-words font-mono text-[13px]">
                {segments.map((segment, index) =>
                  segment.matched ? (
                    <mark
                      key={`${index}-${segment.text}`}
                      className="bg-accent-yellow px-0.5 font-bold"
                    >
                      {segment.text}
                    </mark>
                  ) : (
                    <span key={`${index}-${segment.text}`}>{segment.text}</span>
                  ),
                )}
              </div>
            )}
          </div>
          {test.matches.length > 0 && (
            <ol className="flex flex-col gap-1">
              {test.matches.slice(0, 25).map((match, index) => (
                <li
                  key={`${match.index}-${index}`}
                  className="flex flex-wrap items-center gap-2 border-2 border-ink bg-card px-2 py-1 text-xs"
                >
                  <span className="font-mono text-ink-500">#{index + 1}</span>
                  <span className="font-mono font-bold break-all">{match.text}</span>
                  <span className="font-mono text-ink-400">at {match.index}</span>
                </li>
              ))}
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            <CopyButton value={pattern} label="Copy pattern" size="sm" />
            <CopyButton value={`/${pattern}/${flagString}`} label="Copy with slashes" size="sm" />
            <DownloadButton value={`/${pattern}/${flagString}\n`} filename="pattern.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function AiRegexTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'ai-regex-generator':
      return <RegexTool />
    default:
      return null
  }
}
