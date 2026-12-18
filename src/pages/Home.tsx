import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react'
import { absolute, useSeo } from '@/hooks/useSeo'
import { useSearchDialog } from '@/components/search/SearchProvider'
import { ToolCard } from '@/components/tools/ToolCard'
import { CategoryCard } from '@/components/tools/CategoryCard'
import {
  CATEGORIES,
} from '@/data/categories'
import {
  LIVE_TOOLS,
  TOOL_COUNT,
  getHomepageFeatured,
  getHomepagePopular,
} from '@/tools/registry'
import { useCatalog, useCatalogCounts, orderByCatalog } from '@/hooks/useCatalog'
import { searchTools } from '@/utils/search'

export default function HomePage() {
  const [query, setQuery] = useState('')
  const { open } = useSearchDialog()

  useSeo({
    title: `OpenKit — ${TOOL_COUNT} free online tools. Zero barriers.`,
    description:
      `${TOOL_COUNT} free tools for your everyday work. Convert files, edit images, format code, manage data, generate content, and much more. No signup. No subscriptions. Just tools.`,
    path: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'OpenKit',
      url: absolute('/'),
      description:
        `${TOOL_COUNT} free online tools for images, video, audio, PDF, documents, code, data and more.`,
      potentialAction: {
        '@type': 'SearchAction',
        target: absolute('/tools?q={search_term_string}'),
        'query-input': 'required name=search_term_string',
      },
    },
  })

  const { catalog } = useCatalog()
  const counts = useCatalogCounts(catalog)
  // The homepage grids are curated in the registry, so the database order
  // would undo the curation — the catalogue is still used to decide which
  // tools are live.
  const popular = useMemo(() => getHomepagePopular(12), [])
  const featured = useMemo(() => getHomepageFeatured(8), [])
  const preview = useMemo(() => orderByCatalog(LIVE_TOOLS.slice(0, 24), catalog, 'popular'), [catalog])

  const liveResults = useMemo(() => {
    if (!query.trim()) return []
    return searchTools(LIVE_TOOLS, query, 8)
  }, [query])

  return (
    <>
      {/* ---------------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden border-b-2 border-ink">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              'linear-gradient(rgb(var(--c-ink) / 0.12) 1px, transparent 1px), linear-gradient(90deg, rgb(var(--c-ink) / 0.12) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
          aria-hidden
        />
        <div className="container-page relative py-14 sm:py-20 lg:py-24">
          <div className="flex flex-wrap items-center gap-3">
            <span className="chip chip-yellow">{TOOL_COUNT} FREE TOOLS</span>
            <span className="chip chip-mint">NO SIGNUP REQUIRED</span>
          </div>

          <h1 className="mt-6 max-w-4xl text-balance font-display text-[2.6rem] font-bold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
            Everything you need.
            <br />
            <span className="bg-accent-yellow px-3 pb-1">Nothing to pay.</span>
          </h1>

          <p className="mt-6 max-w-2xl text-pretty text-base leading-relaxed text-ink-600 sm:text-lg">
            {TOOL_COUNT} free tools for your everyday work. Convert files, edit images, format code,
            manage data, generate content, and much more. No signup. No subscriptions. Just
            tools.
          </p>

          {/* Search */}
          <div className="mt-8 max-w-2xl">
            <form
              onSubmit={(event) => {
                event.preventDefault()
                open(query)
              }}
              className="flex items-stretch gap-0"
            >
              <div className="relative flex flex-1 items-center">
                <Search
                  className="pointer-events-none absolute left-4 h-5 w-5 text-ink-400"
                  aria-hidden
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search for a tool…"
                  aria-label="Search for a tool"
                  className="w-full border-2 border-r-0 border-ink bg-card py-4 pl-12 pr-4 font-display text-base outline-none placeholder:text-ink-400 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                />
              </div>
              <button type="submit" className="btn btn-lg btn-primary border-l-0">
                Search
              </button>
            </form>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-400">
              <kbd className="border border-ink-200 bg-card px-1.5 py-0.5 font-mono">
                {isMac() ? '⌘K' : 'Ctrl K'}
              </kbd>
              opens global search from anywhere.
            </p>

            {liveResults.length > 0 && (
              <ul className="mt-4 space-y-2">
                {liveResults.map((result) => (
                  <li key={result.tool.id}>
                    <Link
                      to={`/tools/${result.tool.slug}`}
                      className="flex items-center justify-between gap-3 border-2 border-ink bg-card px-4 py-2.5 transition-transform hover:-translate-y-[2px] hover:shadow-brutal-sm"
                    >
                      <span className="min-w-0">
                        <span className="block font-display text-sm font-bold">
                          {result.tool.name}
                        </span>
                        <span className="block truncate text-xs text-ink-400">
                          {result.tool.description}
                        </span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-ink-400" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/tools" className="btn btn-lg btn-dark">
              Browse All Tools
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link to="/categories" className="btn btn-lg btn-default">
              Explore categories
            </Link>
          </div>

          {/* Trust row */}
          <dl className="mt-12 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: 'Files stay local',
                body: 'Supported files are processed in your browser.',
              },
              {
                icon: Zap,
                title: 'No waiting',
                body: 'Tools are instant — no queue, no upload.',
              },
              {
                icon: Lock,
                title: 'No account',
                body: 'No email, no password, no tracking wall.',
              },
            ].map((item) => (
              <div key={item.title} className="border-2 border-ink bg-card p-4">
                <item.icon className="h-5 w-5" aria-hidden />
                <dt className="mt-2 font-display text-sm font-bold">{item.title}</dt>
                <dd className="mt-1 text-xs leading-relaxed text-ink-600">{item.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ------------------------------------------------------- Popular tools */}
      <section className="section container-page">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="chip chip-coral">Popular</span>
            <h2 className="mt-3 text-balance font-display text-3xl font-bold sm:text-4xl">
              Most used tools
            </h2>
            <p className="mt-2 max-w-xl text-pretty text-ink-600">
              The twelve tools people open most often. All of them work right now, in your
              browser, for free.
            </p>
          </div>
          <Link to="/tools?sort=popular" className="btn btn-md btn-default">
            See all tools
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {popular.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      {/* --------------------------------------------------------- Categories */}
      <section className="section border-y-2 border-ink bg-card">
        <div className="container-page">
          <span className="chip chip-blue">24 categories</span>
          <h2 className="mt-3 text-balance font-display text-3xl font-bold sm:text-4xl">
            Browse by category
          </h2>
          <p className="mt-2 max-w-xl text-pretty text-ink-600">
            From images and video to developer utilities and maths — every category holds real,
            working tools.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {CATEGORIES.map((category) => (
              <CategoryCard
                key={category.id}
                category={category}
                count={counts[category.id] ?? 0}
              />
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- Featured */}
      {featured.length > 0 && (
        <section className="section container-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="chip chip-yellow">
                <Sparkles className="h-3 w-3" aria-hidden />
                Featured
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
                Hand-picked essentials
              </h2>
            </div>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((tool) => (
              <ToolCard key={tool.id} tool={tool} variant="compact" />
            ))}
          </div>
        </section>
      )}

      {/* ---------------------------------------------------------- Preview */}
      <section className="section border-t-2 border-ink bg-card">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="chip chip-ink">{TOOL_COUNT} live tools</span>
              <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
                Start exploring
              </h2>
            </div>
            <Link to="/tools" className="btn btn-md btn-dark">
              All tools
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {preview.map((tool) => (
              <ToolCard key={tool.id} tool={tool} variant="compact" />
            ))}
          </div>
        </div>
      </section>
    </>
  )
}

function isMac(): boolean {
  if (typeof navigator === 'undefined') return false
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)
}
