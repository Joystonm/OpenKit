import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { LOGO_MARK_PATH } from './logo-mark'

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={clsx(
        'flex h-9 w-9 items-center justify-center border-2 border-ink bg-accent-yellow shadow-brutal-sm',
        className,
      )}
      aria-hidden
    >
      {/* A solid "K": one filled shape, so it stays legible at favicon size
          and never thins out the way an outline does. The viewBox crops to
          the letter — the path itself is inset for the favicon's frame. */}
      <svg viewBox="3 3 18 18" className="h-6 w-6" fill="#171717">
        <path d={LOGO_MARK_PATH} />
      </svg>
    </span>
  )
}

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <Link
      to="/"
      className={clsx('group inline-flex items-center gap-2.5', className)}
      aria-label="OpenKit home"
    >
      <LogoMark className="transition-transform group-hover:-translate-y-[2px]" />
      {!compact && (
        <span className="font-display text-xl font-bold tracking-tight">OpenKit</span>
      )}
    </Link>
  )
}
