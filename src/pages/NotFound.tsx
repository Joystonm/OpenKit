import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Compass, Search } from 'lucide-react'
import { useSeo } from '@/hooks/useSeo'
import { ToolCard } from '@/components/tools/ToolCard'
import { getPopularTools } from '@/tools/registry'
import { useSearchDialog } from '@/components/search/SearchProvider'

export default function NotFoundPage() {
  const { pathname } = useLocation()
  const { open } = useSearchDialog()
  const popular = getPopularTools(4)

  useSeo({
    title: 'Page not found',
    description: 'That page does not exist. Search the OpenKit catalogue instead.',
    path: pathname,
    noindex: true,
  })

  return (
    <div className="container-page section">
      <div className="mx-auto max-w-2xl text-center">
        <span className="chip chip-coral">Error 404</span>
        <h1 className="mt-4 font-display text-5xl font-bold sm:text-6xl">Nothing here</h1>
        <p className="mt-4 text-pretty text-lg text-ink-600">
          We couldn&rsquo;t find{' '}
          <code className="border border-ink-200 bg-card px-1.5 py-0.5 font-mono text-base">
            {pathname}
          </code>
          . It may have moved, or the link may be out of date.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => open()} className="btn btn-lg btn-primary">
            <Search className="h-4 w-4" aria-hidden />
            Search the tools
          </button>
          <Link to="/" className="btn btn-lg btn-default">
            <Compass className="h-4 w-4" aria-hidden />
            Back home
          </Link>
        </div>
      </div>

      <section className="mt-16">
        <h2 className="text-center font-display text-xl font-bold">Popular tools instead</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {popular.map((tool) => (
            <ToolCard key={tool.id} tool={tool} variant="compact" />
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link to="/tools" className="btn btn-md btn-dark">
            Browse all tools
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>
    </div>
  )
}
