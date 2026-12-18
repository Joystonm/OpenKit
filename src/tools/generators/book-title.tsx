import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField, TextField } from './ui'
import { createSeededRandom, cryptoRandom } from './random-lib'

interface Theme {
  id: string
  label: string
  adjectives: string[]
  nouns: string[]
  abstract: string[]
  patterns: string[]
}

const THEMES: Theme[] = [
  {
    id: 'scifi',
    label: 'Science fiction',
    adjectives: ['Silent', 'Last', 'Forgotten', 'Bright', 'Distant', 'Iron', 'Hollow', 'Endless'],
    nouns: ['Orbit', 'Signal', 'Engine', 'Colony', 'Archive', 'Drift', 'Machine', 'Horizon'],
    abstract: ['Mercury', 'Vacuum', 'Gravity', 'Nebula', 'Silicon', 'Echoes', 'Dust', 'Vectors'],
    patterns: [
      'The {noun} of {abstract}',
      'A {adjective} {noun}',
      '{adjective} {noun}',
      'The {adjective} {noun}',
      'Children of {abstract}',
      'Notes from {abstract}',
    ],
  },
  {
    id: 'fantasy',
    label: 'Fantasy',
    adjectives: ['Crimson', 'Hollow', 'Winter', 'Gilded', 'Thorn', 'Ashen', 'Sable', 'Wandering'],
    nouns: ['Kingdom', 'Gate', 'Crown', 'Tower', 'Blade', 'Covenant', 'Harvest', 'Throne'],
    abstract: ['Ash', 'Iron', 'Salt', 'Dusk', 'Embers', 'Storms', 'Hollows', 'Tides'],
    patterns: [
      'The {noun} of {abstract}',
      '{adjective} {noun}',
      'A {adjective} {noun}',
      'The {adjective} {noun}',
      'The {noun} and the {abstract}',
      'Legends of {abstract}',
    ],
  },
  {
    id: 'mystery',
    label: 'Mystery & thriller',
    adjectives: ['Quiet', 'Broken', 'Forgotten', 'Second', 'Crooked', 'Vanishing', 'Dark', 'Last'],
    nouns: ['Witness', 'Alibi', 'Detective', 'Harbour', 'Inheritance', 'Stranger', 'Letter', 'Address'],
    abstract: ['Murder', 'Silence', 'Rumour', 'Midnight', 'Evidence', 'Ghosts', 'Money', 'Snow'],
    patterns: [
      'The {adjective} {noun}',
      'A {noun} in {abstract}',
      'The {noun}',
      '{abstract} and {abstract}',
      'Nobody Saw the {noun}',
      'What the {noun} Knew',
    ],
  },
  {
    id: 'romance',
    label: 'Romance',
    adjectives: ['Second', 'Certain', 'Wild', 'Unlikely', 'Entirely', 'Impossible', 'Ordinary', 'Perfect'],
    nouns: ['Summer', 'Letter', 'Wedding', 'Stranger', 'Promise', 'Apartments', 'Garden', 'Harbour'],
    abstract: ['Spring', 'Letters', 'Champagne', 'Rain', 'Sunday', 'Home', 'Sundown', 'Smiles'],
    patterns: [
      'The {noun} Before {abstract}',
      '{adjective} {noun}',
      'A {adjective} {noun}',
      'Me, You and {abstract}',
      'It Started with {abstract}',
      'The {noun} and the {noun}',
    ],
  },
  {
    id: 'nonfiction',
    label: 'Non-fiction',
    adjectives: ['Hidden', 'Open', 'Quiet', 'Modern', 'Practical', 'Difficult', 'Forgotten', 'Simple'],
    nouns: ['Systems', 'Cities', 'Work', 'Attention', 'Habits', 'Machines', 'Money', 'Time'],
    abstract: ['Scale', 'Focus', 'Energy', 'Behaviour', 'Risk', 'Purpose', 'Choice', 'Habit'],
    patterns: [
      'The {adjective} {noun}',
      'How {abstract} Shapes {noun}',
      'A {noun} Manifesto',
      'Thinking About {noun}',
      'The {noun} of {abstract}',
      'What {noun} Teaches Us About {abstract}',
    ],
  },
]

/**
 * Generate book titles.
 *
 * Each theme supplies its own vocabulary and a set of title patterns, so the
 * results read like plausible titles in that genre instead of random words.
 */
export default function BookTitleGeneratorTool(_props: ToolComponentProps) {
  const [themeId, setThemeId] = useState('scifi')
  const [count, setCount] = useState(10)
  const [seed, setSeed] = useState('')
  const [titles, setTitles] = useState<string[]>([])

  const theme = THEMES.find((item) => item.id === themeId) ?? THEMES[0]

  const generate = () => {
    const rng = seed.trim() ? createSeededRandom(seed) : cryptoRandom()
    const next: string[] = []
    const seen = new Set<string>()

    let guard = 0
    while (next.length < count && guard < count * 40) {
      guard++
      const pattern = rng.pick(theme.patterns)
      const title = pattern
        .replace(/\{adjective\}/g, () => rng.pick(theme.adjectives))
        .replace(/\{noun\}/g, () => rng.pick(theme.nouns))
        .replace(/\{abstract\}/g, () => rng.pick(theme.abstract))

      if (seen.has(title)) continue
      seen.add(title)
      next.push(title)
    }

    setTitles(next)
  }

  const reset = () => {
    setThemeId('scifi')
    setCount(10)
    setSeed('')
    setTitles([])
  }

  const output = titles.join('\n')

  return (
    <ToolShell
      inputTitle="Genre"
      outputTitle="Titles"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Genre"
            htmlFor="bkt-theme"
            value={themeId}
            onChange={setThemeId}
            options={THEMES.map((item) => ({ value: item.id, label: item.label }))}
          />

          <RangeField
            label="How many"
            htmlFor="bkt-count"
            min={1}
            max={100}
            value={count}
            onChange={setCount}
          />

          <TextField
            label="Seed (optional)"
            htmlFor="bkt-seed"
            value={seed}
            onChange={setSeed}
            placeholder="leave blank for random output"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <Notice tone="blue">
            Titles are filled in from genre-specific word lists and patterns, so they read like
            plausible titles rather than a pile of random words. A seed makes the list reproducible.
          </Notice>
        </>
      }
      output={
        <>
          {titles.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create titles.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {titles.map((title, index) => (
                  <li
                    key={`${index}-${title}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-words text-[13px] italic">{title}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Titles" value={titles.length} tone="yellow" />
                <StatBox label="Genre" value={theme.label} tone="blue" />
                <StatBox label="Patterns" value={theme.patterns.length} tone="mint" />
                <StatBox
                  label="Avg. words"
                  value={(
                    titles.reduce((sum, title) => sum + title.split(' ').length, 0) / titles.length
                  ).toFixed(1)}
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="book-titles.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
