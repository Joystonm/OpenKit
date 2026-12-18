import clsx from 'clsx'
import type { ReactNode } from 'react'

interface PanelProps {
  title?: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  /** Adds a coloured accent bar along the top edge. */
  accent?: 'yellow' | 'blue' | 'coral' | 'mint' | 'none'
}

const ACCENT_BAR: Record<string, string> = {
  yellow: 'bg-accent-yellow',
  blue: 'bg-accent-blue',
  coral: 'bg-accent-coral',
  mint: 'bg-accent-mint',
  none: 'bg-transparent',
}

export function Panel({
  title,
  subtitle,
  actions,
  children,
  className,
  bodyClassName,
  accent = 'none',
}: PanelProps) {
  return (
    <section className={clsx('card flex flex-col overflow-hidden', className)}>
      {accent !== 'none' && <div className={clsx('h-2 w-full shrink-0', ACCENT_BAR[accent])} />}
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink px-4 py-3">
          <div className="min-w-0">
            {title && <h2 className="truncate font-display text-base font-bold">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-ink-400">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={clsx('flex-1 p-4', bodyClassName)}>{children}</div>
    </section>
  )
}
