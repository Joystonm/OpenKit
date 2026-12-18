import { useCallback, useState } from 'react'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { readFileAsText } from '@/utils/download'

/**
 * Holds a text buffer that can be pasted into or loaded from a file.
 */
export function useTextFile() {
  const [fileName, setFileName] = useState('')
  const [fileSize, setFileSize] = useState(0)
  const [lastModified, setLastModified] = useState<Date | null>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const loadFile = useCallback(async (nextFile: File) => {
    setLoading(true)
    try {
      const content = await readFileAsText(nextFile)
      setFileName(nextFile.name)
      setFileSize(nextFile.size)
      setLastModified(nextFile.lastModified ? new Date(nextFile.lastModified) : null)
      setText(content)
      setError(null)
    } catch (caught) {
      setError(
        caught instanceof Error
          ? `Could not read "${nextFile.name}": ${caught.message}`
          : `Could not read "${nextFile.name}".`,
      )
    } finally {
      setLoading(false)
    }
  }, [])

  const reset = useCallback(() => {
    setFileName('')
    setFileSize(0)
    setLastModified(null)
    setText('')
    setError(null)
    setLoading(false)
  }, [])

  /** Record a file's details without reading it (used by binary formats). */
  const noteFile = useCallback((file: File) => {
    setFileName(file.name)
    setFileSize(file.size)
    setLastModified(file.lastModified ? new Date(file.lastModified) : null)
  }, [])

  return {
    fileName,
    fileSize,
    lastModified,
    text,
    setText,
    error,
    loading,
    loadFile,
    noteFile,
    reset,
  }
}

/** A drop target for plain-text documents. */
export function TextFileDrop({
  onFile,
  loading,
  accept = '.txt,.md,.markdown,.csv,.json,.html,.htm,.docx,text/plain',
  label = 'Drop a file here',
  hint = 'or click to browse',
  multiple = false,
  onFiles,
}: {
  onFile?: (file: File) => void
  onFiles?: (files: File[]) => void
  loading?: boolean
  accept?: string
  label?: string
  hint?: string
  multiple?: boolean
}) {
  return (
    <FileDrop
      accept={accept}
      multiple={multiple}
      disabled={loading}
      label={label}
      hint={loading ? 'Reading file…' : hint}
      onFiles={(files) => {
        if (onFiles) {
          onFiles(files)
          return
        }
        const file = files[0]
        if (file && onFile) onFile(file)
      }}
    />
  )
}

/** A labelled `<select>` used for the option rows in the document tools. */
export function OptionSelect({
  id,
  label,
  value,
  onChange,
  options,
  hint,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled checkbox used for the option toggles. */
export function Toggle({
  id,
  label,
  checked,
  onChange,
  hint,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <label className="flex cursor-pointer items-center gap-2 text-sm" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="h-4 w-4 shrink-0 accent-ink"
        />
        <span>{label}</span>
      </label>
      {hint && <p className="hint mt-0.5 pl-6">{hint}</p>}
    </div>
  )
}

/** A reset button that clears the current file or buffer. */
export function ResetButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" onClick={onClick}>
      Reset
    </Button>
  )
}

/** Shows a read error in a consistent way. */
export function TextError({ error }: { error: string | null }) {
  if (!error) return null
  return <ErrorState title="Could not read that file" message={error} />
}
