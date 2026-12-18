import clsx from 'clsx'

/**
 * A character-limit meter used by the counters, bio generator and thread
 * splitter. Shows the raw count, the limit and an explicit over/under
 * statement so the status is never communicated by colour alone.
 */
export function LimitMeter({
  label,
  value,
  limit,
  unit = 'characters',
  className,
}: {
  label: string
  value: number
  limit: number
  unit?: string
  className?: string
}) {
  const over = value - limit
  const remaining = limit - value
  const ratio = limit > 0 ? value / limit : 0
  const width = Math.min(100, Math.max(0, ratio * 100))
  const isOver = over > 0

  return (
    <div className={clsx('min-w-0', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
          {label}
        </span>
        <span className="font-mono text-xs font-bold">
          {value.toLocaleString()} / {limit.toLocaleString()} {unit}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`${label}: ${value} of ${limit} ${unit}`}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={value}
        className="mt-1 h-3 w-full border-2 border-ink bg-card"
      >
        <div
          className={clsx('h-full', isOver ? 'bg-accent-coral' : 'bg-accent-mint')}
          style={{ width: `${width}%` }}
        />
      </div>
      <p className={clsx('mt-1 text-[11px] font-medium', isOver ? 'text-ink' : 'text-ink-600')}>
        {isOver ? (
          <>
            <span className="font-bold">Over the limit by {over.toLocaleString()}</span> {unit}
          </>
        ) : (
          <>
            <span className="font-bold">{remaining.toLocaleString()}</span> {unit} left
          </>
        )}
      </p>
    </div>
  )
}

/** A small labelled badge. */
export function Tag({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode
  tone?: 'neutral' | 'yellow' | 'blue' | 'coral' | 'mint'
  className?: string
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-card',
    yellow: 'bg-accent-yellow',
    blue: 'bg-accent-blue',
    coral: 'bg-accent-coral',
    mint: 'bg-accent-mint',
  }
  return (
    <span
      className={clsx(
        'inline-flex items-center border-2 border-ink px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** A section heading used inside the output panel. */
export function OutputHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
      {children}
    </h3>
  )
}
