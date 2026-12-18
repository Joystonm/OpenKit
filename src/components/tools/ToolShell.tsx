import clsx from 'clsx'
import type { ReactNode } from 'react'
import { Panel } from '@/components/ui/Panel'

/**
 * The standard two-column body used by every OpenKit tool page.
 *
 * On desktop the input and output sit side by side; on mobile they stack.
 * Both panels are equal height so results stay visible while editing.
 */
export function ToolShell({
  input,
  output,
  settings,
  inputTitle = 'Input',
  outputTitle = 'Output',
  inputAccent = 'yellow',
  outputAccent = 'mint',
  className,
}: {
  input: ReactNode
  output: ReactNode
  settings?: ReactNode
  inputTitle?: string
  outputTitle?: string
  inputAccent?: 'yellow' | 'blue' | 'coral' | 'mint' | 'none'
  outputAccent?: 'yellow' | 'blue' | 'coral' | 'mint' | 'none'
  className?: string
}) {
  return (
    <div className={clsx('flex flex-col gap-4', className)}>
      {settings}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel
          title={inputTitle}
          accent={inputAccent}
          className="min-w-0"
          bodyClassName="flex flex-col gap-3"
        >
          {input}
        </Panel>
        <Panel
          title={outputTitle}
          accent={outputAccent}
          className="min-w-0"
          bodyClassName="flex flex-col gap-3"
        >
          {output}
        </Panel>
      </div>
    </div>
  )
}

/** A compact metric tile used to report counts, sizes and savings. */
export function StatBox({
  label,
  value,
  tone = 'neutral',
  hint,
}: {
  label: string
  value: ReactNode
  tone?: 'neutral' | 'yellow' | 'blue' | 'coral' | 'mint'
  hint?: string
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-card',
    yellow: 'bg-accent-yellow',
    blue: 'bg-accent-blue',
    coral: 'bg-accent-coral',
    mint: 'bg-accent-mint',
  }
  return (
    <div className={clsx('border-2 border-ink px-3 py-2', tones[tone])}>
      <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
        {label}
      </div>
      <div className="mt-0.5 break-words font-display text-lg font-bold leading-tight">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-ink-600">{hint}</div>}
    </div>
  )
}

/** A row of stat tiles. */
export function StatRow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={clsx('grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4', className)}>
      {children}
    </div>
  )
}
