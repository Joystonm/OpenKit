import { useMemo, useState } from 'react'
import { FileArchive, Trash2 } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { FileDrop } from '@/components/tools/FileDrop'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, readFileAsArrayBuffer, safeFilename } from '@/utils/download'
import { buildZip } from './lib-zip'
import { DataTable, Field, Mono } from './w2-files-ui'

/**
 * ZIP Creator — packs several local files into a real ZIP archive.
 *
 * Everything happens in the browser: the files are read with the File API,
 * deflated by JSZip and handed back as a Blob for download. Nothing is
 * uploaded.
 */
export default function ZipCreatorTool({ tool }: ToolComponentProps) {
  const [files, setFiles] = useState<File[]>([])
  const [archiveName, setArchiveName] = useState('archive.zip')
  const [level, setLevel] = useState(6)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const totalBytes = useMemo(
    () => files.reduce((sum, file) => sum + file.size, 0),
    [files],
  )

  const removeFile = (index: number) => {
    setFiles((current) => current.filter((_, i) => i !== index))
    setBlob(null)
  }

  const clearAll = () => {
    setFiles([])
    setBlob(null)
    setError(null)
  }

  const createZip = async () => {
    if (files.length === 0) {
      setError('Add at least one file before building the archive.')
      return
    }

    setBusy(true)
    setError(null)

    try {
      const inputs = await Promise.all(
        files.map(async (file) => ({
          path: file.webkitRelativePath || file.name,
          data: new Uint8Array(await readFileAsArrayBuffer(file)),
          date: file.lastModified ? new Date(file.lastModified) : undefined,
        })),
      )

      const archive = await buildZip(inputs, { level })
      setBlob(archive)
    } catch (cause) {
      setBlob(null)
      setError(
        cause instanceof Error
          ? `The archive could not be built: ${cause.message}`
          : 'The archive could not be built.',
      )
    } finally {
      setBusy(false)
    }
  }

  const downloadName = safeFilename(archiveName.trim() || 'archive.zip', 'archive.zip')

  return (
    <ToolShell
      inputTitle="Files to pack"
      outputTitle="Archive"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <FileDrop
            multiple
            onFiles={(incoming) => {
              setFiles((current) => {
                const existing = new Set(current.map((file) => `${file.name}:${file.size}`))
                const additions = incoming.filter(
                  (file) => !existing.has(`${file.name}:${file.size}`),
                )
                return [...current, ...additions]
              })
              setBlob(null)
            }}
            label="Drop files to compress"
            hint="or click to browse — several files at once"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              icon={<FileArchive className="h-4 w-4" aria-hidden />}
              onClick={() => void createZip()}
              disabled={files.length === 0 || busy}
            >
              {busy ? 'Building…' : 'Create ZIP'}
            </Button>
            <Button variant="ghost" onClick={clearAll} disabled={files.length === 0}>
              Clear all
            </Button>
            {blob && (
              <Button
                variant="dark"
                onClick={() => downloadBlob(blob, downloadName)}
                icon={<FileArchive className="h-4 w-4" aria-hidden />}
              >
                Download {downloadName}
              </Button>
            )}
          </div>

          <Field label="Archive name" htmlFor="zip-archive-name">
            <input
              id="zip-archive-name"
              className="input"
              value={archiveName}
              onChange={(event) => setArchiveName(event.target.value)}
            />
          </Field>

          <Field
            label="Compression level"
            htmlFor="zip-level"
            hint="0 stores the files without shrinking them; 9 squeezes hardest."
          >
            <input
              id="zip-level"
              type="range"
              min={0}
              max={9}
              step={1}
              value={level}
              className="input"
              onChange={(event) => setLevel(Number(event.target.value))}
            />
          </Field>

          {files.length > 0 && (
            <DataTable
              head={['File', 'Size']}
              label="Files added to the archive"
              className="max-h-[280px] overflow-auto"
            >
              {files.map((file, index) => (
                <tr key={`${file.name}-${index}`} className="border-b border-ink-200">
                  <td className="px-2 py-1.5">
                    <span className="flex items-center gap-2">
                      <Mono className="min-w-0 flex-1 break-all">{file.name}</Mono>
                      <IconButton
                        label={`Remove ${file.name}`}
                        variant="ghost"
                        onClick={() => removeFile(index)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </IconButton>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-ink-600">
                    {formatBytes(file.size)}
                  </td>
                </tr>
              ))}
            </DataTable>
          )}
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {error && <ErrorState message={error} />}

          <StatRow>
            <StatBox label="Files" value={files.length} tone="yellow" />
            <StatBox label="Original" value={formatBytes(totalBytes)} tone="blue" />
            <StatBox
              label="Archive"
              value={blob ? formatBytes(blob.size) : '—'}
              tone="mint"
              hint={blob ? 'Ready to download' : 'Not built yet'}
            />
            <StatBox
              label="Saved"
              value={
                blob && totalBytes > 0
                  ? `${Math.round((1 - blob.size / totalBytes) * 100)} %`
                  : '—'
              }
              tone={blob && totalBytes > 0 && blob.size < totalBytes ? 'mint' : 'neutral'}
            />
          </StatRow>

          {blob ? (
            <div className="border-2 border-ink bg-card px-3 py-3 text-sm">
              <p className="font-display font-bold">
                {files.length} file{files.length === 1 ? '' : 's'} packed into {downloadName}.
              </p>
              <p className="mt-1 text-ink-600">
                The archive was deflated in this browser tab and never left your computer.
                {totalBytes > 0 && blob.size > totalBytes && (
                  <> The archive came out larger than the originals — ZIP stores a header per
                    entry, so very small or already-compressed files can grow slightly.</>
                )}
              </p>
              <Button
                className="mt-3"
                variant="primary"
                onClick={() => downloadBlob(blob, downloadName)}
                icon={<FileArchive className="h-4 w-4" aria-hidden />}
              >
                Download {downloadName}
              </Button>
            </div>
          ) : (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              {tool.name} builds a real ZIP archive from the files you add on the left.
            </div>
          )}
        </div>
      }
    />
  )
}
