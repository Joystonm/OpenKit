import { useCallback, useMemo, useState } from 'react'
import { Archive, Download, FolderOpen } from 'lucide-react'
import type JSZip from 'jszip'
import type { ToolComponentProps } from '@/types/tool'
import { FileDrop } from '@/components/tools/FileDrop'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, readFileAsArrayBuffer } from '@/utils/download'
import { buildTree, treeToText } from './lib-tree'
import { compressionMethodName, readZipDirectory } from './lib-zip'
import type { ZipEntryInfo } from './lib-zip'
import { DataTable, Field, Mono, Pill } from './w2-files-ui'

/**
 * ZIP Extractor — opens an archive in the browser, lists every entry with its
 * real sizes and extracts the entries the user selects.
 *
 * The archive is read with the File API and parsed in the tab. Nothing is
 * uploaded and nothing is executed.
 */
export default function ZipExtractorTool({ tool }: ToolComponentProps) {
  const [zip, setZip] = useState<JSZip | null>(null)
  const [entries, setEntries] = useState<ZipEntryInfo[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [fileName, setFileName] = useState('archive.zip')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  const openArchive = useCallback(async (file: File) => {
    setBusy(true)
    setError(null)
    setStatus(null)
    setSelected(new Set())

    try {
      const buffer = await readFileAsArrayBuffer(file)
      const bytes = new Uint8Array(buffer)

      const directory = readZipDirectory(bytes)
      if (!directory) {
        setZip(null)
        setEntries([])
        setError(
          'That file does not look like a ZIP archive — its central directory could not be read. It may be damaged, or it may use a format this tool does not support.',
        )
        return
      }

      const JSZipModule = (await import('jszip')).default
      const loaded = await JSZipModule.loadAsync(buffer)
      setZip(loaded)
      setEntries(directory.entries)
      setFileName(file.name)
      setStatus(
        `Opened ${file.name} — ${directory.fileCount} file${
          directory.fileCount === 1 ? '' : 's'
        } and ${directory.directoryCount} folder${directory.directoryCount === 1 ? '' : 's'}.`,
      )
    } catch (cause) {
      setZip(null)
      setEntries([])
      setError(
        cause instanceof Error
          ? `The archive could not be opened: ${cause.message}`
          : 'The archive could not be opened.',
      )
    } finally {
      setBusy(false)
    }
  }, [])

  const fileEntries = useMemo(() => entries.filter((entry) => !entry.isDirectory), [entries])

  const tree = useMemo(
    () => buildTree(entries.map((entry) => entry.name)),
    [entries],
  )

  const totalUncompressed = useMemo(
    () => fileEntries.reduce((sum, entry) => sum + entry.uncompressedSize, 0),
    [fileEntries],
  )
  const totalCompressed = useMemo(
    () => fileEntries.reduce((sum, entry) => sum + entry.compressedSize, 0),
    [fileEntries],
  )

  const toggle = (name: string) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  const downloadEntry = async (entry: ZipEntryInfo) => {
    if (!zip) return
    const object = zip.files[entry.name]
    if (!object) {
      setError(`The entry “${entry.name}” is not available in this archive.`)
      return
    }
    try {
      const blob = await object.async('blob')
      const base = entry.name.split('/').pop() || 'file'
      downloadBlob(blob, base)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? `“${entry.name}” could not be extracted: ${cause.message}`
          : `“${entry.name}” could not be extracted.`,
      )
    }
  }

  const downloadSelected = async () => {
    if (!zip || selected.size === 0) return
    setBusy(true)
    setError(null)

    try {
      const JSZipModule = (await import('jszip')).default
      const out = new JSZipModule()
      let added = 0

      for (const name of selected) {
        const object = zip.files[name]
        if (!object || object.dir) continue
        const data = await object.async('uint8array')
        out.file(name, data, { binary: true })
        added += 1
      }

      if (added === 0) {
        setError('None of the selected entries could be extracted.')
        return
      }

      const blob = await out.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      })
      downloadBlob(blob, `${fileName.replace(/\.zip$/i, '') || 'archive'}-extracted.zip`)
      setStatus(`Extracted ${added} file${added === 1 ? '' : 's'} into a new archive.`)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? `The selected files could not be extracted: ${cause.message}`
          : 'The selected files could not be extracted.',
      )
    } finally {
      setBusy(false)
    }
  }

  const ratio = totalUncompressed > 0 ? Math.round((1 - totalCompressed / totalUncompressed) * 100) : 0

  return (
    <ToolShell
      inputTitle="Archive"
      outputTitle="Contents"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <div className="flex flex-col gap-3">
          <FileDrop
            accept=".zip,application/zip"
            label="Drop a ZIP archive here"
            hint="or click to browse — the file is read in your browser"
            onFiles={(files) => {
              const file = files[0]
              if (file) void openArchive(file)
            }}
          />

          <Field
            label="Archive name"
            htmlFor="zip-extractor-name"
            hint="Used to name the archive that is written when you extract a selection."
          >
            <input
              id="zip-extractor-name"
              className="input"
              value={fileName}
              onChange={(event) => setFileName(event.target.value)}
            />
          </Field>

          {error && <ErrorState message={error} />}

          {status && (
            <p className="text-sm text-ink-600" aria-live="polite">
              {status}
            </p>
          )}
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {entries.length === 0 ? (
            <div className="flex min-h-[200px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              {tool.name} lists every entry of a ZIP archive with its real compressed size.
            </div>
          ) : (
            <>
              <StatRow>
                <StatBox label="Entries" value={entries.length} tone="blue" />
                <StatBox label="Files" value={fileEntries.length} tone="yellow" />
                <StatBox label="Unpacked" value={formatBytes(totalUncompressed)} tone="mint" />
                <StatBox
                  label="Packed"
                  value={formatBytes(totalCompressed)}
                  tone="neutral"
                  hint={totalUncompressed > 0 ? `${ratio}% smaller` : undefined}
                />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  disabled={selected.size === 0 || busy}
                  onClick={() => void downloadSelected()}
                  icon={<Download className="h-4 w-4" aria-hidden />}
                >
                  Extract {selected.size > 0 ? selected.size : ''} selected
                </Button>
                <Button
                  variant="ghost"
                  disabled={selected.size === 0}
                  onClick={() => setSelected(new Set(fileEntries.map((entry) => entry.name)))}
                >
                  Select all
                </Button>
                <Button variant="ghost" disabled={selected.size === 0} onClick={() => setSelected(new Set())}>
                  Clear selection
                </Button>
              </div>

              <DataTable
                head={['', 'Entry', 'Packed', 'Unpacked', 'Method']}
                label="Archive entries"
                className="max-h-[360px] overflow-auto"
              >
                {fileEntries.map((entry, index) => (
                  <tr key={`${entry.name}-${index}`} className="border-b border-ink-200">
                    <td className="px-2 py-1.5">
                      <input
                        type="checkbox"
                        checked={selected.has(entry.name)}
                        onChange={() => toggle(entry.name)}
                        aria-label={`Select ${entry.name}`}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <span className="flex items-center gap-2">
                        <Mono className="min-w-0 flex-1 break-all">{entry.name}</Mono>
                        <button
                          type="button"
                          className="font-display text-[10px] font-bold uppercase tracking-wide underline underline-offset-4"
                          onClick={() => void downloadEntry(entry)}
                        >
                          Save
                        </button>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-ink-600">
                      {formatBytes(entry.compressedSize)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-ink-600">
                      {formatBytes(entry.uncompressedSize)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5">
                      <Pill tone="neutral">{compressionMethodName(entry.method)}</Pill>
                    </td>
                  </tr>
                ))}
              </DataTable>

              <details className="border-2 border-ink bg-card px-3 py-2">
                <summary className="cursor-pointer font-display text-sm font-bold">
                  <FolderOpen className="mr-1 inline h-4 w-4" aria-hidden />
                  Folder structure
                </summary>
                <pre className="mt-2 overflow-auto whitespace-pre font-mono text-[12px]">
                  {treeToText(tree.root)}
                </pre>
                <p className="mt-2 text-xs text-ink-600">
                  {tree.summary.fileCount} files in {tree.summary.folderCount} folders, up to{' '}
                  {tree.summary.maxDepth} levels deep.
                </p>
              </details>

              <p className="text-xs text-ink-400">
                <Archive className="mr-1 inline h-3.5 w-3.5" aria-hidden />
                The archive is opened in this tab. Entries are never uploaded and nothing inside
                them is run.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
