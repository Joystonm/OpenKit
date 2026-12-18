import { useCallback, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import { Eraser, RefreshCw, Search } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { formatBytes } from '@/utils/download'
import {
  HASH_ALGORITHMS,
  MIME_TABLE,
  detectFromBytes,
  detectFromExtension,
  formatNumber,
  formatTimestamp,
  hashFile,
  splitName,
  toHex,
  type DetectionResult,
  type HashAlgorithm,
} from './lib'
import { DataTable, Field, KeyValueList, Mono, ShareBar } from './files-ui'

/* ------------------------------------------------------------------ */
/* 4. Format & MIME Detector                                           */
/* ------------------------------------------------------------------ */

interface DetectionState {
  byMagic: DetectionResult | null
  byExtension: DetectionResult | null
  browserType: string
  head: Uint8Array | null
}

function FormatDetector() {
  const [file, setFile] = useState<File | null>(null)
  const [detection, setDetection] = useState<DetectionState | null>(null)
  const [extensionQuery, setExtensionQuery] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleFiles = useCallback(async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setError(null)
    try {
      const buffer = await incoming.slice(0, 512).arrayBuffer()
      const head = new Uint8Array(buffer)
      setFile(incoming)
      setDetection({
        byMagic: detectFromBytes(head),
        byExtension: detectFromExtension(incoming.name),
        browserType: incoming.type || 'unknown',
        head,
      })
    } catch (e) {
      setFile(null)
      setDetection(null)
      setError(e instanceof Error ? e.message : 'That file could not be read.')
    }
  }, [])

  const lookup = useMemo(() => {
    const key = extensionQuery.trim().replace(/^\./, '').toLowerCase()
    if (!key) return null
    const row = MIME_TABLE.find((entry) => entry.ext === key)
    if (!row) return { key, found: false }
    return { key, found: true, row }
  }, [extensionQuery])

  const reference = useMemo(() => {
    const needle = search.trim().toLowerCase().replace(/^\./, '')
    if (!needle) return MIME_TABLE
    return MIME_TABLE.filter(
      (entry) =>
        entry.ext.includes(needle) ||
        entry.mime.toLowerCase().includes(needle) ||
        entry.label.toLowerCase().includes(needle) ||
        entry.category.toLowerCase().includes(needle),
    )
  }, [search])

  const conflicts = useMemo(() => {
    if (!detection) return []
    const problems: string[] = []
    const magicMime = detection.byMagic?.mime
    const extMime = detection.byExtension?.mime
    if (magicMime && extMime && magicMime !== extMime) {
      problems.push(
        `The file's contents look like ${magicMime} but the extension implies ${extMime}. The extension may be wrong.`,
      )
    }
    if (detection.browserType !== 'unknown' && magicMime && detection.browserType !== magicMime) {
      problems.push(
        `The browser reports ${detection.browserType} while the bytes look like ${magicMime}.`,
      )
    }
    return problems
  }, [detection])

  const best = detection?.byMagic ?? detection?.byExtension ?? null

  const reset = useCallback(() => {
    setFile(null)
    setDetection(null)
    setExtensionQuery('')
    setSearch('')
    setError(null)
  }, [])

  return (
    <ToolShell
      inputTitle="File to identify"
      outputTitle="Detected format"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => void handleFiles(files)}
            label="Drop a file to identify it"
            hint="Only the first 512 bytes are read — the file is never uploaded"
          />

          {file && detection && (
            <div className="border-2 border-ink bg-white px-3 py-2 text-sm">
              <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                Analysed file
              </p>
              <p className="mt-1 break-all font-mono text-[12px]">{file.name}</p>
              <p className="text-[11px] text-ink-600">
                {formatBytes(file.size)} · {file.type || 'browser type unknown'}
              </p>
            </div>
          )}

          <Field
            label="Look up an extension"
            htmlFor="fdm-ext"
            hint="Type an extension such as “png” to see its MIME type."
          >
            <input
              id="fdm-ext"
              type="text"
              className="input font-mono"
              placeholder="png"
              value={extensionQuery}
              onChange={(e) => setExtensionQuery(e.target.value)}
            />
          </Field>

          {lookup && (
            <div className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm">
              {lookup.found && lookup.row ? (
                <p>
                  <span className="font-mono font-bold">.{lookup.row.ext}</span> →{' '}
                  <span className="font-mono">{lookup.row.mime}</span> · {lookup.row.label}
                </p>
              ) : (
                <p>
                  No common type matches <span className="font-mono">.{lookup.key}</span>. Search the
                  reference table below.
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
            <Button
              variant="ghost"
              icon={<Eraser className="h-4 w-4" aria-hidden />}
              onClick={() => {
                setFile(null)
                setDetection(null)
              }}
            >
              Clear file
            </Button>
          </div>

          {error && <ErrorState message={error} onRetry={reset} />}
        </>
      }
      output={
        <>
          {!detection ? (
            <EmptyState
              title="Nothing analysed yet"
              description="Drop a file to identify its format from its magic bytes and extension, or look an extension up directly."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Format" value={best?.label ?? 'Unknown'} tone="yellow" />
                <StatBox label="MIME type" value={best?.mime ?? '—'} tone="blue" />
                <StatBox label="Extension" value={best?.ext ? `.${best.ext}` : '—'} tone="coral" />
                <StatBox
                  label="Confidence"
                  value={best ? (best.confidence === 'certain' ? 'Certain' : 'Likely') : '—'}
                  tone="mint"
                />
              </StatRow>

              <KeyValueList
                rows={[
                  {
                    label: 'By content',
                    value: detection.byMagic
                      ? `${detection.byMagic.label} — ${detection.byMagic.note}`
                      : 'No signature matched',
                  },
                  {
                    label: 'By extension',
                    value: detection.byExtension
                      ? `${detection.byExtension.label} — ${detection.byExtension.mime}`
                      : 'No extension to go on',
                  },
                  { label: 'Browser type', value: detection.browserType },
                ]}
              />

              {conflicts.map((problem) => (
                <ErrorState key={problem} title="Sources disagree" message={problem} />
              ))}

              {detection.head && detection.head.length > 0 && (
                <>
                  <h3 className="font-display text-sm font-bold">First bytes (hex)</h3>
                  <pre className="output-area max-h-[220px] overflow-auto">
                    {toHex(detection.head.subarray(0, 64))}
                  </pre>
                </>
              )}
            </>
          )}

          <h3 className="font-display text-sm font-bold">Common types reference</h3>
          <Field label="Search the table" htmlFor="fdm-search">
            <input
              id="fdm-search"
              type="text"
              className="input"
              placeholder="pdf, image, spreadsheet…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Field>
          <DataTable head={['Extension', 'MIME type', 'Description', 'Group']} label="MIME type reference">
            {reference.map((entry) => (
              <tr key={entry.ext} className="border-b-2 border-ink-200 last:border-b-0">
                <td className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[12px] font-bold">
                  .{entry.ext}
                </td>
                <td className="max-w-[280px] break-all px-2.5 py-1.5">
                  <Mono>{entry.mime}</Mono>
                </td>
                <td className="px-2.5 py-1.5 text-xs">{entry.label}</td>
                <td className="whitespace-nowrap px-2.5 py-1.5 text-xs text-ink-600">{entry.category}</td>
              </tr>
            ))}
          </DataTable>
          {reference.length === 0 && (
            <p className="flex items-center gap-2 text-sm text-ink-400">
              <Search className="h-4 w-4" aria-hidden />
              Nothing in the reference table matches that search.
            </p>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* 5. File Hash Generator                                              */
/* ------------------------------------------------------------------ */

interface HashRow {
  file: File
  digests: Partial<Record<HashAlgorithm, string>>
  error?: string
}

function HashGenerator() {
  const [files, setFiles] = useState<File[]>([])
  const [algorithms, setAlgorithms] = useState<HashAlgorithm[]>(['MD5', 'SHA-1', 'SHA-256'])
  const [rows, setRows] = useState<HashRow[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const toggleAlgorithm = useCallback((algorithm: HashAlgorithm) => {
    setAlgorithms((prev) =>
      prev.includes(algorithm) ? prev.filter((item) => item !== algorithm) : [...prev, algorithm],
    )
  }, [])

  const run = useCallback(async () => {
    if (files.length === 0) {
      setError('Add at least one file first.')
      return
    }
    if (algorithms.length === 0) {
      setError('Choose at least one hash algorithm.')
      return
    }
    setBusy(true)
    setError(null)
    setProgress(0)
    const collected: HashRow[] = []
    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]
        const digests: Partial<Record<HashAlgorithm, string>> = {}
        for (const algorithm of algorithms) {
          digests[algorithm] = await hashFile(algorithm, file)
        }
        collected.push({ file, digests })
        setProgress(i + 1)
        setRows([...collected])
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The files could not be hashed.')
    } finally {
      setBusy(false)
    }
  }, [algorithms, files])

  const manifest = useMemo(
    () =>
      rows
        .map((row) =>
          algorithms
            .map((algorithm) => {
              const digest = row.digests[algorithm]
              return digest ? `${digest}  ${row.file.name}` : ''
            })
            .filter(Boolean)
            .join('\n'),
        )
        .filter(Boolean)
        .join('\n'),
    [algorithms, rows],
  )

  const reset = useCallback(() => {
    setFiles([])
    setRows([])
    setError(null)
    setProgress(0)
  }, [])

  return (
    <ToolShell
      inputTitle="Files to hash"
      outputTitle="Checksums"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(incoming) => {
              setFiles(incoming)
              setRows([])
              setError(null)
            }}
            multiple
            label="Drop the files to checksum"
            hint="MD5, SHA-1, SHA-256, SHA-384 and SHA-512 — computed with WebCrypto in your browser"
          />

          <Field label="Algorithms" hint="Click to include or exclude each algorithm.">
            <div className="flex flex-wrap gap-1">
              {HASH_ALGORITHMS.map((algorithm) => {
                const active = algorithms.includes(algorithm)
                return (
                  <button
                    key={algorithm}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleAlgorithm(algorithm)}
                    className={`border-2 border-ink px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-wide ${
                      active ? 'bg-accent-mint' : 'bg-white hover:bg-accent-yellow/50'
                    }`}
                  >
                    {algorithm}
                  </button>
                )
              })}
            </div>
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void run()} disabled={busy || files.length === 0}>
              {busy ? 'Hashing…' : 'Compute hashes'}
            </Button>
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
          </div>

          {busy && (
            <p className="border-2 border-ink bg-accent-blue/30 px-3 py-2 text-sm" aria-live="polite">
              Hashing file {progress} of {files.length}…
            </p>
          )}

          {error && <ErrorState message={error} onRetry={reset} />}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Files" value={rows.length} tone="blue" />
            <StatBox label="Algorithms" value={algorithms.length} tone="yellow" />
            <StatBox label="Digests" value={rows.length * algorithms.length} tone="coral" />
            <StatBox
              label="Total size"
              value={formatBytes(files.reduce((total, file) => total + file.size, 0))}
              tone="mint"
            />
          </StatRow>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={manifest} label="Copy manifest" size="sm" />
            <DownloadButton value={manifest} filename="checksums.txt" label="Download manifest" size="sm" />
          </div>

          {rows.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Add files and press Compute hashes.
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {rows.map((row, index) => (
                <div key={`${row.file.name}-${index}`} className="border-2 border-ink bg-white">
                  <div className="flex flex-wrap items-baseline gap-2 border-b-2 border-ink px-3 py-1.5">
                    <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                      {row.file.name}
                    </span>
                    <span className="text-[11px] text-ink-400">{formatBytes(row.file.size)}</span>
                  </div>
                  <dl className="divide-y-2 divide-ink-200">
                    {algorithms.map((algorithm) => (
                      <div key={algorithm} className="flex flex-wrap items-baseline gap-2 px-3 py-1.5">
                        <dt className="w-20 shrink-0 font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                          {algorithm}
                        </dt>
                        <dd className="min-w-0 flex-1 break-all font-mono text-[12px]">
                          {row.digests[algorithm] ?? '—'}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          )}

          <p className="hint">
            SHA digests come from the browser's built-in WebCrypto implementation; MD5 is computed
            locally because WebCrypto does not offer it.
          </p>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* 6. File Comparator                                                   */
/* ------------------------------------------------------------------ */

interface CompareResult {
  identical: boolean
  firstDifference: number
  differingBytes: number
  comparedBytes: number
  sizeA: number
  sizeB: number
  bytesA: Uint8Array
  bytesB: Uint8Array
  truncated: boolean
}

function hexRows(bytes: Uint8Array, start: number, count: number): string[] {
  const rows: string[] = []
  for (let i = 0; i < count; i += 16) {
    const from = start + i
    const slice = bytes.subarray(from, Math.min(from + 16, start + count))
    const hexParts: string[] = []
    let ascii = ''
    for (const byte of slice) {
      hexParts.push(byte.toString(16).padStart(2, '0'))
      ascii += byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : '.'
    }
    const address = from.toString(16).padStart(8, '0')
    rows.push(`${address}  ${hexParts.join(' ').padEnd(47)}  |${ascii}|`)
  }
  return rows
}

const COMPARE_LIMIT = 64 * 1024 * 1024

function Comparator() {
  const [fileA, setFileA] = useState<File | null>(null)
  const [fileB, setFileB] = useState<File | null>(null)
  const [result, setResult] = useState<CompareResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const compare = useCallback(async () => {
    if (!fileA || !fileB) {
      setError('Add two files to compare.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const [bufferA, bufferB] = await Promise.all([fileA.arrayBuffer(), fileB.arrayBuffer()])
      const bytesA = new Uint8Array(bufferA)
      const bytesB = new Uint8Array(bufferB)
      const truncated = bytesA.length > COMPARE_LIMIT || bytesB.length > COMPARE_LIMIT
      const limit = Math.min(bytesA.length, bytesB.length, COMPARE_LIMIT)
      let firstDifference = -1
      let differingBytes = 0
      for (let i = 0; i < limit; i += 1) {
        if (bytesA[i] !== bytesB[i]) {
          differingBytes += 1
          if (firstDifference === -1) firstDifference = i
        }
      }
      const sizeDelta = bytesA.length - bytesB.length
      if (firstDifference === -1 && sizeDelta === 0) {
        setResult({
          identical: true,
          firstDifference: -1,
          differingBytes: 0,
          comparedBytes: limit,
          sizeA: bytesA.length,
          sizeB: bytesB.length,
          bytesA,
          bytesB,
          truncated,
        })
      } else {
        setResult({
          identical: false,
          firstDifference: firstDifference === -1 ? limit : firstDifference,
          differingBytes,
          comparedBytes: limit,
          sizeA: bytesA.length,
          sizeB: bytesB.length,
          bytesA,
          bytesB,
          truncated,
        })
      }
    } catch (e) {
      setResult(null)
      setError(e instanceof Error ? e.message : 'The files could not be compared.')
    } finally {
      setBusy(false)
    }
  }, [fileA, fileB])

  const dumpStart = result ? Math.max(0, result.firstDifference - 16) : 0

  const reset = useCallback(() => {
    setFileA(null)
    setFileB(null)
    setResult(null)
    setError(null)
  }, [])

  return (
    <ToolShell
      inputTitle="Two files"
      outputTitle="Comparison"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <span className="label">File A</span>
              <FileDrop
                onFiles={(files) => {
                  setFileA(files[0] ?? null)
                  setResult(null)
                }}
                label="First file"
                hint="Any file"
              />
              {fileA && (
                <p className="break-all border-2 border-ink bg-white px-3 py-2 font-mono text-[12px]">
                  {fileA.name} · {formatBytes(fileA.size)}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <span className="label">File B</span>
              <FileDrop
                onFiles={(files) => {
                  setFileB(files[0] ?? null)
                  setResult(null)
                }}
                label="Second file"
                hint="Any file"
              />
              {fileB && (
                <p className="break-all border-2 border-ink bg-white px-3 py-2 font-mono text-[12px]">
                  {fileB.name} · {formatBytes(fileB.size)}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void compare()} disabled={busy}>
              {busy ? 'Comparing…' : 'Compare byte by byte'}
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
          {!result ? (
            <EmptyState
              title="No comparison yet"
              description="Add two files and compare them byte by byte to find the first differing byte."
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Result"
                  value={result.identical ? 'Identical' : 'Different'}
                  tone={result.identical ? 'mint' : 'coral'}
                />
                <StatBox
                  label="First difference"
                  value={result.identical ? '—' : `byte ${formatNumber(result.firstDifference)}`}
                  tone="yellow"
                />
                <StatBox
                  label="Differing bytes"
                  value={result.identical ? 0 : formatNumber(result.differingBytes)}
                  tone="blue"
                />
                <StatBox
                  label="Size difference"
                  value={`${result.sizeA > result.sizeB ? '+' : ''}${formatNumber(result.sizeA - result.sizeB)} B`}
                  tone="coral"
                />
              </StatRow>

              <KeyValueList
                rows={[
                  { label: 'File A', value: `${fileA?.name ?? ''} — ${formatBytes(result.sizeA)} (${formatNumber(result.sizeA)} bytes)` },
                  { label: 'File B', value: `${fileB?.name ?? ''} — ${formatBytes(result.sizeB)} (${formatNumber(result.sizeB)} bytes)` },
                  {
                    label: 'Compared',
                    value: `${formatNumber(result.comparedBytes)} bytes`,
                  },
                ]}
              />

              {result.truncated && (
                <ErrorState
                  title="Comparison truncated"
                  message={`Only the first ${formatBytes(COMPARE_LIMIT)} of each file were compared because they are very large.`}
                />
              )}

              {!result.identical && (
                <>
                  <h3 className="font-display text-sm font-bold">
                    Hex dump around byte {formatNumber(result.firstDifference)}
                  </h3>
                  <div className="flex flex-col gap-2">
                    <div className="border-2 border-ink bg-white">
                      <p className="border-b-2 border-ink bg-accent-coral/40 px-3 py-1 font-display text-[10px] font-bold uppercase tracking-widest">
                        A · {fileA?.name}
                      </p>
                      <pre className="overflow-auto p-3 font-mono text-[12px]">
                        {hexRows(result.bytesA, dumpStart, 64).join('\n')}
                      </pre>
                    </div>
                    <div className="border-2 border-ink bg-white">
                      <p className="border-b-2 border-ink bg-accent-blue/40 px-3 py-1 font-display text-[10px] font-bold uppercase tracking-widest">
                        B · {fileB?.name}
                      </p>
                      <pre className="overflow-auto p-3 font-mono text-[12px]">
                        {hexRows(result.bytesB, dumpStart, 64).join('\n')}
                      </pre>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* 7. Duplicate File Finder                                             */
/* ------------------------------------------------------------------ */

interface DuplicateGroup {
  digest: string
  size: number
  files: File[]
}

function DuplicateFinder() {
  const [files, setFiles] = useState<File[]>([])
  const [algorithm, setAlgorithm] = useState<HashAlgorithm>('SHA-256')
  const [groups, setGroups] = useState<DuplicateGroup[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(async () => {
    if (files.length === 0) {
      setError('Add at least one file first.')
      return
    }
    setBusy(true)
    setError(null)
    setProgress(0)
    try {
      const map = new Map<string, File[]>()
      for (let i = 0; i < files.length; i += 1) {
        const digest = await hashFile(algorithm, files[i])
        const list = map.get(digest) ?? []
        list.push(files[i])
        map.set(digest, list)
        setProgress(i + 1)
      }
      const collected: DuplicateGroup[] = []
      map.forEach((groupFiles, digest) => {
        if (groupFiles.length > 1) {
          collected.push({ digest, size: groupFiles[0].size, files: groupFiles })
        }
      })
      collected.sort((a, b) => b.files.length - a.files.length || a.digest.localeCompare(b.digest))
      setGroups(collected)
    } catch (e) {
      setGroups([])
      setError(e instanceof Error ? e.message : 'The files could not be hashed.')
    } finally {
      setBusy(false)
    }
  }, [algorithm, files])

  const duplicatedFiles = useMemo(
    () => groups.reduce((total, group) => total + group.files.length, 0),
    [groups],
  )
  const wastedBytes = useMemo(
    () =>
      groups.reduce(
        (total, group) => total + group.size * (group.files.length - 1),
        0,
      ),
    [groups],
  )

  const report = useMemo(
    () =>
      groups
        .map((group) =>
          [
            `${group.digest}  ${group.files.map((file) => file.name).join(', ')}`,
            `  ${group.files.length} copies of ${formatBytes(group.size)} — ${formatBytes(
              group.size * (group.files.length - 1),
            )} wasted`,
          ].join('\n'),
        )
        .join('\n\n'),
    [groups],
  )

  const reset = useCallback(() => {
    setFiles([])
    setGroups([])
    setError(null)
    setProgress(0)
  }, [])

  return (
    <ToolShell
      inputTitle="Files to scan"
      outputTitle="Duplicate groups"
      inputAccent="yellow"
      outputAccent="coral"
      settings={
        <div className="card-brutal p-4">
          <Field label="Hash algorithm" htmlFor="dup-algo" hint="SHA-256 is fast and collision-free; MD5 is quickest.">
            <select
              id="dup-algo"
              className="select"
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value as HashAlgorithm)}
            >
              {HASH_ALGORITHMS.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </Field>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(incoming) => {
              setFiles(incoming)
              setGroups([])
              setError(null)
            }}
            multiple
            label="Drop the files to scan for duplicates"
            hint="Files are hashed locally — identical content means an identical digest"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void run()} disabled={busy || files.length === 0}>
              {busy ? 'Hashing…' : 'Find duplicates'}
            </Button>
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
          </div>

          {busy && (
            <p className="border-2 border-ink bg-accent-blue/30 px-3 py-2 text-sm" aria-live="polite">
              Hashing file {progress} of {files.length}…
            </p>
          )}

          {error && <ErrorState message={error} onRetry={reset} />}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Files scanned" value={files.length} tone="blue" />
            <StatBox label="Duplicate groups" value={groups.length} tone="yellow" />
            <StatBox label="Duplicate files" value={duplicatedFiles} tone="coral" />
            <StatBox label="Reclaimable" value={formatBytes(wastedBytes)} tone="mint" />
          </StatRow>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={report} label="Copy report" size="sm" />
            <DownloadButton value={report} filename="duplicates.txt" label="Download report" size="sm" />
          </div>

          {groups.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              {files.length === 0
                ? 'Add files and press Find duplicates.'
                : 'No duplicates found — every file has a unique digest.'}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {groups.map((group) => (
                <div key={group.digest} className="border-2 border-ink bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink bg-accent-coral/40 px-3 py-1.5">
                    <span className="font-display text-[10px] font-bold uppercase tracking-widest">
                      {group.files.length} identical files · {formatBytes(group.size)} each
                    </span>
                    <span className="font-mono text-[11px] text-ink-600">
                      {formatBytes(group.size * (group.files.length - 1))} reclaimable
                    </span>
                  </div>
                  <div className="px-3 py-1.5">
                    <p className="break-all font-mono text-[11px] text-ink-600">{group.digest}</p>
                  </div>
                  <ul className="divide-y-2 divide-ink-200 border-t-2 border-ink-200">
                    {group.files.map((file, index) => (
                      <li key={`${file.name}-${index}`} className="flex flex-wrap items-baseline gap-2 px-3 py-1.5">
                        <span className="min-w-0 flex-1 break-all font-mono text-[12px]">{file.name}</span>
                        <span className="whitespace-nowrap font-mono text-[11px] text-ink-400">
                          {formatTimestamp(new Date(file.lastModified))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* 14. Folder-Size Estimator                                           */
/* ------------------------------------------------------------------ */

function SizeEstimator() {
  const [files, setFiles] = useState<File[]>([])

  const totalBytes = useMemo(() => files.reduce((total, file) => total + file.size, 0), [files])

  const byExtension = useMemo(() => {
    const map = new Map<string, { ext: string; count: number; bytes: number }>()
    for (const file of files) {
      const ext = splitName(file.name).ext.toLowerCase() || '(no extension)'
      const entry = map.get(ext) ?? { ext, count: 0, bytes: 0 }
      entry.count += 1
      entry.bytes += file.size
      map.set(ext, entry)
    }
    return [...map.values()].sort((a, b) => b.bytes - a.bytes)
  }, [files])

  const byFile = useMemo(
    () =>
      files
        .map((file) => ({ name: file.name, size: file.size }))
        .sort((a, b) => b.size - a.size),
    [files],
  )

  const report = useMemo(
    () =>
      [
        `Total: ${formatBytes(totalBytes)} (${formatNumber(totalBytes)} bytes) across ${files.length} files`,
        '',
        'By extension:',
        ...byExtension.map(
          (entry) =>
            `  ${entry.ext}\t${entry.count} files\t${formatBytes(entry.bytes)}\t${(
              (entry.bytes / (totalBytes || 1)) *
              100
            ).toFixed(1)}%`,
        ),
        '',
        'Largest files:',
        ...byFile.map(
          (entry) =>
            `  ${formatBytes(entry.size).padStart(10)}\t${((entry.size / (totalBytes || 1)) * 100).toFixed(1)}%\t${entry.name}`,
        ),
      ].join('\n'),
    [byExtension, byFile, files.length, totalBytes],
  )

  const reset = useCallback(() => {
    setFiles([])
  }, [])

  return (
    <ToolShell
      inputTitle="Selection"
      outputTitle="Size breakdown"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(incoming) => setFiles(incoming)}
            multiple
            label="Drop the files or folder contents to measure"
            hint="Totals are computed from the file sizes reported by the browser"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
            <Button variant="ghost" icon={<Eraser className="h-4 w-4" aria-hidden />} onClick={() => setFiles([])}>
              Clear
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Files" value={files.length} tone="blue" />
            <StatBox label="Total size" value={formatBytes(totalBytes)} tone="yellow" />
            <StatBox label="Extensions" value={byExtension.length} tone="coral" />
            <StatBox
              label="Average"
              value={files.length ? formatBytes(totalBytes / files.length) : '—'}
              tone="mint"
            />
          </StatRow>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={report} label="Copy report" size="sm" />
            <DownloadButton value={report} filename="size-report.txt" label="Download report" size="sm" />
          </div>

          {files.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Add files to estimate the total size and see where it goes.
            </div>
          ) : (
            <>
              <h3 className="font-display text-sm font-bold">By extension</h3>
              <DataTable head={['Extension', 'Files', 'Size', 'Share of total']} label="Breakdown by extension">
                {byExtension.map((entry) => (
                  <tr key={entry.ext} className="border-b-2 border-ink-200 last:border-b-0">
                    <td className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[12px] font-bold">
                      {entry.ext === '(no extension)' ? entry.ext : `.${entry.ext}`}
                    </td>
                    <td className="px-2.5 py-1.5">
                      <Mono>{entry.count}</Mono>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-1.5">
                      <Mono>{formatBytes(entry.bytes)}</Mono>
                    </td>
                    <td className="px-2.5 py-1.5">
                      <ShareBar
                        percent={totalBytes > 0 ? (entry.bytes / totalBytes) * 100 : 0}
                        label={`${entry.ext} takes ${formatBytes(entry.bytes)} of ${formatBytes(totalBytes)}`}
                      />
                    </td>
                  </tr>
                ))}
              </DataTable>

              <h3 className="font-display text-sm font-bold">Each file's share</h3>
              <DataTable head={['File', 'Size', 'Share of total']} label="Per-file size share">
                {byFile.map((entry, index) => (
                  <tr key={`${entry.name}-${index}`} className="border-b-2 border-ink-200 last:border-b-0">
                    <td className="max-w-[260px] break-all px-2.5 py-1.5">
                      <Mono>{entry.name}</Mono>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-1.5">
                      <Mono>{formatBytes(entry.size)}</Mono>
                    </td>
                    <td className="px-2.5 py-1.5">
                      <ShareBar
                        percent={totalBytes > 0 ? (entry.size / totalBytes) * 100 : 0}
                        label={`${entry.name} is ${formatBytes(entry.size)} of ${formatBytes(totalBytes)}`}
                        tone="blue"
                      />
                    </td>
                  </tr>
                ))}
              </DataTable>
            </>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* 15. Checksum Manifest Generator                                     */
/* ------------------------------------------------------------------ */

function ManifestGenerator() {
  const [files, setFiles] = useState<File[]>([])
  const [algorithm, setAlgorithm] = useState<HashAlgorithm>('SHA-256')
  const [entries, setEntries] = useState<{ name: string; digest: string; size: number }[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(async () => {
    if (files.length === 0) {
      setError('Add at least one file first.')
      return
    }
    setBusy(true)
    setError(null)
    setProgress(0)
    try {
      const collected: { name: string; digest: string; size: number }[] = []
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]
        collected.push({ name: file.name, digest: await hashFile(algorithm, file), size: file.size })
        setProgress(i + 1)
      }
      setEntries(collected)
    } catch (e) {
      setEntries([])
      setError(e instanceof Error ? e.message : 'The manifest could not be generated.')
    } finally {
      setBusy(false)
    }
  }, [algorithm, files])

  const textManifest = useMemo(
    () => entries.map((entry) => `${entry.digest}  ${entry.name}`).join('\n'),
    [entries],
  )

  const jsonManifest = useMemo(
    () =>
      JSON.stringify(
        {
          algorithm,
          generated: new Date().toISOString(),
          files: entries.map((entry) => ({
            name: entry.name,
            size: entry.size,
            checksum: entry.digest,
          })),
        },
        null,
        2,
      ),
    [algorithm, entries],
  )

  const reset = useCallback(() => {
    setFiles([])
    setEntries([])
    setError(null)
    setProgress(0)
  }, [])

  return (
    <ToolShell
      inputTitle="Files to include"
      outputTitle="Manifest"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal p-4">
          <Field
            label="Hash algorithm"
            htmlFor="cm-algo"
            hint="SHA256SUMS files are conventionally produced with SHA-256."
          >
            <select
              id="cm-algo"
              className="select"
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value as HashAlgorithm)}
            >
              {HASH_ALGORITHMS.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </Field>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(incoming) => {
              setFiles(incoming)
              setEntries([])
              setError(null)
            }}
            multiple
            label="Drop the files to list in the manifest"
            hint="The output is a standard SHA256SUMS-style text file"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void run()} disabled={busy || files.length === 0}>
              {busy ? 'Hashing…' : 'Generate manifest'}
            </Button>
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
          </div>

          {busy && (
            <p className="border-2 border-ink bg-accent-blue/30 px-3 py-2 text-sm" aria-live="polite">
              Hashing file {progress} of {files.length}…
            </p>
          )}

          {error && <ErrorState message={error} onRetry={reset} />}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Files" value={entries.length} tone="blue" />
            <StatBox label="Algorithm" value={algorithm} tone="yellow" />
            <StatBox
              label="Total size"
              value={formatBytes(entries.reduce((total, entry) => total + entry.size, 0))}
              tone="coral"
            />
            <StatBox label="Format" value="SHA256SUMS" tone="mint" />
          </StatRow>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={textManifest} label="Copy manifest" size="sm" />
            <DownloadButton value={textManifest} filename="SHA256SUMS" label="Download SHA256SUMS" size="sm" />
            <DownloadButton
              value={jsonManifest}
              filename="checksums.json"
              mime="application/json"
              label="Download JSON"
              size="sm"
            />
          </div>

          {entries.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Add files and press Generate manifest.
            </div>
          ) : (
            <pre className="output-area max-h-[420px] overflow-auto whitespace-pre-wrap break-words">
              {textManifest}
            </pre>
          )}

          <p className="hint">
            The text manifest follows the GNU coreutils <code>SHA256SUMS</code> layout — one
            <span className="font-mono"> digest␣␣filename </span>
            pair per line — so <code>sha256sum -c</code> can verify it directly.
          </p>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */

export default function FilesInspectTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'file-format-detector':
      return <FormatDetector />
    case 'file-hash-generator':
      return <HashGenerator />
    case 'file-comparator':
      return <Comparator />
    case 'file-duplicate-finder':
      return <DuplicateFinder />
    case 'file-size-estimator':
      return <SizeEstimator />
    case 'file-checksum-manifest':
      return <ManifestGenerator />
    default:
      return null
  }
}
