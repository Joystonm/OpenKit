import { useEffect, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { useSeo } from '@/hooks/useSeo'
import { ToolCard } from '@/components/tools/ToolCard'
import { CategoryCard } from '@/components/tools/CategoryCard'
import { getIcon } from '@/components/icons'
import { CATEGORIES, CATEGORY_BY_SLUG } from '@/data/categories'
import { LIVE_TOOLS, countToolsByCategory } from '@/tools/registry'
import { useRecentCategories } from '@/hooks/useLibrary'
import NotFoundPage from './NotFound'

export default function CategoryPage() {
  const { slug = '' } = useParams()
  const category = CATEGORY_BY_SLUG[slug]
  const { record } = useRecentCategories()

  useEffect(() => {
    if (category) record(category.id)
  }, [category, record])

  const counts = useMemo(() => countToolsByCategory(), [])
  const tools = useMemo(
    () => (category ? LIVE_TOOLS.filter((tool) => tool.categoryId === category.id) : []),
    [category],
  )

  const related = useMemo(() => {
    if (!category) return []
    return CATEGORIES.filter((item) => item.id !== category.id).slice(0, 4)
  }, [category])

  useSeo({
    title: category ? `${category.name} tools` : 'Category not found',
    description: category
      ? `${category.description} ${tools.length} free ${category.name.toLowerCase()} tools — no signup, no limits.`
      : 'This category does not exist.',
    path: `/categories/${slug}`,
    noindex: !category,
  })

  if (!category) return <NotFoundPage />

  const Icon = getIcon(category.icon)

  return (
    <div className="container-page section">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-ink-400">
        <Link to="/" className="hover:underline">
          Home
        </Link>
        <ChevronRight className="h-4 w-4" aria-hidden />
        <Link to="/categories" className="hover:underline">
          Categories
        </Link>
        <ChevronRight className="h-4 w-4" aria-hidden />
        <span className="font-display font-bold text-ink">{category.name}</span>
      </nav>

      <header className="mt-6 flex flex-wrap items-start gap-5">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center border-2 border-ink bg-accent-yellow shadow-brutal">
          <Icon className="h-8 w-8" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl font-bold sm:text-5xl">{category.name}</h1>
          <p className="mt-3 max-w-2xl text-pretty text-ink-600">{category.description}</p>
          <p className="mt-3 font-display text-sm font-bold uppercase tracking-wider">
            {tools.length} tool{tools.length === 1 ? '' : 's'} · all free
          </p>
        </div>
      </header>

      {tools.length === 0 ? (
        <div className="mt-10 border-2 border-ink bg-card p-10 text-center">
          <h2 className="font-display text-xl font-bold">No tools in this category yet</h2>
          <p className="mt-2 text-sm text-ink-600">
            This category is still being filled in. Try another one in the meantime.
          </p>
          <Link to="/categories" className="btn btn-md btn-primary mt-5">
            All categories
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      )}

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-2xl font-bold">Other categories</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <CategoryCard key={item.id} category={item} count={counts[item.id] ?? 0} />
            ))}
          </div>
          <Link to="/categories" className="btn btn-md btn-default mt-6">
            All categories
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </section>
      )}
    </div>
  )
}
