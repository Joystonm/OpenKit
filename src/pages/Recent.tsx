import { Link } from 'react-router-dom'
import { ArrowRight, Clock, FileText, History, Trash2 } from 'lucide-react'
import { useSeo } from '@/hooks/useSeo'
import { ToolCard } from '@/components/tools/ToolCard'
import { CATEGORY_BY_ID } from '@/data/categories'
import { useRecentTools, useRecentCategories, useRecentFiles } from '@/hooks/useLibrary'
import { formatBytes } from '@/utils/download'

export default function RecentPage() {
  const recent = useRecentTools()
  const categories = useRecentCategories()
  const files = useRecentFiles()

  useSeo({
    title: 'Recently used',
    description:
      'The OpenKit tools, categories and files you used recently — stored locally in your browser.',
    path: '/recent',
    noindex: true,
  })

  const recentCategories = categories.ids
    .map((id) => CATEGORY_BY_ID[id])
    .filter((category): category is NonNullable<typeof category> => Boolean(category))

  return (
    <div className="container-page section">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="chip chip-blue">
            <History className="h-3 w-3" aria-hidden />
            On this device
          </span>
          <h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">Recently used</h1>
          <p className="mt-3 max-w-2xl text-pretty text-ink-600">
            A local history of what you&rsquo;ve opened. Only names and metadata are kept — never
            file contents.
          </p>
        </div>
      </header>

      <div className="mt-10 space-y-12">
        <section>
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold">Tools</h2>
            {recent.count > 0 && (
              <button
                type="button"
                onClick={recent.clear}
                className="btn btn-sm btn-default"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                Clear
              </button>
            )}
          </div>

          {recent.tools.length === 0 ? (
            <div className="mt-4 border-2 border-ink bg-card p-8 text-center">
              <p className="text-sm text-ink-600">
                No tools used yet.{' '}
                <Link to="/tools" className="underline underline-offset-2">
                  Open the catalogue
                </Link>{' '}
                and your history will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {recent.tools.map((tool) => (
                <ToolCard key={tool.id} tool={tool} variant="compact" />
              ))}
            </div>
          )}
        </section>

        {recentCategories.length > 0 && (
          <section>
            <h2 className="font-display text-2xl font-bold">Categories</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {recentCategories.map((category) => (
                <Link
                  key={category.id}
                  to={`/categories/${category.slug}`}
                  className="chip bg-card hover:bg-accent-yellow"
                >
                  {category.name}
                </Link>
              ))}
            </div>
          </section>
        )}

        <section>
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold">Files</h2>
            {files.files.length > 0 && (
              <button type="button" onClick={files.clear} className="btn btn-sm btn-default">
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                Clear
              </button>
            )}
          </div>

          {files.files.length === 0 ? (
            <p className="mt-4 border-2 border-ink bg-card p-6 text-sm text-ink-600">
              No files opened yet. Drop a file anywhere on the site and it will show up here — by
              name only.
            </p>
          ) : (
            <ul className="mt-4 divide-y-2 divide-ink border-2 border-ink bg-card">
              {files.files.map((file) => (
                <li key={file.name} className="flex items-center gap-3 p-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-ink bg-accent-blue">
                    <FileText className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-sm font-bold">
                      {file.name}
                    </span>
                    <span className="block text-xs text-ink-400">
                      {formatBytes(file.size)} · {file.type || 'unknown type'}
                    </span>
                  </span>
                  <span className="hidden shrink-0 text-xs text-ink-400 sm:inline">
                    <Clock className="mr-1 inline h-3 w-3" aria-hidden />
                    {new Date(file.at).toLocaleDateString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => files.remove(file.name)}
                    className="icon-btn bg-paper"
                    aria-label={`Remove ${file.name} from history`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-ink-400">
            Only the name, size and type of each file is remembered. File contents are never stored.
          </p>
        </section>

        <Link to="/tools" className="btn btn-md btn-primary">
          Find another tool
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  )
}
