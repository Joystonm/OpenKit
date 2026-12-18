import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { ArrowRight, Star } from 'lucide-react'
import { getIcon } from '@/components/icons'
import { CATEGORY_BY_ID, ACCENT_CLASSES } from '@/data/categories'
import { prefetchTool } from '@/tools/lazyTool'
import type { ToolMeta } from '@/types/tool'
import { useFavorites } from '@/hooks/useLibrary'

interface ToolCardProps {
  tool: ToolMeta
  variant?: 'default' | 'compact' | 'row'
  className?: string
}

/**
 * The standard catalogue card. Every card links to a working tool route —
 * there are no dead cards anywhere in OpenKit.
 */
export function ToolCard({ tool, variant = 'default', className }: ToolCardProps) {
  const Icon = getIcon(tool.icon)
  const category = CATEGORY_BY_ID[tool.categoryId]
  const accent = ACCENT_CLASSES[category?.accent ?? 'yellow']
  const { isFavorite, toggle } = useFavorites()
  const favorite = isFavorite(tool.id)

  const prefetch = { onMouseEnter: () => prefetchTool(tool), onFocus: () => prefetchTool(tool) }

  if (variant === 'row') {
    return (
      <div
        className={clsx(
          'group flex items-center gap-3 border-2 border-ink bg-card px-3 py-2.5 transition-transform hover:translate-x-[2px] hover:shadow-brutal-sm',
          className,
        )}
      >
        <span
          className={clsx(
            'flex h-9 w-9 shrink-0 items-center justify-center border-2 border-ink',
            accent.bg,
          )}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <Link
            to={`/tools/${tool.slug}`}
            {...prefetch}
            className="block truncate font-display text-sm font-bold hover:underline"
          >
            {tool.name}
          </Link>
          <p className="truncate text-xs text-ink-400">{tool.description}</p>
        </div>
        <Link
          to={`/tools/${tool.slug}`}
          {...prefetch}
          aria-label={`Open ${tool.name}`}
          className="shrink-0 text-ink-400 transition-colors group-hover:text-ink"
        >
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    )
  }

  return (
    <div
      className={clsx(
        'group relative flex flex-col border-2 border-ink bg-card p-4 transition-transform duration-100 hover:-translate-y-[3px] hover:shadow-brutal',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={clsx(
            'flex h-11 w-11 shrink-0 items-center justify-center border-2 border-ink',
            accent.bg,
          )}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 pr-7">
          <h3 className="font-display text-[15px] font-bold leading-tight">
            <Link
              to={`/tools/${tool.slug}`}
              {...prefetch}
              className="after:absolute after:inset-0"
            >
              {tool.name}
            </Link>
          </h3>
          {category && (
            <span className={clsx('chip mt-1.5', accent.bg)}>{category.name}</span>
          )}
        </div>
      </div>

      <p
        className={clsx(
          'mt-3 text-[13px] leading-relaxed text-ink-600',
          variant === 'compact' ? 'line-clamp-2' : 'line-clamp-3',
        )}
      >
        {tool.description}
      </p>

      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wide text-ink-400 transition-colors group-hover:text-ink">
          Open
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            toggle(tool.id)
          }}
          aria-label={favorite ? `Remove ${tool.name} from favourites` : `Add ${tool.name} to favourites`}
          aria-pressed={favorite}
          className={clsx(
            'relative z-10 flex h-7 w-7 items-center justify-center border-2 border-ink transition-colors',
            favorite ? 'bg-accent-yellow' : 'bg-card hover:bg-accent-yellow',
          )}
        >
          <Star
            className={clsx('h-3.5 w-3.5', favorite && 'fill-ink')}
            aria-hidden
          />
        </button>
      </div>
    </div>
  )
}

interface ToolListItemProps {
  tool: ToolMeta
  className?: string
}

/** A denser list row used on the All Tools page. */
export function ToolListItem({ tool, className }: ToolListItemProps) {
  const Icon = getIcon(tool.icon)
  const category = CATEGORY_BY_ID[tool.categoryId]
  const accent = ACCENT_CLASSES[category?.accent ?? 'yellow']

  return (
    <Link
      to={`/tools/${tool.slug}`}
      onMouseEnter={() => prefetchTool(tool)}
      onFocus={() => prefetchTool(tool)}
      className={clsx(
        'group flex items-center gap-3 border-2 border-ink bg-card p-3 transition-transform hover:-translate-y-[2px] hover:shadow-brutal-sm',
        className,
      )}
    >
      <span
        className={clsx(
          'flex h-10 w-10 shrink-0 items-center justify-center border-2 border-ink',
          accent.bg,
        )}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-sm font-bold leading-tight">{tool.name}</h3>
        <p className="mt-0.5 line-clamp-1 text-xs text-ink-400">{tool.description}</p>
      </div>
      {category && <span className={clsx('chip hidden sm:inline-flex', accent.bg)}>{category.name}</span>}
      <ArrowRight
        className="h-4 w-4 shrink-0 text-ink-400 transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
        aria-hidden
      />
    </Link>
  )
}
