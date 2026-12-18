import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField, TextField } from './ui'
import { createSeededRandom, cryptoRandom, titleCase } from './random-lib'

interface Theme {
  id: string
  label: string
  adjectives: string[]
  nouns: string[]
  products: string[]
}

const THEMES: Theme[] = [
  {
    id: 'tech',
    label: 'Technology',
    adjectives: ['Quantum', 'Neural', 'Pocket', 'Hyper', 'Atomic', 'Vector', 'Silent', 'Rapid'],
    nouns: ['Matrix', 'Signal', 'Kernel', 'Circuit', 'Beacon', 'Relay', 'Vertex', 'Anchor'],
    products: ['Router', 'Hub', 'Keyboard', 'Headset', 'Display', 'Charger', 'Drive', 'Camera'],
  },
  {
    id: 'outdoor',
    label: 'Outdoor & camping',
    adjectives: ['Alpine', 'Trailing', 'Ridgeline', 'Wild', 'Northern', 'Timber', 'River', 'Summit'],
    nouns: ['Lantern', 'Tent', 'Pack', 'Stove', 'Trail', 'Harness', 'Kettle', 'Blanket'],
    products: ['Camp Stove', 'Day Pack', 'Sleeping Bag', 'Trekking Poles', 'Water Filter', 'Headlamp'],
  },
  {
    id: 'kitchen',
    label: 'Kitchen & home',
    adjectives: ['Copper', 'Hearth', 'Harvest', 'Amber', 'Saltwater', 'Rustic', 'Golden', 'Slow'],
    nouns: ['Kettle', 'Board', 'Ladle', 'Jar', 'Griddle', 'Pot', 'Mill', 'Pan'],
    products: ['Dutch Oven', 'Cutting Board', 'Coffee Press', 'Cast Pan', 'Mixing Bowl', 'Knife Block'],
  },
  {
    id: 'apparel',
    label: 'Apparel',
    adjectives: ['Everyday', 'Heritage', 'Coastal', 'Studio', 'Weekend', 'Urban', 'Rustic', 'Field'],
    nouns: ['Jacket', 'Denim', 'Wool', 'Canvas', 'Oxford', 'Hoodie', 'Twill', 'Suede'],
    products: ['Chore Coat', 'Crew Sweater', 'Work Shirt', 'Rain Shell', 'Chino', 'Cardigan'],
  },
  {
    id: 'coffee',
    label: 'Coffee & food',
    adjectives: ['Single', 'Small', 'Dark', 'Slow', 'Wild', 'Morning', 'Barrel', 'Sun'],
    nouns: ['Roast', 'Blend', 'Grove', 'Batch', 'Cup', 'Grind', 'Bloom', 'Pour'],
    products: ['Coffee Bag', 'Espresso Blend', 'Filter Papers', 'Grinder', 'Moka Pot', 'Beans'],
  },
]

/**
 * Generate product names.
 *
 * The names combine themed word lists — adjectives, nouns and product types —
 * so the results read like real product names rather than random noise.
 */
export default function ProductNameGeneratorTool(_props: ToolComponentProps) {
  const [themeId, setThemeId] = useState('tech')
  const [count, setCount] = useState(10)
  const [withProductType, setWithProductType] = useState(true)
  const [seed, setSeed] = useState('')
  const [names, setNames] = useState<string[]>([])

  const theme = THEMES.find((item) => item.id === themeId) ?? THEMES[0]

  const generate = () => {
    const rng = seed.trim() ? createSeededRandom(seed) : cryptoRandom()
    const next: string[] = []
    const seen = new Set<string>()

    let guard = 0
    while (next.length < count && guard < count * 40) {
      guard++
      const adjective = rng.pick(theme.adjectives)
      const noun = rng.pick(theme.nouns)

      let name = `${adjective} ${titleCase(noun)}`
      if (withProductType) {
        name += ` ${rng.pick(theme.products)}`
      }

      if (seen.has(name)) continue
      seen.add(name)
      next.push(name)
    }

    setNames(next)
  }

  const reset = () => {
    setThemeId('tech')
    setCount(10)
    setWithProductType(true)
    setSeed('')
    setNames([])
  }

  const output = names.join('\n')

  return (
    <ToolShell
      inputTitle="Naming style"
      outputTitle="Product names"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Theme"
            htmlFor="prd-theme"
            value={themeId}
            onChange={setThemeId}
            options={THEMES.map((item) => ({ value: item.id, label: item.label }))}
          />

          <RangeField
            label="How many"
            htmlFor="prd-count"
            min={1}
            max={100}
            value={count}
            onChange={setCount}
          />

          <div className="flex items-center gap-2">
            <input
              id="prd-producttype"
              type="checkbox"
              checked={withProductType}
              onChange={(e) => setWithProductType(e.target.checked)}
              className="h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
            />
            <label
              className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
              htmlFor="prd-producttype"
            >
              Include a product type
            </label>
          </div>

          <TextField
            label="Seed (optional)"
            htmlFor="prd-seed"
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
            Names are assembled from themed word lists, so they read plausibly for the chosen
            category. A seed makes the list reproducible.
          </Notice>
        </>
      }
      output={
        <>
          {names.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create product names.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {names.map((name, index) => (
                  <li
                    key={`${index}-${name}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-words text-[13px]">{name}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Names" value={names.length} tone="yellow" />
                <StatBox label="Theme" value={theme.label} tone="blue" />
                <StatBox
                  label="Word pool"
                  value={theme.adjectives.length + theme.nouns.length + theme.products.length}
                  tone="mint"
                />
                <StatBox
                  label="Avg. words"
                  value={(
                    names.reduce((sum, name) => sum + name.split(' ').length, 0) / names.length
                  ).toFixed(1)}
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="product-names.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
