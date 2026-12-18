/** A small skeleton shown while a route chunk loads. */
export function PageLoader() {
  return (
    <div className="container-page py-20" role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="h-10 w-2/3 animate-pulse border-2 border-ink bg-ink-200" />
        <div className="h-4 w-full animate-pulse border-2 border-ink bg-ink-200" />
        <div className="h-4 w-4/5 animate-pulse border-2 border-ink bg-ink-200" />
        <div className="grid gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-32 animate-pulse border-2 border-ink bg-ink-200" />
          ))}
        </div>
      </div>
    </div>
  )
}
