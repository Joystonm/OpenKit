import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { FORMULA_CATEGORIES } from './cheatsheet-data'
import type { Formula } from './cheatsheet-data'
import { Field, SubHead, TextAreaField } from './ui'

interface CustomEntry {
  id: string
  name: string
  formula: string
  note: string
}

export default function CheatSheetGenerator(_props: ToolComponentProps) {
  const [selected, setSelected] = useState<string[]>(
    FORMULA_CATEGORIES.slice(0, 3).map((category) => category.id),
  )
  const [search, setSearch] = useState('')
  const [custom, setCustom] = useState<CustomEntry[]>([])
  const [draftName, setDraftName] = useState('')
  const [draftFormula, setDraftFormula] = useState('')
  const [draftNote, setDraftNote] = useState('')

  const toggleCategory = (id: string) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    )
  }

  const addCustom = () => {
    if (draftName.trim() === '' || draftFormula.trim() === '') return
    setCustom((current) => [
      ...current,
      {
        id: `custom-${current.length + 1}-${draftName.trim().toLowerCase().replace(/\s+/g, '-')}`,
        name: draftName.trim(),
        formula: draftFormula.trim(),
        note: draftNote.trim(),
      },
    ])
    setDraftName('')
    setDraftFormula('')
    setDraftNote('')
  }

  const query = search.trim().toLowerCase()

  const sections = useMemo(() => {
    return FORMULA_CATEGORIES.filter((category) => selected.includes(category.id)).map(
      (category) => ({
        label: category.label,
        formulas: category.formulas.filter((formula) => {
          if (query === '') return true
          return (
            formula.name.toLowerCase().includes(query) ||
            formula.formula.toLowerCase().includes(query) ||
            (formula.note ?? '').toLowerCase().includes(query)
          )
        }),
      }),
    )
  }, [selected, query])

  const customMatches = useMemo(() => {
    if (query === '') return custom
    return custom.filter(
      (entry) =>
        entry.name.toLowerCase().includes(query) ||
        entry.formula.toLowerCase().includes(query) ||
        entry.note.toLowerCase().includes(query),
    )
  }, [custom, query])

  const total = useMemo(
    () => sections.reduce((sum, section) => sum + section.formulas.length, 0) + customMatches.length,
    [sections, customMatches],
  )

  const asText = useMemo(() => {
    const lines: string[] = []
    if (customMatches.length > 0) {
      lines.push('MY FORMULAS')
      for (const entry of customMatches) {
        lines.push(`• ${entry.name}: ${entry.formula}`)
        if (entry.note) lines.push(`  ${entry.note}`)
      }
      lines.push('')
    }
    for (const section of sections) {
      if (section.formulas.length === 0) continue
      lines.push(section.label.toUpperCase())
      for (const formula of section.formulas) {
        lines.push(`• ${formula.name}: ${formula.formula}`)
        for (const symbol of formula.symbols ?? []) {
          lines.push(`    ${symbol.symbol} = ${symbol.meaning}`)
        }
        if (formula.note) lines.push(`    ${formula.note}`)
      }
      lines.push('')
    }
    return lines.join('\n').trim()
  }, [sections, customMatches])

  const asMarkdown = useMemo(() => {
    const lines: string[] = ['# Cheat sheet', '']
    if (customMatches.length > 0) {
      lines.push('## My formulas', '')
      for (const entry of customMatches) {
        lines.push(`- **${entry.name}** — \`${entry.formula}\``)
        if (entry.note) lines.push(`  - ${entry.note}`)
      }
      lines.push('')
    }
    for (const section of sections) {
      if (section.formulas.length === 0) continue
      lines.push(`## ${section.label}`, '')
      for (const formula of section.formulas) {
        lines.push(`- **${formula.name}** — \`${formula.formula}\``)
        for (const symbol of formula.symbols ?? []) {
          lines.push(`  - ${symbol.symbol} = ${symbol.meaning}`)
        }
        if (formula.note) lines.push(`  - ${formula.note}`)
      }
      lines.push('')
    }
    return lines.join('\n').trim()
  }, [sections, customMatches])

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .edu-print-area, .edu-print-area * { visibility: visible !important; }
          .edu-print-area { position: absolute; left: 0; top: 0; width: 100%; }
        }
      `}</style>
      <ToolShell
        inputTitle="Build the sheet"
        outputTitle="Cheat sheet"
        inputAccent="coral"
        outputAccent="yellow"
        input={
          <>
            <Field
              label="Search formulas"
              value={search}
              onChange={setSearch}
              placeholder="quadratic, pythagorean, half-life…"
              hint="Type to filter the formulas in the categories you picked."
            />

            <div>
              <span className="label">Categories</span>
              <div className="flex flex-wrap gap-2">
                {FORMULA_CATEGORIES.map((category) => {
                  const isOn = selected.includes(category.id)
                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => toggleCategory(category.id)}
                      aria-pressed={isOn}
                      className={`chip ${isOn ? 'chip-ink' : 'chip-yellow'} cursor-pointer`}
                    >
                      {category.label}
                    </button>
                  )
                })}
              </div>
              <p className="hint mt-1">
                {selected.length} of {FORMULA_CATEGORIES.length} categories selected.
              </p>
            </div>

            <div className="border-2 border-ink bg-card p-4">
              <SubHead>Add your own formula</SubHead>
              <div className="mt-3 space-y-3">
                <Field
                  label="Name"
                  value={draftName}
                  onChange={setDraftName}
                  placeholder="Distance formula"
                />
                <TextAreaField
                  label="Formula"
                  value={draftFormula}
                  onChange={setDraftFormula}
                  rows={2}
                  placeholder="d = sqrt((x₂ - x₁)² + (y₂ - y₁)²)"
                />
                <TextAreaField
                  label="Note (optional)"
                  value={draftNote}
                  onChange={setDraftNote}
                  rows={2}
                  placeholder="Remember to square each difference first."
                />
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" size="sm" onClick={addCustom} disabled={draftName.trim() === '' || draftFormula.trim() === ''}>
                    Add to sheet
                  </Button>
                </div>
              </div>
            </div>

            {custom.length > 0 && (
              <div className="border-2 border-ink bg-accent-mint/40 p-4">
                <SubHead>Your formulas ({custom.length})</SubHead>
                <ul className="mt-2 space-y-2 text-sm">
                  {custom.map((entry) => (
                    <li key={entry.id} className="flex items-start justify-between gap-3">
                      <span>
                        <span className="font-bold">{entry.name}</span>{' '}
                        <span className="font-mono text-xs">{entry.formula}</span>
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setCustom((current) => current.filter((item) => item.id !== entry.id))}
                        aria-label={`Remove ${entry.name}`}
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setSelected(FORMULA_CATEGORIES.slice(0, 3).map((category) => category.id))
                  setSearch('')
                  setCustom([])
                  setDraftName('')
                  setDraftFormula('')
                  setDraftNote('')
                }}
              >
                Reset
              </Button>
            </div>
          </>
        }
        output={
          <>
            <StatRow>
              <StatBox label="Formulas" value={String(total)} tone="yellow" />
              <StatBox label="Categories" value={String(sections.length)} tone="blue" />
              <StatBox label="Your own" value={String(customMatches.length)} tone="mint" />
            </StatRow>

            {total === 0 ? (
              <p className="hint">
                Nothing matched. Pick at least one category and clear the search box.
              </p>
            ) : (
              <>
                {customMatches.length > 0 && (
                  <section className="space-y-2">
                    <SubHead>My formulas</SubHead>
                    {customMatches.map((entry) => (
                      <FormulaCard
                        key={entry.id}
                        name={entry.name}
                        formula={entry.formula}
                        note={entry.note}
                      />
                    ))}
                  </section>
                )}

                {sections.map((section) =>
                  section.formulas.length === 0 ? null : (
                    <section key={section.label} className="space-y-2">
                      <SubHead>{section.label}</SubHead>
                      {section.formulas.map((formula: Formula) => (
                        <FormulaCard
                          key={`${section.label}-${formula.name}`}
                          name={formula.name}
                          formula={formula.formula}
                          note={formula.note}
                          symbols={formula.symbols}
                        />
                      ))}
                    </section>
                  ),
                )}

                <div className="flex flex-wrap gap-2">
                  <CopyButton value={asText} label="Copy sheet" size="sm" />
                  <DownloadButton value={asText} filename="cheat-sheet.txt" label="Download .txt" size="sm" />
                  <DownloadButton
                    value={asMarkdown}
                    filename="cheat-sheet.md"
                    mime="text/markdown;charset=utf-8"
                    label="Download .md"
                    size="sm"
                  />
                  <Button variant="primary" size="sm" onClick={() => window.print()}>
                    Print
                  </Button>
                </div>

                <div className="edu-print-area space-y-2">
                  {customMatches.map((entry) => (
                    <FormulaCard
                      key={`print-${entry.id}`}
                      name={entry.name}
                      formula={entry.formula}
                      note={entry.note}
                    />
                  ))}
                  {sections.map((section) => (
                    <section key={`print-${section.label}`} className="space-y-2">
                      <SubHead>{section.label}</SubHead>
                      {section.formulas.map((formula) => (
                        <FormulaCard
                          key={`print-${section.label}-${formula.name}`}
                          name={formula.name}
                          formula={formula.formula}
                          note={formula.note}
                          symbols={formula.symbols}
                        />
                      ))}
                    </section>
                  ))}
                </div>
              </>
            )}
          </>
        }
      />
    </>
  )
}

function FormulaCard({
  name,
  formula,
  note,
  symbols,
}: {
  name: string
  formula: string
  note?: string
  symbols?: { symbol: string; meaning: string }[]
}) {
  return (
    <div className="border-2 border-ink bg-card p-3">
      <div className="font-display text-sm font-bold">{name}</div>
      <div className="mt-1 break-words font-mono text-[13px] text-ink-600">{formula}</div>
      {symbols && symbols.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-xs text-ink-400">
          {symbols.map((symbol) => (
            <li key={symbol.symbol}>
              <span className="font-mono">{symbol.symbol}</span> = {symbol.meaning}
            </li>
          ))}
        </ul>
      )}
      {note && <p className="mt-1 text-xs text-ink-600">{note}</p>}
    </div>
  )
}
