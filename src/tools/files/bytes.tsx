import { useCallback, useMemo, useState } from 'react'
import JSZip from 'jszip'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import { ChevronDown, ChevronUp, Download, Merge, RefreshCw } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, formatBytes, readFileAsText, safeFilename } from '@/utils/download'
import { formatNumber, splitName, toHex } from './lib'
import { DataTable, Field, Mono } from './files-ui'

/* ------------------------------------------------------------------ */
/* 8. File Splitter                                                    */
/* ------------------------------------------------------------------ */

type ChunkUnit = 'KB' | 'MB' | 'GB'

const CHUNK_UNITS: Record<ChunkUnit, number> = {
  KB: 1024,
  MB: 1024 ** 2,
  GB: 1024 ** 3,
}

interface ChunkInfo {
  index: number
  name: string
  start: number
  end: number
  size: number
}

function Splitter() {
  const [file, setFile] = useState<File | null>(null)
  const [amount, setAmount] = useState('1')
  const [unit, setUnit] = useState<ChunkUnit>('MB')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  const chunkSize = useMemo(() => {
    const parsed = Number.parseFloat(amount)
    if (!Number.isFinite(parsed) || parsed <= 0) return 0
    return Math.max(1, Math.floor(parsed * CHUNK_UNITS[unit]))
  }, [amount, unit])

  const chunks = useMemo<ChunkInfo[]>(() => {
    if (!file || chunkSize <= 0) return []
    const base = safeFilename(splitName(file.name).base || 'file')
    const ext = splitName(file.name).ext
    const total = Math.ceil(file.size / chunkSize)
    const list: ChunkInfo[] = []
    for (let i = 0; i < total; i += 1) {
      const start = i * chunkSize
      const end = Math.min(start + chunkSize, file.size)
      const name = `${base}.part-${String(i + 1).padStart(3, '0')}${ext ? `.${ext}` : ''}`
      list.push({ index: i + 1, name, start, end, size: end - start })
    }
    return list
  }, [chunkSize, file])

  const downloadChunk = useCallback(
    async (chunk: ChunkInfo) => {
      if (!file) return
      setBusy(true)
      setError(null)
      try {
        const blob = file.slice(chunk.start, chunk.end)
        downloadBlob(blob, chunk.name)
        setStatus(`Downloaded ${chunk.name}.`)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'The chunk could not be downloaded.')
      } finally {
        setBusy(false)
      }
    },
    [file],
  )

  const downloadZip = useCallback(async () => {
    if (!file || chunks.length === 0) return
    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      const zip = new JSZip()
      for (const chunk of chunks) {
        zip.file(chunk.name, file.slice(chunk.start, chunk.end))
      }
      const archive = await zip.generateAsync({ type: 'blob' })
      const base = safeFilename(splitName(file.name).base || 'file')
      downloadBlob(archive, `${base}-chunks.zip`)
      setStatus(`Downloaded a ZIP with ${chunks.length} chunks.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The ZIP could not be created.')
    } finally {
      setBusy(false)
    }
  }, [chunks, file])

  const reset = useCallback(() => {
    setFile(null)
    setAmount('1')
    setUnit('MB')
    setError(null)
    setStatus(null)
  }, [])

  const lastChunkSize = chunks.length > 0 ? chunks[chunks.length - 1].size : 0

  return (
    <ToolShell
      inputTitle="File to split"
      outputTitle="Chunks"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              setFile(files[0] ?? null)
              setError(null)
              setStatus(null)
            }}
            label="Drop the file you want to split"
            hint="Chunks are produced with File.slice, so the whole file is never copied into memory"
          />

          {file && (
            <div className="border-2 border-ink bg-white px-3 py-2 text-sm">
              <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                Selected file
              </p>
              <p className="mt-1 break-all font-mono text-[12px]">{file.name}</p>
              <p className="text-[11px] text-ink-600">
                {formatBytes(file.size)} ({formatNumber(file.size)} bytes)
              </p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Chunk size" htmlFor="split-amount">
              <input
                id="split-amount"
                type="number"
                min={1}
                step="any"
                className="input"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
            <Field label="Unit" htmlFor="split-unit">
              <select
                id="split-unit"
                className="select"
                value={unit}
                onChange={(e) => setUnit(e.target.value as ChunkUnit)}
              >
                <option value="KB">KB (1,024 bytes)</option>
                <option value="MB">MB (1,048,576 bytes)</option>
                <option value="GB">GB (1,073,741,824 bytes)</option>
              </select>
            </Field>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              icon={<Download className="h-4 w-4" aria-hidden />}
              onClick={() => void downloadZip()}
              disabled={busy || chunks.length === 0}
            >
              {busy ? 'Working…' : `Download ZIP (${chunks.length})`}
            </Button>
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState message={error} onRetry={reset} />}
          {status && !error && (
            <p className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm" aria-live="polite">
              {status}
            </p>
          )}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Chunks" value={chunks.length} tone="yellow" />
            <StatBox label="Chunk size" value={chunkSize ? formatBytes(chunkSize) : '—'} tone="blue" />
            <StatBox
              label="Last chunk"
              value={chunks.length ? formatBytes(lastChunkSize) : '—'}
              tone="coral"
            />
            <StatBox label="Source" value={file ? formatBytes(file.size) : '—'} tone="mint" />
          </StatRow>

          {chunks.length === 0 ? (
            <EmptyState
              title="No file loaded"
              description="Drop a file and choose a chunk size to preview the pieces it will be split into."
            />
          ) : (
            <DataTable head={['#', 'Chunk name', 'Offset', 'Size', '']} label="File chunks">
              {chunks.slice(0, 200).map((chunk) => (
                <tr key={chunk.index} className="border-b-2 border-ink-200 last:border-b-0">
                  <td className="px-2.5 py-1.5 font-mono text-[12px] text-ink-600">{chunk.index}</td>
                  <td className="max-w-[240px] break-all px-2.5 py-1.5">
                    <Mono>{chunk.name}</Mono>
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-1.5">
                    <Mono>{formatNumber(chunk.start)}</Mono>
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-1.5">
                    <Mono>{formatBytes(chunk.size)}</Mono>
                  </td>
                  <td className="px-2.5 py-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void downloadChunk(chunk)}
                      disabled={busy}
                    >
                      Download
                    </Button>
                  </td>
                </tr>
              ))}
            </DataTable>
          )}

          {chunks.length > 200 && (
            <p className="hint">Showing the first 200 chunks — the ZIP contains all of them.</p>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* 9. File Merger                                                      */
/* ------------------------------------------------------------------ */

function Merger() {
  const [files, setFiles] = useState<File[]>([])
  const [separatorText, setSeparatorText] = useState('\\n')
  const [header, setHeader] = useState('')
  const [merged, setMerged] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** The literal `\n` / `\t` sequences are expanded into real characters. */
  const separator = useMemo(
    () => separatorText.replace(/\\n/g, '\n').replace(/\\t/g, '\t'),
    [separatorText],
  )

  const move = useCallback((index: number, delta: number) => {
    setFiles((prev) => {
      const next = [...prev]
      const target = index + delta
      if (target < 0 || target >= next.length) return prev
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }, [])

  const merge = useCallback(async () => {
    if (files.length === 0) {
      setError('Add at least one file to merge.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const parts: string[] = []
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]
        const content = await readFileAsText(file)
        if (header) {
          const label = header
            .replace(/\{name\}/g, file.name)
            .replace(/\{index\}/g, String(i + 1))
            .replace(/\{size\}/g, String(file.size))
          parts.push(label)
        }
        parts.push(content)
      }
      setMerged(parts.join(separator))
    } catch (e) {
      setMerged('')
      setError(e instanceof Error ? e.message : 'The files could not be merged.')
    } finally {
      setBusy(false)
    }
  }, [files, header, separator])

  const reset = useCallback(() => {
    setFiles([])
    setMerged('')
    setSeparatorText('\\n')
    setHeader('')
    setError(null)
  }, [])

  return (
    <ToolShell
      inputTitle="Files to merge"
      outputTitle="Merged text"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <Field
            label="Separator"
            htmlFor="merge-sep"
            hint="Inserted between files. Use \\n for a newline."
          >
            <input
              id="merge-sep"
              type="text"
              className="input font-mono"
              value={separatorText}
              onChange={(e) => setSeparatorText(e.target.value)}
            />
          </Field>
          <Field
            label="Header before each file"
            htmlFor="merge-header"
            hint="Tokens: {name}, {index}, {size}"
          >
            <input
              id="merge-header"
              type="text"
              className="input font-mono"
              placeholder="// {name}"
              value={header}
              onChange={(e) => setHeader(e.target.value)}
            />
          </Field>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(incoming) => {
              setFiles(incoming)
              setMerged('')
              setError(null)
            }}
            multiple
            label="Drop the text files to concatenate"
            hint="The order below is the order they will be merged in"
          />

          {files.length > 0 && (
            <ol className="flex flex-col gap-1">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="flex flex-wrap items-center gap-2 border-2 border-ink bg-white px-2.5 py-1.5"
                >
                  <span className="w-6 shrink-0 font-mono text-[12px] text-ink-600">{index + 1}</span>
                  <span className="min-w-0 flex-1 break-all font-mono text-[12px]">{file.name}</span>
                  <span className="whitespace-nowrap font-mono text-[11px] text-ink-400">
                    {formatBytes(file.size)}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={`Move ${file.name} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    icon={<ChevronUp className="h-4 w-4" aria-hidden />}
                  >
                    Up
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={`Move ${file.name} down`}
                    disabled={index === files.length - 1}
                    onClick={() => move(index, 1)}
                    icon={<ChevronDown className="h-4 w-4" aria-hidden />}
                  >
                    Down
                  </Button>
                </li>
              ))}
            </ol>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              icon={<Merge className="h-4 w-4" aria-hidden />}
              onClick={() => void merge()}
              disabled={busy || files.length === 0}
            >
              {busy ? 'Merging…' : 'Merge files'}
            </Button>
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState message={error} onRetry={reset} />}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Files" value={files.length} tone="blue" />
            <StatBox label="Merged size" value={merged ? formatBytes(new Blob([merged]).size) : '—'} tone="yellow" />
            <StatBox label="Lines" value={merged ? merged.split('\n').length : 0} tone="coral" />
            <StatBox label="Separator" value={separator === '\n' ? 'newline' : 'custom'} tone="mint" />
          </StatRow>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={merged} label="Copy result" size="sm" />
            <DownloadButton value={merged} filename="merged.txt" label="Download merged" size="sm" />
          </div>

          {merged.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Add files and press Merge files.
            </div>
          ) : (
            <pre className="output-area max-h-[460px] overflow-auto whitespace-pre-wrap break-words">
              {merged}
            </pre>
          )}

          <p className="hint">
            Files are read as UTF-8 text. Binary files will produce unreadable output — this tool is for
            text, CSV, JSON and source files.
          </p>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* 10. Text Extractor from Binary                                      */
/* ------------------------------------------------------------------ */

interface ExtractedString {
  offset: number
  length: number
  text: string
}

function isContinuation(byte: number): boolean {
  return byte >= 0x80 && byte <= 0xbf
}

/** Pull printable ASCII and UTF-8 runs out of a byte buffer. */
export function extractStrings(
  bytes: Uint8Array,
  minLength: number,
  requireAlpha: boolean,
): ExtractedString[] {
  const results: ExtractedString[] = []
  const decoder = new TextDecoder('utf-8', { fatal: false })
  let index = 0

  while (index < bytes.length) {
    const start = index
    let runLength = 0

    while (index < bytes.length) {
      const byte = bytes[index]
      if (byte >= 0x20 && byte <= 0x7e) {
        runLength += 1
        index += 1
        continue
      }
      if (byte >= 0xc2 && byte <= 0xdf && index + 1 < bytes.length && isContinuation(bytes[index + 1])) {
        runLength += 2
        index += 2
        continue
      }
      if (
        byte >= 0xe0 &&
        byte <= 0xef &&
        index + 2 < bytes.length &&
        isContinuation(bytes[index + 1]) &&
        isContinuation(bytes[index + 2])
      ) {
        runLength += 3
        index += 3
        continue
      }
      if (
        byte >= 0xf0 &&
        byte <= 0xf4 &&
        index + 3 < bytes.length &&
        isContinuation(bytes[index + 1]) &&
        isContinuation(bytes[index + 2]) &&
        isContinuation(bytes[index + 3])
      ) {
        runLength += 4
        index += 4
        continue
      }
      break
    }

    if (runLength === 0) {
      index += 1
      continue
    }

    const text = decoder.decode(bytes.subarray(start, index))
    const usable = !text.includes('�')
    if (usable && text.length >= minLength && (!requireAlpha || /[A-Za-z0-9]/.test(text))) {
      results.push({ offset: start, length: text.length, text })
    }
  }

  return results
}

function TextExtractor() {
  const [file, setFile] = useState<File | null>(null)
  const [strings, setStrings] = useState<ExtractedString[]>([])
  const [minLength, setMinLength] = useState('4')
  const [requireAlpha, setRequireAlpha] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const limit = Math.max(1, Math.min(256, Number.parseInt(minLength, 10) || 4))

  const scan = useCallback(async () => {
    if (!file) {
      setError('Add a binary file first.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const buffer = await file.arrayBuffer()
      setStrings(extractStrings(new Uint8Array(buffer), limit, requireAlpha))
    } catch (e) {
      setStrings([])
      setError(e instanceof Error ? e.message : 'The file could not be read.')
    } finally {
      setBusy(false)
    }
  }, [file, limit, requireAlpha])

  const exportText = useMemo(
    () =>
      strings
        .map((entry) => `[${formatNumber(entry.offset)}] ${entry.text}`)
        .join('\n'),
    [strings],
  )

  const totalChars = useMemo(
    () => strings.reduce((total, entry) => total + entry.text.length, 0),
    [strings],
  )

  const reset = useCallback(() => {
    setFile(null)
    setStrings([])
    setMinLength('4')
    setRequireAlpha(true)
    setError(null)
  }, [])

  return (
    <ToolShell
      inputTitle="Binary file"
      outputTitle="Extracted strings"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <Field label="Minimum string length" htmlFor="te-min" hint="Runs shorter than this are ignored.">
            <input
              id="te-min"
              type="number"
              min={1}
              max={256}
              className="input"
              value={minLength}
              onChange={(e) => setMinLength(e.target.value)}
            />
          </Field>
          <div className="flex flex-col gap-2">
            <span className="label">Filter</span>
            <label className="flex cursor-pointer items-start gap-2 border-2 border-ink bg-white px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={requireAlpha}
                onChange={(e) => setRequireAlpha(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#171717]"
              />
              <span>
                <span className="block font-display font-bold">Must contain letters or digits</span>
                <span className="mt-0.5 block text-xs text-ink-600">
                  Drops binary noise that only contains punctuation
                </span>
              </span>
            </label>
          </div>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              setFile(files[0] ?? null)
              setStrings([])
              setError(null)
            }}
            label="Drop a binary file to scan"
            hint="Executables, images and archives often hide readable strings inside"
          />

          {file && (
            <div className="border-2 border-ink bg-white px-3 py-2 text-sm">
              <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                Selected file
              </p>
              <p className="mt-1 break-all font-mono text-[12px]">{file.name}</p>
              <p className="text-[11px] text-ink-600">
                {formatBytes(file.size)} · {file.type || 'unknown type'}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void scan()} disabled={busy || !file}>
              {busy ? 'Scanning…' : 'Extract strings'}
            </Button>
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState message={error} onRetry={reset} />}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Strings" value={strings.length} tone="yellow" />
            <StatBox label="Characters" value={formatNumber(totalChars)} tone="blue" />
            <StatBox label="Min length" value={limit} tone="coral" />
            <StatBox label="File" value={file ? formatBytes(file.size) : '—'} tone="mint" />
          </StatRow>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={exportText} label="Copy strings" size="sm" />
            <DownloadButton value={exportText} filename="strings.txt" label="Download strings" size="sm" />
          </div>

          {strings.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              {file ? 'No strings matched — try a shorter minimum length.' : 'Add a file and press Extract strings.'}
            </div>
          ) : (
            <DataTable head={['Offset', 'Length', 'String']} label="Extracted strings">
              {strings.slice(0, 300).map((entry, index) => (
                <tr key={`${entry.offset}-${index}`} className="border-b-2 border-ink-200 last:border-b-0">
                  <td className="whitespace-nowrap px-2.5 py-1.5">
                    <Mono>{formatNumber(entry.offset)}</Mono>
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-1.5">
                    <Mono>{entry.length}</Mono>
                  </td>
                  <td className="max-w-[320px] break-all px-2.5 py-1.5">
                    <Mono>{entry.text}</Mono>
                  </td>
                </tr>
              ))}
            </DataTable>
          )}

          {strings.length > 300 && (
            <p className="hint">Showing the first 300 strings — the download contains them all.</p>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* 11. File Base64 Converter                                           */
/* ------------------------------------------------------------------ */

/** Encode bytes as standard Base64 without blowing the call stack. */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

/** Convert standard Base64 into the URL-safe alphabet. */
export function toUrlSafe(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Decode standard or URL-safe Base64 into bytes. */
export function base64ToBytes(value: string): Uint8Array {
  let normalised = value.replace(/\s+/g, '')
  if (normalised.length === 0) return new Uint8Array(0)
  normalised = normalised.replace(/-/g, '+').replace(/_/g, '/')
  const remainder = normalised.length % 4
  if (remainder === 1) throw new Error('That is not valid Base64 — the length is wrong.')
  if (remainder > 0) normalised += '='.repeat(4 - remainder)
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalised)) {
    throw new Error('That is not valid Base64 — it contains characters outside the Base64 alphabet.')
  }
  const binary = atob(normalised)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

type Base64Mode = 'encode' | 'decode'

function Base64Converter() {
  const [mode, setMode] = useState<Base64Mode>('encode')
  const [file, setFile] = useState<File | null>(null)
  const [encoded, setEncoded] = useState('')
  const [input, setInput] = useState('')
  const [decodedName, setDecodedName] = useState('decoded.bin')
  const [decodedBytes, setDecodedBytes] = useState<Uint8Array | null>(null)
  const [urlSafe, setUrlSafe] = useState(false)
  const [asDataUrl, setAsDataUrl] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const encode = useCallback(async () => {
    if (!file) {
      setError('Add a file to encode.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const buffer = await file.arrayBuffer()
      const bytes = new Uint8Array(buffer)
      const base64 = bytesToBase64(bytes)
      const body = urlSafe ? toUrlSafe(base64) : base64
      setEncoded(asDataUrl ? `data:${file.type || 'application/octet-stream'};base64,${body}` : body)
      setDecodedBytes(bytes)
    } catch (e) {
      setEncoded('')
      setError(e instanceof Error ? e.message : 'The file could not be encoded.')
    } finally {
      setBusy(false)
    }
  }, [asDataUrl, file, urlSafe])

  const decode = useCallback(() => {
    try {
      const bytes = base64ToBytes(input)
      setDecodedBytes(bytes)
      setError(null)
    } catch (e) {
      setDecodedBytes(null)
      setError(e instanceof Error ? e.message : 'That is not valid Base64.')
    }
  }, [input])

  const downloadDecoded = useCallback(() => {
    if (!decodedBytes) return
    const copy = new Uint8Array(decodedBytes)
    downloadBlob(new Blob([copy], { type: 'application/octet-stream' }), safeFilename(decodedName, 'decoded.bin'))
  }, [decodedBytes, decodedName])

  const reset = useCallback(() => {
    setFile(null)
    setEncoded('')
    setInput('')
    setDecodedBytes(null)
    setDecodedName('decoded.bin')
    setUrlSafe(false)
    setAsDataUrl(true)
    setError(null)
  }, [])

  const padding = encoded ? (encoded.match(/=+$/) ?.[0].length ?? 0) : 0

  return (
    <ToolShell
      inputTitle="Source"
      outputTitle="Base64"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className="label">Direction</span>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={mode === 'encode' ? 'primary' : 'default'}
                aria-pressed={mode === 'encode'}
                onClick={() => setMode('encode')}
              >
                File → Base64
              </Button>
              <Button
                variant={mode === 'decode' ? 'primary' : 'default'}
                aria-pressed={mode === 'decode'}
                onClick={() => setMode('decode')}
              >
                Base64 → File
              </Button>
            </div>
          </div>
          {mode === 'encode' ? (
            <>
              <label className="flex cursor-pointer items-start gap-2 border-2 border-ink bg-white px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={urlSafe}
                  onChange={(e) => setUrlSafe(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#171717]"
                />
                <span>
                  <span className="block font-display font-bold">URL-safe alphabet</span>
                  <span className="mt-0.5 block text-xs text-ink-600">
                    Uses - and _ instead of + and /, with no padding
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 border-2 border-ink bg-white px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={asDataUrl}
                  onChange={(e) => setAsDataUrl(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#171717]"
                />
                <span>
                  <span className="block font-display font-bold">Include a data URL prefix</span>
                  <span className="mt-0.5 block text-xs text-ink-600">
                    data:mime/type;base64,… instead of the bare payload
                  </span>
                </span>
              </label>
            </>
          ) : (
            <Field label="Output file name" htmlFor="b64-name">
              <input
                id="b64-name"
                type="text"
                className="input font-mono"
                value={decodedName}
                onChange={(e) => setDecodedName(e.target.value)}
              />
            </Field>
          )}
        </div>
      }
      input={
        <>
          {mode === 'encode' ? (
            <>
              <FileDrop
                onFiles={(files) => {
                  setFile(files[0] ?? null)
                  setEncoded('')
                  setError(null)
                }}
                label="Drop a file to encode"
                hint="The file is read locally and never leaves your device"
              />
              {file && (
                <div className="border-2 border-ink bg-white px-3 py-2 text-sm">
                  <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                    Selected file
                  </p>
                  <p className="mt-1 break-all font-mono text-[12px]">{file.name}</p>
                  <p className="text-[11px] text-ink-600">
                    {formatBytes(file.size)} · {file.type || 'application/octet-stream'}
                  </p>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => void encode()} disabled={busy || !file}>
                  {busy ? 'Encoding…' : 'Encode to Base64'}
                </Button>
                <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
                  Reset
                </Button>
              </div>
            </>
          ) : (
            <>
              <ToolTextArea
                id="b64-input"
                label="Base64 string"
                value={input}
                onChange={setInput}
                rows={8}
                placeholder="SGVsbG8sIHdvcmxkIQ=="
                hint="Standard or URL-safe Base64 — whitespace is ignored."
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={decode}>
                  Decode
                </Button>
                <Button
                  variant="secondary"
                  icon={<Download className="h-4 w-4" aria-hidden />}
                  onClick={downloadDecoded}
                  disabled={!decodedBytes}
                >
                  Download file
                </Button>
                <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
                  Reset
                </Button>
              </div>
            </>
          )}

          {error && <ErrorState message={error} onRetry={() => setError(null)} />}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox
              label="Bytes"
              value={decodedBytes ? formatNumber(decodedBytes.length) : '—'}
              tone="blue"
            />
            <StatBox
              label="Base64 length"
              value={encoded ? formatNumber(encoded.length) : input ? formatNumber(input.length) : '—'}
              tone="yellow"
            />
            <StatBox label="Padding" value={padding ? `${padding} =` : 'none'} tone="coral" />
            <StatBox
              label="Overhead"
              value={
                decodedBytes && decodedBytes.length > 0
                  ? `${(((encoded.length || 0) / decodedBytes.length - 1) * 100).toFixed(1)}%`
                  : '—'
              }
              tone="mint"
            />
          </StatRow>

          {mode === 'encode' ? (
            <>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={encoded} label="Copy Base64" size="sm" />
                <DownloadButton value={encoded} filename="encoded.txt" label="Download .txt" size="sm" />
                <DownloadButton
                  value={encoded}
                  filename="encoded.b64"
                  mime="application/octet-stream"
                  label="Download .b64"
                  size="sm"
                />
              </div>
              {encoded.length === 0 ? (
                <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
                  Add a file and press Encode to Base64.
                </div>
              ) : (
                <pre className="output-area max-h-[420px] overflow-auto whitespace-pre-wrap break-all">
                  {encoded}
                </pre>
              )}
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <CopyButton
                  value={decodedBytes ? toHex(decodedBytes.subarray(0, 64)) : ''}
                  label="Copy hex preview"
                  size="sm"
                />
              </div>
              {decodedBytes ? (
                <>
                  <h3 className="font-display text-sm font-bold">First bytes (hex)</h3>
                  <pre className="output-area overflow-auto break-all">
                    {toHex(decodedBytes.subarray(0, 64))}
                  </pre>
                  <p className="hint">
                    {formatBytes(decodedBytes.length)} decoded — use “Download file” to save it.
                  </p>
                </>
              ) : (
                <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
                  Paste a Base64 string and press Decode.
                </div>
              )}
            </>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */

export default function FilesBytesTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'file-splitter':
      return <Splitter />
    case 'file-merger':
      return <Merger />
    case 'file-text-extractor':
      return <TextExtractor />
    case 'file-base64':
      return <Base64Converter />
    default:
      return null
  }
}
