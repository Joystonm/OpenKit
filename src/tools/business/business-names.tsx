import { useMemo, useState } from 'react'
import { Copy, RotateCcw } from 'lucide-react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  createRng,
  hashString,
  shuffle,
  titleCase,
  toDomainSlug,
  unique,
} from './shared'

const INDUSTRIES = [
  'Coffee shop',
  'Bakery',
  'Fitness studio',
  'Web design',
  'Photography',
  'Consulting',
  'Marketing agency',
  'Software',
  'Construction',
  'Plumbing',
  'Accounting',
  'Legal services',
  'Event planning',
  'Interior design',
  'Veterinary clinic',
  'Childcare',
  'E-commerce',
  'Cybersecurity',
  'Logistics',
  'Recruitment',
]

const PREFIXES = [
  'Bright',
  'Core',
  'North',
  'True',
  'Ever',
  'Nova',
  'Prime',
  'Atlas',
  'Urban',
  'Blue',
  'Oak',
  'Iron',
  'Vivid',
  'Pure',
  'Peak',
  'Swift',
  'Clear',
  'Cedar',
  'Lumen',
  'Kind',
  'Quiet',
  'Rapid',
  'Silver',
  'Stone',
  'Wild',
  'Amber',
  'Plain',
  'Open',
  'True',
  'Blue',
]

const SUFFIXES = [
  'Labs',
  'Co',
  'Works',
  'Studio',
  'Group',
  'House',
  'Partners',
  'Craft',
  'Supply',
  'Systems',
  'Collective',
  'Goods',
  'Union',
  'Company',
  'Foundry',
  'Press',
  'Hub',
  'Base',
  'Loop',
  'Crew',
  'Desk',
  'Depot',
]

const GENERIC_WORDS = new Set([
  'shop',
  'store',
  'agency',
  'company',
  'business',
  'service',
  'services',
  'studio',
  'group',
  'ltd',
  'inc',
  'llc',
  'and',
  'the',
])

type LengthFilter = 'short' | 'medium' | 'long' | 'any'

const LENGTH_RULES: Partial<Record<LengthFilter, [number, number]>> = {
  short: [3, 7],
  medium: [8, 13],
  long: [14, 22],
}

interface DomainCandidate {
  host: string
  valid: boolean
  reason: string
}

interface NameResult {
  name: string
  length: number
  domains: DomainCandidate[]
}

function rootWords(industry: string): string[] {
  const cleaned = industry.trim()
  if (!cleaned) return ['Studio']
  const words = cleaned.split(/\s+/).filter(Boolean)
  const meaningful = words.filter((word) => !GENERIC_WORDS.has(word.toLowerCase()))
  const roots: string[] = []
  if (meaningful.length > 0) {
    roots.push(titleCase(meaningful.join(' ')))
    if (meaningful.length > 1) roots.push(titleCase(meaningful[meaningful.length - 1]))
  }
  roots.push(titleCase(cleaned))
  roots.push(titleCase(meaningful[0] ?? cleaned))
  return unique(roots.filter(Boolean))
}

function checkDomain(host: string): DomainCandidate {
  const label = host.split('.')[0] ?? ''
  if (label.length === 0) return { host, valid: false, reason: 'Empty label' }
  if (label.length > 63) return { host, valid: false, reason: 'Label over 63 characters' }
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(label)) {
    return { host, valid: false, reason: 'Illegal characters for a host label' }
  }
  if (/^\d+$/.test(label)) return { host, valid: false, reason: 'All-numeric labels are ignored' }
  return { host, valid: true, reason: 'Valid host format' }
}

function domainCandidates(name: string): DomainCandidate[] {
  const slug = toDomainSlug(name)
  if (!slug) return []
  return [
    checkDomain(`${slug}.io`),
    checkDomain(`${slug}.co`),
    checkDomain(`get${slug}.com`),
  ]
}

function buildNames(industry: string, styles: string, length: LengthFilter): NameResult[] {
  const styleWords = styles
    .split(',')
    .map((word) => word.trim())
    .filter(Boolean)

  const roots = unique([...rootWords(industry), ...styleWords.map((word) => titleCase(word))])
  const rng = createRng(hashString(`${industry}|${styles}|${length}`))
  const prefixes = shuffle(PREFIXES, rng)
  const suffixes = shuffle(SUFFIXES, rng)

  const candidates: string[] = []
  roots.forEach((root, rootIndex) => {
    candidates.push(root)
    candidates.push(`${prefixes[rootIndex % prefixes.length]}${root}`)
    candidates.push(`${root}${suffixes[rootIndex % suffixes.length]}`)
    candidates.push(
      `${prefixes[rootIndex % prefixes.length]}${root}${suffixes[(rootIndex + 3) % suffixes.length]}`,
    )
    styleWords.forEach((word) => {
      candidates.push(`${titleCase(word)}${root}`)
      candidates.push(`${root}${titleCase(word)}`)
    })
  })

  const range = LENGTH_RULES[length]
  const inRange = (value: string) => {
    if (!range) return true
    const size = value.length
    return size >= range[0] && size <= range[1]
  }

  const seen = new Set<string>()
  const results: NameResult[] = []
  for (const candidate of candidates) {
    const name = candidate.replace(/\s+/g, ' ').trim()
    if (!name) continue
    if (!inRange(name)) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    results.push({
      name,
      length: name.length,
      domains: domainCandidates(name),
    })
    if (results.length >= 24) break
  }
  return results
}

export default function BusinessNameGeneratorTool({ tool }: ToolComponentProps) {
  void tool

  const [industry, setIndustry] = useState('Coffee shop')
  const [customIndustry, setCustomIndustry] = useState('')
  const [styles, setStyles] = useState('modern, warm')
  const [length, setLength] = useState<LengthFilter>('medium')

  const effectiveIndustry = customIndustry.trim() || industry

  const names = useMemo(() => {
    try {
      return { list: buildNames(effectiveIndustry, styles, length), error: null }
    } catch (error) {
      return {
        list: [] as NameResult[],
        error:
          error instanceof Error
            ? error.message
            : 'Could not generate names with these inputs.',
      }
    }
  }, [effectiveIndustry, styles, length])

  const nameListText = useMemo(
    () => names.list.map((entry) => entry.name).join('\n'),
    [names.list],
  )

  const reset = () => {
    setIndustry('Coffee shop')
    setCustomIndustry('')
    setStyles('modern, warm')
    setLength('medium')
  }

  return (
    <ToolShell
      inputTitle="Your business"
      outputTitle="Name ideas"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <div className="min-w-0">
            <label className="label" htmlFor="bn-industry">
              Industry
            </label>
            <select
              id="bn-industry"
              className="select"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
            >
              {INDUSTRIES.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="bn-custom-industry">
              …or write your own industry
            </label>
            <input
              id="bn-custom-industry"
              className="input"
              value={customIndustry}
              onChange={(e) => setCustomIndustry(e.target.value)}
              placeholder="Artisan ceramics studio"
            />
            <p className="hint mt-1">A custom industry overrides the list above.</p>
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="bn-styles">
              Style keywords
            </label>
            <input
              id="bn-styles"
              className="input"
              value={styles}
              onChange={(e) => setStyles(e.target.value)}
              placeholder="modern, warm, playful"
            />
            <p className="hint mt-1">Separate with commas. They seed the wording of the names.</p>
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="bn-length">
              Name length
            </label>
            <select
              id="bn-length"
              className="select"
              value={length}
              onChange={(e) => setLength(e.target.value as LengthFilter)}
            >
              <option value="short">Short (3–7 characters)</option>
              <option value="medium">Medium (8–13 characters)</option>
              <option value="long">Long (14–22 characters)</option>
              <option value="any">Any length</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              Reset
            </Button>
          </div>

          <p className="hint">
            The same inputs always produce the same list — names are generated locally from a
            seeded shuffle, never randomly.
          </p>
        </>
      }
      output={
        <>
          {names.error && (
            <ErrorState
              title="Could not generate names"
              message={names.error}
              onRetry={reset}
            />
          )}

          <div className="border-2 border-ink bg-accent-blue/30 px-3 py-2 text-sm">
            <strong>Domain format check only.</strong> These hostnames are checked for valid
            formatting (length and legal characters). No DNS lookup happens, no network request is
            made, and no real availability is confirmed.
          </div>

          {names.list.length === 0 ? (
            <p className="text-sm text-ink-400">
              No names matched that length filter. Try a different length or add style keywords.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {names.list.map((entry) => (
                <li key={entry.name} className="border-2 border-ink bg-card p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-display text-base font-bold break-words">
                        {entry.name}
                      </span>
                      <span className="ml-2 font-mono text-xs text-ink-400">
                        {entry.length} chars
                      </span>
                    </div>
                    <CopyButton
                      value={entry.name}
                      label="Copy name"
                      size="sm"
                    />
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {entry.domains.map((domain) => (
                      <li
                        key={domain.host}
                        className={`chip ${
                          domain.valid ? 'chip-mint' : 'chip-coral'
                        } font-mono normal-case tracking-normal`}
                        title={domain.reason}
                      >
                        {domain.host}
                        <span className="font-sans text-[10px] font-bold uppercase">
                          {domain.valid ? 'format ok' : 'bad format'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}

          {nameListText && (
            <div className="flex flex-wrap gap-2">
              <CopyButton value={nameListText} label="Copy all names" size="sm" />
            </div>
          )}

          <p className="hint flex items-start gap-1">
            <Copy className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
            Always check the real availability of a domain and the trademark register before you
            commit to a name — this tool can only check that a hostname is well formed.
          </p>
        </>
      }
    />
  )
}
