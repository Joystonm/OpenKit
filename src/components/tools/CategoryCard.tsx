import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { getIcon } from '@/components/icons'
import { ACCENT_CLASSES } from '@/data/categories'
import type { Category } from '@/types/tool'

interface CategoryCardProps {
  category: Category
  count: number
  className?: string
}

export function CategoryCard({ category, count, className }: CategoryCardProps) {
  const Icon = getIcon(category.icon)
  const accent = ACCENT_CLASSES[category.accent]

  return (
    <Link
      to={`/categories/${category.slug}`}
      className={clsx(
        'group relative flex flex-col justify-between gap-4 border-2 border-ink p-4 transition-transform duration-100 hover:-translate-y-[3px] hover:shadow-brutal',
        accent.bg,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-11 w-11 items-center justify-center border-2 border-ink bg-card">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <ArrowUpRight
          className="h-5 w-5 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
          aria-hidden
        />
      </div>

      <div>
        <h3 className="font-display text-base font-bold leading-tight">{category.name}</h3>
        <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-ink-700">
          {category.description}
        </p>
        <p className="mt-2 font-display text-xs font-bold uppercase tracking-wider">
          {count} tool{count === 1 ? '' : 's'}
        </p>
      </div>
    </Link>
  )
}
