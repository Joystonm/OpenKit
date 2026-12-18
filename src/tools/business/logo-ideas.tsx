import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { createRng, hashString, hslToHex, titleCase } from './shared'

type ValueId = 'bold' | 'minimal' | 'playful' | 'premium' | 'organic' | 'technical'

interface ValueProfile {
  id: ValueId
  label: string
  shape: string
  typography: string
  usage: string
  mark: 'circle' | 'square' | 'triangle' | 'hexagon' | 'blob' | 'grid'
}

const VALUE_PROFILES: ValueProfile[] = [
  {
    id: 'bold',
    label: 'Bold',
    shape:
      'Two solid blocks interlocking at right angles so the counter-space cuts a heavy letterform — weight over detail.',
    typography:
      'Heavy geometric sans (e.g. Archivo Black) with tight tracking and all-caps wordmark.',
    usage:
      'Best on signage, packaging and apparel at large sizes. Fails below 32 px because the thick strokes fill in — avoid tiny favicons and embroidered logos.',
    mark: 'square',
  },
  {
    id: 'minimal',
    label: 'Minimal',
    shape:
      'A single hairline stroke that loops once to close an abstract monogram. One shape, no fill, lots of negative space.',
    typography:
      'Light geometric sans or a restrained serif (e.g. Futura Light, Inter Light) with wide tracking.',
    usage:
      'Excellent on letterhead, invoices, website headers and packaging inserts. Too quiet for embroidery, laser engraving or small social avatars.',
    mark: 'circle',
  },
  {
    id: 'playful',
    label: 'Playful',
    shape:
      'Two rounded, friendly forms — a full circle and a squashed oval — overlapping to make a smiling mark with a small counter-dot for personality.',
    typography:
      'Rounded sans (e.g. Nunito, Quicksand) with a soft weight, or a hand-drawn display face for the wordmark.',
    usage:
      'Great for consumer packaging, stickers, onboarding and social. Avoid for legal, medical or financial products where it reads as unserious.',
    mark: 'blob',
  },
  {
    id: 'premium',
    label: 'Premium',
    shape:
      'A fine-line symmetrical monogram: a thin double-ring frame holding an abstracted letter with engraved-style strokes.',
    typography:
      'High-contrast serif (e.g. Didot, Playfair Display) with generous letter spacing, or a spaced all-caps sans.',
    usage:
      'Suits luxury packaging, stationery and website headers. Keep it large — the hairlines vanish at small sizes and it disappears on busy backgrounds.',
    mark: 'hexagon',
  },
  {
    id: 'organic',
    label: 'Organic',
    shape:
      'A soft leaf-and-curve silhouette, wider at the base and tapering to a stem, with one asymmetric counter-form suggesting growth.',
    typography:
      'Humanist sans with slightly rounded terminals (e.g. Nunito Sans, Avenir), set in sentence case.',
    usage:
      'Works for food, wellness and sustainability brands. Avoid in technical or heavily regulated contexts where it can feel informal.',
    mark: 'triangle',
  },
  {
    id: 'technical',
    label: 'Technical',
    shape:
      'A modular glyph assembled from a strict 4 × 4 grid of squares and two right-angle connectors — engineered, blueprint-like.',
    typography:
      'Monospaced or neo-grotesque (e.g. JetBrains Mono, IBM Plex Sans) with a technical, grid-aligned wordmark.',
    usage:
      'Ideal for developer tools, infrastructure and hardware. Avoid in lifestyle categories where the grid feels cold or industrial.',
    mark: 'grid',
  },
]

interface Concept {
  key: string
  title: string
  shape: string
  palette: { name: string; hex: string }[]
  typography: string
  usage: string
  fit: string
  initials: string
  mark: ValueProfile['mark']
}

function brandInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return 'BK'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase()
}

function buildPalette(brand: string, value: ValueId): { name: string; hex: string }[] {
  const seed = hashString(`${brand}|${value}`)
  const rng = createRng(seed)
  const baseHue = Math.floor(rng() * 360)
  const saturation = 55 + Math.floor(rng() * 30)
  const lightness = 40 + Math.floor(rng() * 18)

  return [
    { name: 'Primary', hex: hslToHex({ h: baseHue, s: saturation, l: lightness }) },
    { name: 'Deep', hex: hslToHex({ h: baseHue, s: Math.min(saturation + 8, 95), l: Math.max(lightness - 20, 14) }) },
    { name: 'Soft', hex: hslToHex({ h: baseHue, s: Math.max(saturation - 20, 18), l: Math.min(lightness + 30, 92) }) },
    {
      name: 'Accent',
      hex: hslToHex({
        h: (baseHue + 150 + Math.floor(rng() * 60)) % 360,
        s: 70,
        l: 58,
      }),
    },
  ]
}

function buildConcepts(brand: string, industry: string, values: ValueId[]): Concept[] {
  const brandLabel = brand.trim() ? titleCase(brand.trim()) : 'Your brand'
  const industryLabel = industry.trim() ? industry.trim().toLowerCase() : 'your field'
  const initials = brandInitials(brand)

  return values.map((valueId) => {
    const profile = VALUE_PROFILES.find((entry) => entry.id === valueId)
    if (!profile) throw new Error(`Unknown brand value "${valueId}"`)
    const palette = buildPalette(brand, valueId)
    return {
      key: valueId,
      title: `${brandLabel} — ${profile.label}`,
      shape: profile.shape,
      palette,
      typography: profile.typography,
      usage: profile.usage,
      fit: `Chosen because it reads clearly in ${industryLabel} contexts without borrowing a competitor's visual language.`,
      initials,
      mark: profile.mark,
    }
  })
}

function MarkSvg({
  mark,
  initials,
  primary,
  accent,
}: {
  mark: ValueProfile['mark']
  initials: string
  primary: string
  accent: string
}) {
  const common = {
    width: 88,
    height: 88,
    viewBox: '0 0 88 88',
    role: 'img',
    'aria-label': `Example ${mark} logo mark for ${initials}`,
  } as const

  const text = (
    <text
      x="44"
      y="44"
      textAnchor="middle"
      dominantBaseline="central"
      fontFamily="'Space Grotesk', Arial, sans-serif"
      fontSize="30"
      fontWeight="700"
      fill={accent}
    >
      {initials}
    </text>
  )

  switch (mark) {
    case 'circle':
      return (
        <svg {...common}>
          <circle cx="44" cy="44" r="38" fill="none" stroke={primary} strokeWidth="6" />
          <circle cx="44" cy="44" r="28" fill="none" stroke={accent} strokeWidth="2" />
          {text}
        </svg>
      )
    case 'square':
      return (
        <svg {...common}>
          <rect x="8" y="8" width="52" height="52" fill={primary} />
          <rect x="34" y="34" width="46" height="46" fill={accent} opacity="0.85" />
          {text}
        </svg>
      )
    case 'triangle':
      return (
        <svg {...common}>
          <path d="M44 8 L80 76 L8 76 Z" fill={primary} />
          <path d="M44 40 L60 68 L28 68 Z" fill={accent} opacity="0.9" />
          {text}
        </svg>
      )
    case 'hexagon':
      return (
        <svg {...common}>
          <path
            d="M44 6 L76 25 L76 63 L44 82 L12 63 L12 25 Z"
            fill="none"
            stroke={primary}
            strokeWidth="5"
          />
          <path
            d="M44 18 L65 30 L65 58 L44 70 L23 58 L23 30 Z"
            fill="none"
            stroke={accent}
            strokeWidth="2"
          />
          {text}
        </svg>
      )
    case 'blob':
      return (
        <svg {...common}>
          <path
            d="M44 6c18 0 34 12 36 28 2 17-10 34-27 38-16 4-36-4-41-19C7 39 15 15 32 9c4-2 8-3 12-3z"
            fill={primary}
          />
          <circle cx="62" cy="60" r="9" fill={accent} />
          {text}
        </svg>
      )
    case 'grid':
    default:
      return (
        <svg {...common}>
          <rect x="8" y="8" width="16" height="16" fill={primary} />
          <rect x="28" y="8" width="16" height="16" fill={primary} opacity="0.5" />
          <rect x="48" y="8" width="16" height="16" fill={primary} />
          <rect x="8" y="28" width="16" height="16" fill={primary} />
          <rect x="48" y="28" width="16" height="16" fill={primary} opacity="0.5" />
          <rect x="8" y="48" width="16" height="16" fill={primary} opacity="0.5" />
          <rect x="28" y="48" width="16" height="16" fill={primary} />
          <rect x="48" y="48" width="16" height="16" fill={primary} />
          {text}
        </svg>
      )
  }
}

export default function LogoIdeaGeneratorTool({ tool }: ToolComponentProps) {
  void tool

  const [brand, setBrand] = useState('')
  const [industry, setIndustry] = useState('')
  const [values, setValues] = useState<ValueId[]>(['bold', 'minimal'])

  const concepts = useMemo(() => {
    try {
      return {
        list: values.length > 0 ? buildConcepts(brand, industry, values) : [],
        error: null,
      }
    } catch (error) {
      return {
        list: [] as Concept[],
        error: error instanceof Error ? error.message : 'Could not build logo concepts.',
      }
    }
  }, [brand, industry, values])

  const toggleValue = (id: ValueId) => {
    setValues((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    )
  }

  const reset = () => {
    setBrand('')
    setIndustry('')
    setValues(['bold', 'minimal'])
  }

  const allText = useMemo(
    () =>
      concepts.list
        .map(
          (concept) =>
            `${concept.title}\nMark: ${concept.shape}\nPalette: ${concept.palette
              .map((colour) => `${colour.name} ${colour.hex}`)
              .join(', ')}\nTypography: ${concept.typography}\nBest used: ${concept.usage}\nWhy: ${concept.fit}`,
        )
        .join('\n\n'),
    [concepts.list],
  )

  return (
    <ToolShell
      inputTitle="Your brand"
      outputTitle="Logo concepts"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <div className="min-w-0">
            <label className="label" htmlFor="logo-brand">
              Brand name
            </label>
            <input
              id="logo-brand"
              className="input"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Northwind Studio"
            />
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="logo-industry">
              Industry
            </label>
            <input
              id="logo-industry"
              className="input"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="Speciality coffee"
            />
          </div>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Brand values
            </legend>
            <div className="flex flex-wrap gap-2">
              {VALUE_PROFILES.map((profile) => {
                const active = values.includes(profile.id)
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => toggleValue(profile.id)}
                    aria-pressed={active}
                    className={`chip ${active ? 'chip-coral' : ''} normal-case`}
                  >
                    {active ? '✓ ' : '+ '}
                    {profile.label}
                  </button>
                )
              })}
            </div>
            <p className="hint mt-2">
              Pick at least one value. Each one produces a different concept, palette and mark.
            </p>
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
          {concepts.error && (
            <ErrorState
              title="Could not build concepts"
              message={concepts.error}
              onRetry={reset}
            />
          )}

          {concepts.list.length === 0 && !concepts.error && (
            <p className="text-sm text-ink-400">
              Choose at least one brand value to see concepts.
            </p>
          )}

          <ul className="flex flex-col gap-3">
            {concepts.list.map((concept) => (
              <li key={concept.key} className="border-2 border-ink bg-card p-3">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="shrink-0 border-2 border-ink bg-card p-1">
                    <MarkSvg
                      mark={concept.mark}
                      initials={concept.initials}
                      primary={concept.palette[0].hex}
                      accent={concept.palette[3].hex}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-base font-bold break-words">
                      {concept.title}
                    </h3>
                    <p className="mt-1 text-sm">{concept.shape}</p>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="label">Palette</div>
                  <div className="flex flex-wrap gap-2">
                    {concept.palette.map((colour) => (
                      <div
                        key={colour.name}
                        className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1"
                      >
                        <span
                          className="h-6 w-6 shrink-0 border-2 border-ink"
                          style={{ background: colour.hex }}
                          aria-hidden
                        />
                        <span className="font-mono text-xs">
                          {colour.name} {colour.hex}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <dl className="mt-3 flex flex-col gap-2 text-sm">
                  <div>
                    <dt className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                      Typography
                    </dt>
                    <dd>{concept.typography}</dd>
                  </div>
                  <div>
                    <dt className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                      Where it works / where it fails
                    </dt>
                    <dd>{concept.usage}</dd>
                  </div>
                  <div>
                    <dt className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                      Why it fits
                    </dt>
                    <dd>{concept.fit}</dd>
                  </div>
                </dl>

                <div className="mt-3">
                  <CopyButton
                    value={`${concept.title}\nMark: ${concept.shape}\nPalette: ${concept.palette
                      .map((colour) => `${colour.name} ${colour.hex}`)
                      .join(', ')}\nTypography: ${concept.typography}\nBest used: ${concept.usage}\nWhy: ${concept.fit}`}
                    label="Copy concept"
                    size="sm"
                  />
                </div>
              </li>
            ))}
          </ul>

          {allText && (
            <div className="flex flex-wrap gap-2">
              <CopyButton value={allText} label="Copy all concepts" size="sm" />
            </div>
          )}
        </>
      }
    />
  )
}
