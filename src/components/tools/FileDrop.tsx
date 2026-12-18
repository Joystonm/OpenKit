import clsx from 'clsx'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { FileUp, Upload } from 'lucide-react'
import { filesFromClipboard, pasteOwner, registerDropZone } from '@/components/files/dropZones'

export interface FileDropProps {
  onFiles: (files: File[]) => void
  /** `accept` attribute for the file picker, e.g. `image/*,.pdf`. */
  accept?: string
  multiple?: boolean
  label?: string
  hint?: string
  disabled?: boolean
  className?: string
  /** Rendered instead of the default label/hint (e.g. a live preview). */
  children?: React.ReactNode
}

/**
 * A drag-and-drop, paste and browse file input.
 *
 * Files are handed to the caller as `File` objects and are never uploaded —
 * reading happens in the browser.
 */
export function FileDrop({
  onFiles,
  accept,
  multiple = false,
  label = 'Drop a file here',
  hint = 'or click to browse',
  disabled = false,
  className,
  children,
}: FileDropProps) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const zoneRef = useRef<HTMLDivElement>(null)
  const dragDepth = useRef(0)
  const inputId = useId()

  // The paste listener is registered once and reads the current handler
  // through a ref, so a caller that passes a new function every render does
  // not churn the listener.
  const onFilesRef = useRef(onFiles)
  const disabledRef = useRef(disabled)
  onFilesRef.current = onFiles
  disabledRef.current = disabled

  const emit = useCallback(
    (list: FileList | null) => {
      if (!list || list.length === 0) return
      const files = Array.from(list)
      onFiles(multiple ? files : files.slice(0, 1))
    },
    [multiple, onFiles],
  )

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      dragDepth.current = 0
      setDragging(false)
      if (disabled) return
      emit(event.dataTransfer.files)
    },
    [disabled, emit],
  )

  // Pasting a file from the clipboard works the same way as dropping one.
  useEffect(() => {
    const zone = zoneRef.current
    if (!zone) return

    const unregister = registerDropZone(zone)

    const handlePaste = (event: ClipboardEvent) => {
      const files = filesFromClipboard(event.clipboardData)
      // A clipboard with only text is none of our business.
      if (files.length === 0) return

      // Only the zone the paste was aimed at takes it.
      const owner = pasteOwner()
      if (owner === null || owner.kind !== 'zone' || owner.zone !== zone) return

      // A disabled zone swallows the paste the way it swallows a drop, so
      // the site-wide overlay does not offer to suggest tools instead.
      event.preventDefault()
      if (disabledRef.current) return

      onFilesRef.current(multiple ? files : files.slice(0, 1))
    }

    window.addEventListener('paste', handlePaste)
    return () => {
      window.removeEventListener('paste', handlePaste)
      unregister()
    }
  }, [multiple])

  return (
    <div
      ref={zoneRef}
      onDragEnter={(e) => {
        e.preventDefault()
        dragDepth.current += 1
        if (!disabled) setDragging(true)
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        e.preventDefault()
        dragDepth.current -= 1
        if (dragDepth.current <= 0) setDragging(false)
      }}
      onDrop={handleDrop}
      className={clsx(
        'relative flex min-h-[160px] w-full flex-col items-center justify-center gap-3 border-2 border-dashed border-ink bg-card px-6 py-8 text-center transition-colors',
        dragging && 'border-solid bg-accent-yellow',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          emit(e.target.files)
          // Reset so the same file can be selected again.
          e.target.value = ''
        }}
      />

      {children ?? (
        <>
          <div
            className={clsx(
              'flex h-12 w-12 items-center justify-center border-2 border-ink shadow-brutal-sm',
              dragging ? 'bg-accent-mint' : 'bg-accent-yellow',
            )}
          >
            {dragging ? (
              <FileUp className="h-6 w-6" aria-hidden />
            ) : (
              <Upload className="h-6 w-6" aria-hidden />
            )}
          </div>
          <div>
            <p className="font-display text-base font-bold">{label}</p>
            <p className="mt-1 text-xs text-ink-400">{hint}</p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="btn btn-md btn-default"
          >
            Browse files
          </button>
        </>
      )}

      {children && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="btn btn-md btn-default"
        >
          Browse files
        </button>
      )}

      {!disabled && (
        <p className="text-[11px] text-ink-400">
          You can also paste a file from the clipboard.
        </p>
      )}
    </div>
  )
}
