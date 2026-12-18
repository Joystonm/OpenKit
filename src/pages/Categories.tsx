import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useSeo } from '@/hooks/useSeo'
import { CategoryCard } from '@/components/tools/CategoryCard'
import { CATEGORIES } from '@/data/categories'
import { countToolsByCategory, TOOL_COUNT } from '@/tools/registry'

export default function CategoriesPage() {
  useSeo({
    title: 'Categories',
    description:
      'Browse the OpenKit catalogue by category: images, video, audio, PDF, documents, developer, text, data, design, productivity and more.',
    path: '/categories',
  })

  const counts = useMemo(() => countToolsByCategory(), [])

  return (
    <div className="container-page section">
      <header className="max-w-2xl">
        <span className="chip chip-blue">24 categories</span>
        <h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">Categories</h1>
        <p className="mt-3 text-pretty text-ink-600">
          {TOOL_COUNT} working tools, grouped so you can find the right one fast.
        </p>
      </header>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {CATEGORIES.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            count={counts[category.id] ?? 0}
          />
        ))}
      </div>

      <div className="mt-12 border-2 border-ink bg-card p-6 sm:p-8">
        <h2 className="font-display text-2xl font-bold">Can&rsquo;t decide?</h2>
        <p className="mt-2 max-w-xl text-pretty text-ink-600">
          Use global search — press{' '}
          <kbd className="border border-ink-200 bg-paper px-1.5 py-0.5 font-mono">Ctrl K</kbd> or{' '}
          <kbd className="border border-ink-200 bg-paper px-1.5 py-0.5 font-mono">⌘K</kbd> anywhere
          and start typing what you want to do, like &ldquo;make this image smaller&rdquo;.
        </p>
        <Link to="/tools" className="btn btn-md btn-dark mt-5">
          Browse all tools
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  )
}
