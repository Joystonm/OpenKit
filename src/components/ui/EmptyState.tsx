import clsx from 'clsx'
import type { ReactNode } from 'react'
import { AlertTriangle, Inbox } from 'lucide-react'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={clsx(
        'flex flex-col items-center justify-center gap-3 border-2 border-dashed border-ink-200 bg-card px-6 py-12 text-center',
        className,
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center border-2 border-ink bg-accent-yellow shadow-brutal-sm">
        {icon ?? <Inbox className="h-6 w-6" aria-hidden />}
      </div>
      <h3 className="font-display text-lg font-bold">{title}</h3>
      {description && <p className="max-w-md text-sm text-ink-600">{description}</p>}
      {action}
    </div>
  )
}

interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
  className?: string
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={clsx(
        'flex items-start gap-3 border-2 border-ink bg-accent-coral/30 px-4 py-3',
        className,
      )}
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-sm font-bold">{title}</h3>
        <p className="mt-1 break-words text-sm text-ink-700">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 font-display text-xs font-bold uppercase tracking-wide underline underline-offset-4"
          >
            Try again
          </button>
        )}
      </div>
    </div>
  )
}
