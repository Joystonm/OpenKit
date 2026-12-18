import clsx from 'clsx'
import type { ReactNode } from 'react'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'

/** A labelled multi-line text input. */
export function ToolTextArea({
  label,
  value,
  onChange,
  placeholder,
  rows = 10,
  hint,
  id,
}: {
  label?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  rows?: number
  hint?: string
  id?: string
}) {
  return (
    <div className="min-w-0">
      {label && (
        <label className="label" htmlFor={id}>
          {label}
        </label>
      )}
      <textarea
        id={id}
        className="textarea font-mono text-[13px]"
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A read-only output area with copy + download actions. */
export function ToolOutput({
  value,
  filename,
  mime,
  emptyMessage = 'Output appears here.',
  copyLabel = 'Copy',
  downloadLabel = 'Download',
  downloadName,
  actions,
  className,
}: {
  value: string
  filename?: string
  mime?: string
  emptyMessage?: string
  copyLabel?: string
  downloadLabel?: string
  downloadName?: string
  actions?: ReactNode
  className?: string
}) {
  const isEmpty = value.length === 0
  const resolvedDownloadName = downloadName ?? filename

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        <CopyButton value={value} label={copyLabel} size="sm" />
        {resolvedDownloadName && (
          <DownloadButton
            value={value}
            filename={resolvedDownloadName}
            mime={mime}
            label={downloadLabel}
            size="sm"
          />
        )}
      </div>
      {isEmpty ? (
        <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
          {emptyMessage}
        </div>
      ) : (
        <pre
          className={clsx(
            'output-area max-h-[560px] overflow-auto whitespace-pre-wrap break-words',
            className,
          )}
        >
          {value}
        </pre>
      )}
    </div>
  )
}

/** A labelled single-line input. */
export function ToolInput({
  label,
  value,
  onChange,
  placeholder,
  hint,
  id,
  type = 'text',
  className,
}: {
  label?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  id?: string
  type?: string
  className?: string
}) {
  return (
    <div className={clsx('min-w-0', className)}>
      {label && (
        <label className="label" htmlFor={id}>
          {label}
        </label>
      )}
      <input
        id={id}
        type={type}
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}
