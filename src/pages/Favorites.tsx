import { Link } from 'react-router-dom'
import { ArrowRight, Star } from 'lucide-react'
import { useSeo } from '@/hooks/useSeo'
import { ToolCard } from '@/components/tools/ToolCard'
import { useFavorites } from '@/hooks/useLibrary'

export default function FavoritesPage() {
  const { tools, clear, count } = useFavorites()

  useSeo({
    title: 'Favorites',
    description:
      'Your saved OpenKit tools. Favourites are stored in this browser only — no account, nothing synced, nothing uploaded.',
    path: '/favorites',
    noindex: true,
  })

  return (
    <div className="container-page section">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="chip chip-yellow">
            <Star className="h-3 w-3" aria-hidden />
            {count} saved
          </span>
          <h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">Favorites</h1>
          <p className="mt-3 max-w-2xl text-pretty text-ink-600">
            Saved in this browser&rsquo;s local storage. No account, no sync, and your list never
            leaves your device.
          </p>
        </div>
        {count > 0 && (
          <button type="button" onClick={clear} className="btn btn-md btn-danger">
            Clear all
          </button>
        )}
      </header>

      {tools.length === 0 ? (
        <div className="mt-10 border-2 border-ink bg-card p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center border-2 border-ink bg-accent-yellow">
            <Star className="h-6 w-6" aria-hidden />
          </div>
          <h2 className="mt-5 font-display text-xl font-bold">Nothing saved yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-600">
            Tap the star on any tool to keep it here for quick access.
          </p>
          <Link to="/tools" className="btn btn-md btn-primary mt-6">
            Browse all tools
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      )}
    </div>
  )
}
