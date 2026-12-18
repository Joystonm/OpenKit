import { useCallback, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { ArrowUpDown, Eraser, Printer, RefreshCw } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { formatBytes } from '@/utils/download'
import { formatNumber, formatTimestamp, splitName } from './lib'
import { DataTable, Field, Mono, RadioCards, ShareBar } from './files-ui'

/* ------------------------------------------------------------------ */
/* 3. File Size Calculator                                             */
/* ------------------------------------------------------------------ */

type SizeUnit = 'B' | 'KB' | 'MB' | 'GB' | 'TB'
type SizeSystem = 'binary' | 'decimal'

const SIZE_UNITS: { id: SizeUnit; label: string; binary: number; decimal: number }[] = [
  { id: 'B', label: 'Bytes (B)', binary: 1, decimal: 1 },
  { id: 'KB', label: 'Kilobytes (KB)', binary: 1024, decimal: 1000 },
  { id: 'MB', label: 'Megabytes (MB)', binary: 1024 ** 2, decimal: 1000 ** 2 },
  { id: 'GB', label: 'Gigabytes (GB)', binary: 1024 ** 3, decimal: 1000 ** 3 },
  { id: 'TB', label: 'Terabytes (TB)', binary: 1024 ** 4, decimal: 1000 ** 4 },
]

function SizeCalculator() {
  const [value, setValue] = useState('1')
  const [unit, setUnit] = useState<SizeUnit>('MB')
  const [system, setSystem] = useState<SizeSystem>('binary')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)

  const numeric = Number.parseFloat(value)
  const valid = Number.isFinite(numeric) && numeric >= 0
  const unitInfo = SIZE_UNITS.find((entry) => entry.id === unit) ?? SIZE_UNITS[0]

  const bytes = valid ? numeric * (system === 'binary' ? unitInfo.binary : unitInfo.decimal) : 0

  const table = useMemo(
    () =>
      SIZE_UNITS.map((entry) => ({
        unit: entry.id,
        label: entry.label,
        binary: bytes / entry.binary,
        decimal: bytes / entry.decimal,
      })),
    [bytes],
  )

  const reference = useMemo(
    () =>
      SIZE_UNITS.filter((entry) => entry.id !== 'B').map((entry) => ({
        unit: entry.id,
        binaryBytes: entry.binary,
        decimalBytes: entry.decimal,
        difference: ((entry.binary - entry.decimal) / entry.decimal) * 100,
      })),
    [],
  )

  const summary = useMemo(
    () =>
      `${formatNumber(numeric || 0)} ${unit} = ${formatNumber(bytes)} bytes\n` +
      table
        .map(
          (row) =>
            `${row.unit.padEnd(3)} binary ${formatNumber(row.binary).padStart(18)}   decimal ${formatNumber(row.decimal).padStart(18)}`,
        )
        .join('\n'),
    [bytes, numeric, table, unit],
  )

  const handleFiles = useCallback((files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setError(null)
    setFile(incoming)
    setValue(String(incoming.size))
    setUnit('B')
  }, [])

  const reset = useCallback(() => {
    setValue('1')
    setUnit('MB')
    setSystem('binary')
    setFile(null)
    setError(null)
  }, [])

  return (
    <ToolShell
      inputTitle="Size to convert"
      outputTitle="Conversion table"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <Field label="Amount" htmlFor="fsc-value" hint={`Currently interpreted as ${unitInfo.label}.`}>
            <input
              id="fsc-value"
              type="number"
              min={0}
              step="any"
              className="input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </Field>

          <Field label="Unit" htmlFor="fsc-unit">
            <select
              id="fsc-unit"
              className="select"
              value={unit}
              onChange={(e) => setUnit(e.target.value as SizeUnit)}
            >
              {SIZE_UNITS.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
          </Field>

          <RadioCards
            label="Number system"
            group="fsc-system"
            value={system}
            onChange={setSystem}
            options={[
              { id: 'binary', label: 'Binary (1024)', hint: '1 KB = 1024 bytes — what operating systems report' },
              { id: 'decimal', label: 'Decimal (1000)', hint: '1 KB = 1000 bytes — what manufacturers use' },
            ]}
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
            <Button
              variant="ghost"
              icon={<Printer className="h-4 w-4" aria-hidden />}
              onClick={() => window.print()}
            >
              Print table
            </Button>
          </div>

          <FileDrop
            onFiles={handleFiles}
            label="…or drop a file to use its real size"
            hint="The byte count of the file replaces the amount above"
          />

          {file && (
            <p className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm">
              {file.name} — {formatBytes(file.size)} ({formatNumber(file.size)} bytes)
            </p>
          )}

          {error && <ErrorState message={error} onRetry={() => setError(null)} />}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Bytes" value={formatNumber(bytes)} tone="yellow" />
            <StatBox
              label={system === 'binary' ? 'Binary size' : 'Decimal size'}
              value={formatBytes(bytes)}
              hint={`${system} system`}
              tone="blue"
            />
            <StatBox
              label="In KB"
              value={formatNumber(bytes / (system === 'binary' ? 1024 : 1000))}
              tone="coral"
            />
            <StatBox
              label="In MB"
              value={formatNumber(bytes / (system === 'binary' ? 1024 ** 2 : 1000 ** 2))}
              tone="mint"
            />
          </StatRow>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={summary} label="Copy table" size="sm" />
            <DownloadButton value={summary} filename="size-table.txt" label="Download table" size="sm" />
          </div>

          <DataTable head={['Unit', 'Binary (÷1024)', 'Decimal (÷1000)']} label="Size conversion table">
            {table.map((row) => (
              <tr key={row.unit} className="border-b-2 border-ink-200 last:border-b-0">
                <td className="px-2.5 py-1.5 font-display text-xs font-bold uppercase tracking-wide">
                  {row.label}
                </td>
                <td className="px-2.5 py-1.5">
                  <Mono>{formatNumber(row.binary)}</Mono>
                </td>
                <td className="px-2.5 py-1.5">
                  <Mono>{formatNumber(row.decimal)}</Mono>
                </td>
              </tr>
            ))}
          </DataTable>

          <h3 className="font-display text-sm font-bold">Reference — what a “kilo” really is</h3>
          <DataTable head={['Unit', 'Binary (1024-based)', 'Decimal (1000-based)', 'Difference']} label="Unit reference">
            {reference.map((row) => (
              <tr key={row.unit} className="border-b-2 border-ink-200 last:border-b-0">
                <td className="px-2.5 py-1.5 font-display text-xs font-bold uppercase tracking-wide">
                  1 {row.unit}
                </td>
                <td className="px-2.5 py-1.5">
                  <Mono>{formatNumber(row.binaryBytes)} B</Mono>
                </td>
                <td className="px-2.5 py-1.5">
                  <Mono>{formatNumber(row.decimalBytes)} B</Mono>
                </td>
                <td className="px-2.5 py-1.5">
                  <Mono>{row.difference.toFixed(2)}% larger</Mono>
                </td>
              </tr>
            ))}
          </DataTable>

          <p className="hint">
            A “1 MB” file is 1,048,576 bytes on disk but is advertised as “1 MB” because manufacturers
            count in thousands. That is why a 1 GB drive shows up as 931 GB of free space.
          </p>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* 12. File Sorter                                                     */
/* ------------------------------------------------------------------ */

type SortKey = 'name' | 'size' | 'type' | 'modified'
type SortDirection = 'asc' | 'desc'

const SORT_KEYS: { id: SortKey; label: string }[] = [
  { id: 'name', label: 'File name' },
  { id: 'size', label: 'File size' },
  { id: 'type', label: 'File type / extension' },
  { id: 'modified', label: 'Last modified' },
]

function Sorter() {
  const [files, setFiles] = useState<File[]>([])
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [direction, setDirection] = useState<SortDirection>('asc')

  const sorted = useMemo(() => {
    const factor = direction === 'asc' ? 1 : -1
    const copy = [...files]
    copy.sort((a, b) => {
      switch (sortKey) {
        case 'size':
          return (a.size - b.size) * factor
        case 'type': {
          const aExt = splitName(a.name).ext.toLowerCase()
          const bExt = splitName(b.name).ext.toLowerCase()
          if (aExt === bExt) return a.name.localeCompare(b.name) * factor
          return aExt.localeCompare(bExt) * factor
        }
        case 'modified':
          return (a.lastModified - b.lastModified) * factor
        case 'name':
        default:
          return a.name.localeCompare(b.name, undefined, { numeric: true }) * factor
      }
    })
    return copy
  }, [direction, files, sortKey])

  const manifest = useMemo(
    () =>
      sorted
        .map((file, index) => `${String(index + 1).padStart(3, '0')}. ${file.name}\t${formatBytes(file.size)}`)
        .join('\n'),
    [sorted],
  )

  const reset = useCallback(() => {
    setFiles([])
    setSortKey('name')
    setDirection('asc')
  }, [])

  return (
    <ToolShell
      inputTitle="Files to sort"
      outputTitle="Sorted order"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <Field label="Sort by" htmlFor="fsort-key">
            <select
              id="fsort-key"
              className="select"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
            >
              {SORT_KEYS.map((key) => (
                <option key={key.id} value={key.id}>
                  {key.label}
                </option>
              ))}
            </select>
          </Field>
          <RadioCards
            label="Direction"
            group="fsort-dir"
            value={direction}
            onChange={setDirection}
            options={[
              { id: 'asc', label: 'Ascending', hint: 'A → Z, smallest first, oldest first' },
              { id: 'desc', label: 'Descending', hint: 'Z → A, largest first, newest first' },
            ]}
          />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(incoming) => setFiles(incoming)}
            multiple
            label="Drop the files you want to sort"
            hint="Sorting happens in the browser — the original order is never changed on disk"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
            <Button variant="ghost" icon={<Eraser className="h-4 w-4" aria-hidden />} onClick={() => setFiles([])}>
              Clear files
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Files" value={sorted.length} tone="blue" />
            <StatBox label="Sorted by" value={SORT_KEYS.find((k) => k.id === sortKey)?.label ?? ''} tone="yellow" />
            <StatBox label="Direction" value={direction === 'asc' ? 'Ascending' : 'Descending'} tone="coral" />
            <StatBox
              label="Total size"
              value={formatBytes(files.reduce((total, file) => total + file.size, 0))}
              tone="mint"
            />
          </StatRow>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={manifest} label="Copy order" size="sm" />
            <DownloadButton value={manifest} filename="sorted-files.txt" label="Download order" size="sm" />
          </div>

          {sorted.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Add files to see them sorted and numbered.
            </div>
          ) : (
            <DataTable head={['#', 'Name', 'Size', 'Type', 'Modified']} label="Sorted files">
              {sorted.map((file, index) => (
                <tr key={`${file.name}-${index}`} className="border-b-2 border-ink-200 last:border-b-0">
                  <td className="px-2.5 py-1.5 font-mono text-[12px] text-ink-600">{index + 1}</td>
                  <td className="max-w-[260px] break-all px-2.5 py-1.5">
                    <Mono>{file.name}</Mono>
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-1.5">
                    <Mono>{formatBytes(file.size)}</Mono>
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-1.5">
                    <Mono>{splitName(file.name).ext.toLowerCase() || '—'}</Mono>
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-1.5">
                    <Mono>{formatTimestamp(new Date(file.lastModified))}</Mono>
                  </td>
                </tr>
              ))}
            </DataTable>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* 13. File Extension Finder                                           */
/* ------------------------------------------------------------------ */

function ExtensionFinder() {
  const [files, setFiles] = useState<File[]>([])
  const [filter, setFilter] = useState('')

  const groups = useMemo(() => {
    const map = new Map<string, { ext: string; count: number; bytes: number; files: File[] }>()
    for (const file of files) {
      const ext = splitName(file.name).ext.toLowerCase() || '(no extension)'
      const existing = map.get(ext) ?? { ext, count: 0, bytes: 0, files: [] }
      existing.count += 1
      existing.bytes += file.size
      existing.files.push(file)
      map.set(ext, existing)
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.ext.localeCompare(b.ext))
  }, [files])

  const filteredGroups = useMemo(() => {
    const needle = filter.trim().toLowerCase().replace(/^\./, '')
    if (!needle) return groups
    return groups.filter((group) => group.ext.toLowerCase().includes(needle))
  }, [filter, groups])

  const matchingFiles = useMemo(() => {
    const needle = filter.trim().toLowerCase().replace(/^\./, '')
    const list = needle ? groups.filter((group) => group.ext.toLowerCase().includes(needle)) : groups
    return list
      .flatMap((group) => group.files)
      .map((file) => ({ name: file.name, size: file.size, ext: splitName(file.name).ext.toLowerCase() || '(none)' }))
      .sort((a, b) => a.ext.localeCompare(b.ext) || a.name.localeCompare(b.name))
  }, [filter, groups])

  const totalBytes = useMemo(() => groups.reduce((total, group) => total + group.bytes, 0), [groups])

  const exportText = useMemo(
    () =>
      [
        'extension\tfiles\tbytes',
        ...filteredGroups.map(
          (group) => `${group.ext}\t${group.count}\t${group.bytes}`,
        ),
        '',
        'Matching files',
        ...matchingFiles.map((file) => `${file.ext}\t${file.size}\t${file.name}`),
      ].join('\n'),
    [filteredGroups, matchingFiles],
  )

  const reset = useCallback(() => {
    setFiles([])
    setFilter('')
  }, [])

  return (
    <ToolShell
      inputTitle="Files to inspect"
      outputTitle="Extensions"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(incoming) => setFiles(incoming)}
            multiple
            label="Drop files to catalogue their extensions"
            hint="Every distinct extension is counted with its total size"
          />
          <Field label="Filter by extension" htmlFor="fef-filter" hint="Leave empty to list every extension.">
            <input
              id="fef-filter"
              type="text"
              className="input font-mono"
              placeholder="e.g. png"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
            <Button variant="ghost" icon={<Eraser className="h-4 w-4" aria-hidden />} onClick={() => setFiles([])}>
              Clear files
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Files" value={files.length} tone="blue" />
            <StatBox label="Extensions" value={groups.length} tone="yellow" />
            <StatBox label="Matching" value={matchingFiles.length} tone="coral" />
            <StatBox label="Total size" value={formatBytes(totalBytes)} tone="mint" />
          </StatRow>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={exportText} label="Copy list" size="sm" />
            <DownloadButton value={exportText} filename="extensions.txt" label="Download list" size="sm" />
          </div>

          {groups.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Add files to see every extension they use.
            </div>
          ) : (
            <>
              <DataTable head={['Extension', 'Files', 'Total size', 'Share of bytes']} label="Extension summary">
                {filteredGroups.map((group) => (
                  <tr key={group.ext} className="border-b-2 border-ink-200 last:border-b-0">
                    <td className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[12px] font-bold">
                      {group.ext === '(no extension)' ? group.ext : `.${group.ext}`}
                    </td>
                    <td className="px-2.5 py-1.5">
                      <Mono>{group.count}</Mono>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-1.5">
                      <Mono>{formatBytes(group.bytes)}</Mono>
                    </td>
                    <td className="px-2.5 py-1.5">
                      <ShareBar
                        percent={totalBytes > 0 ? (group.bytes / totalBytes) * 100 : 0}
                        label={`${group.ext} uses ${formatBytes(group.bytes)} of ${formatBytes(totalBytes)}`}
                      />
                    </td>
                  </tr>
                ))}
              </DataTable>

              {matchingFiles.length > 0 && (
                <>
                  <h3 className="font-display text-sm font-bold">Matching files</h3>
                  <DataTable head={['Extension', 'Size', 'Name']} label="Matching files">
                    {matchingFiles.map((file, index) => (
                      <tr key={`${file.name}-${index}`} className="border-b-2 border-ink-200 last:border-b-0">
                        <td className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[12px]">{file.ext}</td>
                        <td className="whitespace-nowrap px-2.5 py-1.5">
                          <Mono>{formatBytes(file.size)}</Mono>
                        </td>
                        <td className="max-w-[280px] break-all px-2.5 py-1.5">
                          <Mono>{file.name}</Mono>
                        </td>
                      </tr>
                    ))}
                  </DataTable>
                </>
              )}
            </>
          )}

          <p className="hint">
            <ArrowUpDown className="mr-1 inline h-3 w-3" aria-hidden />
            Extensions are read from the file name only — the file contents are never inspected.
          </p>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */

export default function FilesOrganiseTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'file-size-calculator':
      return <SizeCalculator />
    case 'file-sorter':
      return <Sorter />
    case 'file-extension-finder':
      return <ExtensionFinder />
    default:
      return null
  }
}
