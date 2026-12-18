import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Segmented, SelectField, SubHead, Toggle } from './shared'

/**
 * The Web category's media tools: web font stacks.
 */
export default function WebMediaTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'web-font-generator':
      return <FontStackTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No web media tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  16. Web font stack generator                                               */
/* -------------------------------------------------------------------------- */

interface FontChoice {
  id: string
  label: string
  /** The CSS family list used for the stack. */
  stack: string[]
  /** True when the family can be loaded from Google Fonts. */
  web: boolean
}

const FONT_CHOICES: FontChoice[] = [
  {
    id: 'system',
    label: 'System UI',
    stack: [
      '-apple-system',
      'BlinkMacSystemFont',
      '"Segoe UI"',
      'Roboto',
      'Helvetica',
      'Arial',
      'sans-serif',
    ],
    web: false,
  },
  {
    id: 'inter',
    label: 'Inter',
    stack: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
    web: true,
  },
  {
    id: 'roboto',
    label: 'Roboto',
    stack: ['Roboto', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Arial', 'sans-serif'],
    web: true,
  },
  {
    id: 'open-sans',
    label: 'Open Sans',
    stack: ['"Open Sans"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Arial', 'sans-serif'],
    web: true,
  },
  {
    id: 'lato',
    label: 'Lato',
    stack: ['Lato', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Arial', 'sans-serif'],
    web: true,
  },
  {
    id: 'montserrat',
    label: 'Montserrat',
    stack: ['Montserrat', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Arial', 'sans-serif'],
    web: true,
  },
  {
    id: 'poppins',
    label: 'Poppins',
    stack: ['Poppins', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Arial', 'sans-serif'],
    web: true,
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    stack: ['Merriweather', 'Georgia', '"Times New Roman"', 'Times', 'serif'],
    web: true,
  },
  {
    id: 'playfair-display',
    label: 'Playfair Display',
    stack: ['"Playfair Display"', 'Georgia', '"Times New Roman"', 'Times', 'serif'],
    web: true,
  },
  {
    id: 'source-sans',
    label: 'Source Sans 3',
    stack: ['"Source Sans 3"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Arial', 'sans-serif'],
    web: true,
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    stack: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
    web: true,
  },
  {
    id: 'fira-code',
    label: 'Fira Code',
    stack: ['"Fira Code"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
    web: true,
  },
  {
    id: 'georgia',
    label: 'Georgia (serif)',
    stack: ['Georgia', '"Times New Roman"', 'Times', 'serif'],
    web: false,
  },
  {
    id: 'monospace',
    label: 'Monospace',
    stack: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', '"Liberation Mono"', 'monospace'],
    web: false,
  },
]

const WEIGHT_OPTIONS = ['100', '200', '300', '400', '500', '600', '700', '800', '900']
const WEIGHT_PRESETS: { label: string; weights: string[] }[] = [
  { label: 'Regular + bold', weights: ['400', '700'] },
  { label: 'Three weights', weights: ['400', '500', '700'] },
  { label: 'All weights', weights: WEIGHT_OPTIONS },
]

const FONT_FORMATS: { value: 'variable' | 'font-face' | 'both'; label: string }[] = [
  { value: 'variable', label: 'CSS variable' },
  { value: 'font-face', label: '@font-face' },
  { value: 'both', label: 'Both' },
]

const DISPLAY_OPTIONS: { value: 'auto' | 'swap' | 'fallback' | 'optional' | 'block'; label: string }[] = [
  { value: 'auto', label: 'auto' },
  { value: 'swap', label: 'swap' },
  { value: 'fallback', label: 'fallback' },
  { value: 'optional', label: 'optional' },
  { value: 'block', label: 'block' },
]

/** Quote a family name when the CSS grammar requires it. */
function cssFamily(name: string): string {
  const trimmed = name.trim()
  if (trimmed === '') return ''
  if (/^[A-Za-z][A-Za-z0-9-]*$/.test(trimmed)) return trimmed
  return `"${trimmed.replace(/"/g, '\\"')}"`
}

function FontStackTool() {
  const id = useId()
  const [fontId, setFontId] = useState('inter')
  const [customFamily, setCustomFamily] = useState('')
  const [extraFallbacks, setExtraFallbacks] = useState<string[]>(['Georgia', 'serif'])
  const [newFallback, setNewFallback] = useState('')
  const [weights, setWeights] = useState<string[]>(['400', '700'])
  const [styles, setStyles] = useState<string[]>(['normal'])
  const [display, setDisplay] = useState<'auto' | 'swap' | 'fallback' | 'optional' | 'block'>('swap')
  const [subset, setSubset] = useState('latin')
  const [format, setFormat] = useState<'variable' | 'font-face' | 'both'>('both')
  const [includeImport, setIncludeImport] = useState(true)
  const [sourceUrl, setSourceUrl] = useState('/fonts/inter.woff2')
  const [variableName, setVariableName] = useState('--font-primary')

  const choice = useMemo(
    () => FONT_CHOICES.find((item) => item.id === fontId) ?? FONT_CHOICES[0],
    [fontId],
  )

  const familyName = fontId === 'custom' ? customFamily.trim() : choice.label

  const stack = useMemo(() => {
    const parts: string[] = []
    if (fontId === 'custom') {
      if (familyName !== '') parts.push(cssFamily(familyName))
    } else {
      parts.push(...choice.stack)
    }
    for (const fallback of extraFallbacks) {
      const trimmed = fallback.trim()
      if (trimmed === '') continue
      parts.push(cssFamily(trimmed))
    }
    return parts.join(', ')
  }, [choice, extraFallbacks, familyName, fontId])

  const googleUrl = useMemo(() => {
    if (fontId === 'custom' || familyName === '') return ''
    const slug = familyName.replace(/\s+/g, '+')
    const weightList = weights.length > 0 ? weights : ['400']
    const wantsItalic = styles.includes('italic')
    const wantsNormal = styles.includes('normal') || styles.length === 0

    let axis = ''
    if (wantsItalic && wantsNormal) {
      const pairs: string[] = []
      for (const weight of weightList) pairs.push(`0,${weight}`)
      for (const weight of weightList) pairs.push(`1,${weight}`)
      axis = `:ital,wght@${pairs.join(';')}`
    } else if (wantsItalic) {
      const pairs = weightList.map((weight) => `1,${weight}`)
      axis = `:ital,wght@${pairs.join(';')}`
    } else {
      axis = `:wght@${weightList.join(';')}`
    }

    return `https://fonts.googleapis.com/css2?family=${slug}${axis}&display=${display}&subset=${subset}`
  }, [display, familyName, fontId, styles, subset, weights])

  const css = useMemo(() => {
    const lines: string[] = []
    const fontFaceWeight = weights.length > 1 ? `${weights[0]} ${weights[weights.length - 1]}` : (weights[0] ?? '400')

    if (includeImport && googleUrl !== '') {
      lines.push('@import url(\'' + googleUrl + '\');')
      lines.push('')
    }

    if (format === 'font-face' || format === 'both') {
      lines.push('@font-face {')
      lines.push(`  font-family: '${familyName || 'Your Font'}';`)
      lines.push('  font-style: normal;')
      lines.push(`  font-weight: ${fontFaceWeight};`)
      lines.push(`  font-display: ${display};`)
      lines.push(
        `  src: local('${familyName || 'Your Font'}'), url('${sourceUrl}') format('woff2');`,
      )
      lines.push('}')
      lines.push('')
    }

    if (format === 'variable' || format === 'both') {
      lines.push(':root {')
      lines.push(`  ${variableName}: ${stack};`)
      lines.push('}')
      lines.push('')
      lines.push('body {')
      lines.push(`  font-family: var(${variableName});`)
      lines.push(`  font-weight: ${weights[0] ?? '400'};`)
      lines.push('}')
    }

    return lines.join('\n')
  }, [
    display,
    familyName,
    format,
    googleUrl,
    includeImport,
    sourceUrl,
    stack,
    variableName,
    weights,
  ])

  return (
    <ToolShell
      inputTitle="Font choices"
      outputTitle="CSS"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <SelectField
            label="Primary family"
            htmlFor={`${id}-font`}
            value={fontId}
            options={[
              ...FONT_CHOICES.map((item) => ({ value: item.id, label: item.label })),
              { value: 'custom', label: 'Custom family…' },
            ]}
            onChange={setFontId}
          />

          {fontId === 'custom' && (
            <ToolInput
              id={`${id}-custom`}
              label="Custom family name"
              value={customFamily}
              onChange={setCustomFamily}
              placeholder="My Font"
            />
          )}

          <div>
            <SubHead>Fallback stack</SubHead>
            <div className="mt-2 flex flex-col gap-2">
              {extraFallbacks.map((fallback, index) => (
                <div key={index} className="flex min-w-0 items-end gap-2">
                  <div className="min-w-[8rem] flex-1">
                    <label className="label" htmlFor={`${id}-fallback-${index}`}>
                      Fallback {index + 1}
                    </label>
                    <input
                      id={`${id}-fallback-${index}`}
                      className="input font-mono text-[13px]"
                      value={fallback}
                      onChange={(e) =>
                        setExtraFallbacks((current) =>
                          current.map((item, position) =>
                            position === index ? e.target.value : item,
                          ),
                        )
                      }
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="danger"
                    aria-label={`Remove fallback ${index + 1}`}
                    onClick={() =>
                      setExtraFallbacks((current) => current.filter((_, position) => position !== index))
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <div className="flex min-w-0 items-end gap-2">
                <div className="min-w-[8rem] flex-1">
                  <label className="label" htmlFor={`${id}-new-fallback`}>
                    New fallback
                  </label>
                  <input
                    id={`${id}-new-fallback`}
                    className="input font-mono text-[13px]"
                    value={newFallback}
                    onChange={(e) => setNewFallback(e.target.value)}
                    placeholder="Courier New"
                  />
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (newFallback.trim() === '') return
                    setExtraFallbacks((current) => [...current, newFallback.trim()])
                    setNewFallback('')
                  }}
                  disabled={newFallback.trim() === ''}
                >
                  Add
                </Button>
              </div>
            </div>
          </div>

          <div>
            <SubHead>Weights</SubHead>
            <div className="mt-2 flex flex-wrap gap-2">
              {WEIGHT_OPTIONS.map((weight) => (
                <button
                  key={weight}
                  type="button"
                  aria-pressed={weights.includes(weight)}
                  onClick={() =>
                    setWeights((current) =>
                      current.includes(weight)
                        ? current.filter((item) => item !== weight)
                        : [...current, weight],
                    )
                  }
                  className={
                    weights.includes(weight)
                      ? 'btn btn-sm btn-dark'
                      : 'btn btn-sm btn-default'
                  }
                >
                  {weight}
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {WEIGHT_PRESETS.map((preset) => (
                <Button key={preset.label} size="sm" variant="ghost" onClick={() => setWeights(preset.weights)}>
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={styles.includes('normal')}
              onClick={() =>
                setStyles((current) =>
                  current.includes('normal')
                    ? current.filter((item) => item !== 'normal')
                    : [...current, 'normal'],
                )
              }
              className={
                styles.includes('normal') ? 'btn btn-sm btn-dark' : 'btn btn-sm btn-default'
              }
            >
              Normal
            </button>
            <button
              type="button"
              aria-pressed={styles.includes('italic')}
              onClick={() =>
                setStyles((current) =>
                  current.includes('italic')
                    ? current.filter((item) => item !== 'italic')
                    : [...current, 'italic'],
                )
              }
              className={
                styles.includes('italic') ? 'btn btn-sm btn-dark' : 'btn btn-sm btn-default'
              }
            >
              Italic
            </button>
          </div>

          <SelectField
            label="Font display"
            htmlFor={`${id}-display`}
            value={display}
            options={DISPLAY_OPTIONS}
            onChange={setDisplay}
            hint="Controls what the browser shows while the font is still loading."
          />

          <Segmented
            legend="Output format"
            value={format}
            onChange={setFormat}
            options={FONT_FORMATS}
          />

          <ToolInput
            id={`${id}-variable`}
            label="CSS variable name"
            value={variableName}
            onChange={setVariableName}
            placeholder="--font-primary"
          />

          <ToolInput
            id={`${id}-source`}
            label="Self-hosted font file"
            value={sourceUrl}
            onChange={setSourceUrl}
            placeholder="/fonts/inter.woff2"
            hint="Used by the @font-face rule."
          />

          <ToolInput
            id={`${id}-subset`}
            label="Character subset"
            value={subset}
            onChange={setSubset}
            placeholder="latin"
            hint="Used by the Google Fonts import URL."
          />

          <Toggle
            id={`${id}-import`}
            label="Include the Google Fonts @import"
            checked={includeImport}
            onChange={setIncludeImport}
            hint="The import is only written as text — this tool never fetches it."
          />
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          <StatRow>
            <StatBox label="Families in stack" value={stack.split(',').length} tone="blue" />
            <StatBox label="Weights" value={weights.length} tone="yellow" />
            <StatBox label="Styles" value={styles.length} tone="mint" />
            <StatBox label="Formats" value={format === 'both' ? 2 : 1} />
          </StatRow>

          <ToolOutput
            value={css}
            emptyMessage="The CSS appears here."
            downloadName="font-stack.css"
            mime="text/css;charset=utf-8"
          />

          <div>
            <SubHead>Stack preview</SubHead>
            <div className="mt-2 border-2 border-ink bg-card p-4">
              <p
                className="text-2xl font-bold leading-tight"
                style={{ fontFamily: stack }}
              >
                The quick brown fox jumps over the lazy dog
              </p>
              <p className="mt-2 text-sm text-ink-600" style={{ fontFamily: stack }}>
                0123456789 — the quick brown fox jumps over the lazy dog.
              </p>
              <p className="mt-3 break-all font-mono text-[12px] text-ink-400">{stack}</p>
            </div>
          </div>
        </div>
      }
    />
  )
}
