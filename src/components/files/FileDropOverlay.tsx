import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileUp, X } from 'lucide-react'
import clsx from 'clsx'
import { getIcon } from '@/components/icons'
import { CATEGORY_BY_ID, ACCENT_CLASSES } from '@/data/categories'
import { suggestToolsForFile, detectFileKind, FILE_KIND_LABELS } from '@/utils/fileSuggest'
import { formatBytes } from '@/utils/download'
import { useRecentFiles } from '@/hooks/useLibrary'
import { filesFromClipboard, pasteOwner } from '@/components/files/dropZones'
import type { ToolMeta } from '@/types/tool'

/**
 * Universal file drop.
 *
 * Dropping or pasting a file anywhere on the site suggests the tools that can
 * work with it. The file itself is never uploaded — only its name, size and
 * type are remembered locally, and only to show the recent-files list.
 */
export function FileDropOverlay() {
  const [isDragging, setIsDragging] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [suggestions, setSuggestions] = useState<ToolMeta[]>([])
  const dragDepth = useRef(0)
  const { record } = useRecentFiles()

  const hasFiles = useCallback((event: DragEvent) => {
    const types = event.dataTransfer?.types
    return Boolean(types && Array.from(types).includes('Files'))
  }, [])

  useEffect(() => {
    const onDragEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return
      // A tool's own drop zone handles the file itself.
      if (event.defaultPrevented) return
      event.preventDefault()
      dragDepth.current += 1
      setIsDragging(true)
    }

    const onDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return
      if (event.defaultPrevented) return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
    }

    const onDragLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return
      if (event.defaultPrevented) return
      dragDepth.current -= 1
      if (dragDepth.current <= 0) {
        dragDepth.current = 0
        setIsDragging(false)
      }
    }

    const onDrop = (event: DragEvent) => {
      dragDepth.current = 0
      setIsDragging(false)
      // The tool's own drop zone already consumed this file.
      if (event.defaultPrevented) return
      const dropped = event.dataTransfer?.files
      if (!dropped || dropped.length === 0) return
      event.preventDefault()
      const first = dropped[0]
      setFile(first)
      setSuggestions(suggestToolsForFile(first))
      record(first)
    }

    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)

    // A pasted file gets the same treatment as a dropped one, but only when
    // no tool on the page has asked for it — a tool's own drop zone always
    // wins.
    const onPaste = (event: ClipboardEvent) => {
      const owner = pasteOwner()
      if (owner === null || owner.kind !== 'overlay') return
      const files = filesFromClipboard(event.clipboardData)
      if (files.length === 0) return
      event.preventDefault()
      const first = files[0]
      setFile(first)
      setSuggestions(suggestToolsForFile(first))
      record(first)
    }

    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('paste', onPaste)
    }
  }, [hasFiles, record])

  return (
    <>
      {isDragging && (
        <div className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center border-4 border-dashed border-ink bg-paper/95 p-6">
          <div className="max-w-md text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center border-2 border-ink bg-accent-yellow shadow-brutal">
              <FileUp className="h-8 w-8" aria-hidden />
            </div>
            <p className="mt-6 font-display text-2xl font-bold">Drop it anywhere</p>
            <p className="mt-2 text-sm text-ink-600">
              We&rsquo;ll suggest the right tools for this file. It never leaves your device.
            </p>
          </div>
        </div>
      )}

      {file && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Suggested tools"
        >
          <button
            type="button"
            className="absolute inset-0 cursor-default bg-ink/60"
            aria-label="Close"
            onClick={() => setFile(null)}
          />
          <div className="relative w-full max-w-xl animate-pop-in border-2 border-ink bg-card p-5 shadow-brutal-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <span className="chip chip-mint">{FILE_KIND_LABELS[detectFileKind(file)]} file</span>
                <h2 className="mt-2 truncate font-display text-lg font-bold">{file.name}</h2>
                <p className="text-xs text-ink-400">{formatBytes(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => setFile(null)}
                className="icon-btn shrink-0 bg-paper"
                aria-label="Close"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <p className="mt-5 font-display text-xs font-bold uppercase tracking-wider text-ink-400">
              Tools that work with this file
            </p>

            {suggestions.length === 0 ? (
              <p className="mt-3 border-2 border-ink bg-paper p-4 text-sm text-ink-600">
                We don&rsquo;t have a dedicated tool for this file type yet. Browse the full
                catalogue to find something that fits.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {suggestions.map((tool) => {
                  const category = CATEGORY_BY_ID[tool.categoryId]
                  const accent = ACCENT_CLASSES[category?.accent ?? 'yellow']
                  const Icon = getIcon(tool.icon)
                  return (
                    <li key={tool.id}>
                      <Link
                        to={`/tools/${tool.slug}`}
                        onClick={() => setFile(null)}
                        className={clsx(
                          'flex items-center gap-3 border-2 border-ink bg-card p-3 transition-transform hover:-translate-y-[2px] hover:shadow-brutal-sm',
                        )}
                      >
                        <span
                          className={clsx(
                            'flex h-9 w-9 shrink-0 items-center justify-center border-2 border-ink',
                            accent.bg,
                          )}
                        >
                          <Icon className="h-4 w-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-display text-sm font-bold">{tool.name}</span>
                          <span className="block truncate text-xs text-ink-400">
                            {tool.description}
                          </span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/tools" onClick={() => setFile(null)} className="btn btn-md btn-default">
                Browse all tools
              </Link>
              <button type="button" onClick={() => setFile(null)} className="btn btn-md btn-ghost">
                Close
              </button>
            </div>

            <p className="mt-4 text-xs text-ink-400">
              The file was read locally in your browser. Nothing was uploaded.
            </p>
          </div>
        </div>
      )}
    </>
  )
}
