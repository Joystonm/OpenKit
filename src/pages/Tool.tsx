import { Suspense, useEffect, useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ChevronRight, Cpu, HardDrive, ShieldCheck, Star } from 'lucide-react'
import clsx from 'clsx'
import { absolute, useSeo } from '@/hooks/useSeo'
import { getIcon } from '@/components/icons'
import { CATEGORY_BY_ID, ACCENT_CLASSES } from '@/data/categories'
import { LIVE_TOOLS, TOOLS_BY_SLUG } from '@/tools/registry'
import { lazyTool } from '@/tools/lazyTool'
import { ToolCard } from '@/components/tools/ToolCard'
import { ToolErrorBoundary } from '@/components/tools/ToolErrorBoundary'
import { useFavorites, useRecentTools } from '@/hooks/useLibrary'
import NotFoundPage from './NotFound'

export default function ToolPage() {
  const { slug = '' } = useParams()
  const [searchParams] = useSearchParams()
  const tool = TOOLS_BY_SLUG[slug]
  const { isFavorite, toggle } = useFavorites()
  const { record } = useRecentTools()

  useEffect(() => {
    if (!tool) return
    record(tool.id)
  }, [tool, record])

  // Load the tool implementation on demand so the initial bundle stays small.
  const LazyTool = tool ? lazyTool(tool.load) : null

  const category = tool ? CATEGORY_BY_ID[tool.categoryId] : undefined

  const related = useMemo(() => {
    if (!tool) return []
    const sameCategory = LIVE_TOOLS.filter(
      (item) => item.id !== tool.id && item.categoryId === tool.categoryId,
    )
    const sameKeywords = LIVE_TOOLS.filter(
      (item) =>
        item.id !== tool.id &&
        item.categoryId !== tool.categoryId &&
        item.keywords.some((keyword) => tool.keywords.includes(keyword)),
    )
    return [...sameCategory, ...sameKeywords].slice(0, 8)
  }, [tool])

  useSeo({
    title: tool ? tool.name : 'Tool not found',
    description: tool
      ? `${tool.description} Free, no signup, and — where possible — processed entirely in your browser.`
      : 'This tool does not exist.',
    path: `/tools/${slug}`,
    type: 'article',
    noindex: !tool,
    jsonLd: tool
      ? {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: tool.name,
          description: tool.description,
          applicationCategory: category?.name ?? 'UtilitiesApplication',
          operatingSystem: 'Any',
          url: absolute(`/tools/${tool.slug}`),
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          featureList: tool.keywords,
        }
      : undefined,
  })

  if (!tool) return <NotFoundPage />

  const Icon = getIcon(tool.icon)
  const accent = ACCENT_CLASSES[category?.accent ?? 'yellow']
  const favorite = isFavorite(tool.id)

  return (
    <div className="container-page py-8 sm:py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-ink-400">
        <Link to="/" className="hover:underline">
          Home
        </Link>
        <ChevronRight className="h-4 w-4" aria-hidden />
        <Link to="/tools" className="hover:underline">
          All Tools
        </Link>
        {category && (
          <>
            <ChevronRight className="h-4 w-4" aria-hidden />
            <Link to={`/categories/${category.slug}`} className="hover:underline">
              {category.name}
            </Link>
          </>
        )}
        <ChevronRight className="h-4 w-4" aria-hidden />
        <span className="font-display font-bold text-ink">{tool.name}</span>
      </nav>

      {/* Header */}
      <header className="mt-6 flex flex-wrap items-start justify-between gap-5">
        <div className="flex min-w-0 items-start gap-4">
          <span
            className={clsx(
              'flex h-14 w-14 shrink-0 items-center justify-center border-2 border-ink shadow-brutal',
              accent.bg,
            )}
          >
            <Icon className="h-7 w-7" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-balance font-display text-3xl font-bold sm:text-4xl">
              {tool.name}
            </h1>
            <p className="mt-2 max-w-2xl text-pretty text-ink-600">{tool.description}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => toggle(tool.id)}
          aria-pressed={favorite}
          className={clsx(
            'btn btn-md',
            favorite ? 'btn-primary' : 'btn-default',
          )}
        >
          <Star className={clsx('h-4 w-4', favorite && 'fill-ink')} aria-hidden />
          {favorite ? 'Saved' : 'Save'}
        </button>
      </header>

      {/* Privacy notice */}
      <p className="mt-6 inline-flex flex-wrap items-center gap-2 border-2 border-ink bg-accent-mint px-3 py-2 text-sm font-medium">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
        {tool.processing === 'local'
          ? 'Your files stay on your device. OpenKit processes supported files locally in your browser.'
          : 'This tool needs a server to finish the job. Anything you upload is processed securely and discarded afterwards.'}
      </p>

      {/* The tool itself — the interface is the focus */}
      <section className="mt-8">
        <ToolErrorBoundary toolName={tool.name}>
          <Suspense fallback={<ToolSkeleton />}>
            {LazyTool ? (
              // The key gives every tool its own instance. Several catalogue
              // entries share one implementation file, and those set their
              // initial state from the tool — a converter that starts on the
              // format of the tool you just left would be wrong.
              <LazyTool key={tool.id} tool={tool} params={searchParams} />
            ) : (
              <ToolSkeleton />
            )}
          </Suspense>
        </ToolErrorBoundary>
      </section>

      {/* How it works */}
      <section className="mt-10 grid gap-4 border-2 border-ink bg-card p-5 sm:grid-cols-2">
        <div className="flex items-start gap-3">
          <HardDrive className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <h2 className="font-display text-sm font-bold uppercase tracking-wider">
              {tool.processing === 'local' ? 'Runs on your device' : 'Uses a server'}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">
              {tool.processing === 'local'
                ? 'The work happens inside your browser using built-in web APIs. Your file is never uploaded.'
                : 'Some operations need server-side processing. Files are handled over an encrypted connection and are not kept.'}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Cpu className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <h2 className="font-display text-sm font-bold uppercase tracking-wider">No account</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">
              Nothing here needs a sign-in, an email address, or a subscription. Use it as often
              as you like.
            </p>
          </div>
        </div>
      </section>

      {/* Related tools */}
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-2xl font-bold">Related tools</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ToolCard key={item.id} tool={item} variant="compact" />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function ToolSkeleton() {
  return (
    <div className="animate-pulse" role="status" aria-live="polite">
      <span className="sr-only">Loading tool…</span>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-72 border-2 border-ink bg-ink-200" />
        <div className="h-72 border-2 border-ink bg-ink-200" />
      </div>
    </div>
  )
}
