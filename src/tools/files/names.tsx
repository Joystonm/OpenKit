import { useCallback, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { Eraser, RefreshCw, Wand2 } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { formatBytes } from '@/utils/download'
import {
  CASE_STYLES,
  DUPLICATE_STYLES,
  SEPARATORS,
  addDuplicateSuffix,
  applyCaseStyle,
  cleanFilenameDetailed,
  clockTime,
  isoDate,
  splitName,
  type CaseStyle,
  type DuplicateStyle,
  type WordSeparator,
} from './lib'
import { DataTable, Field, Mono, RadioCards, ToggleChips } from './files-ui'

const ILLEGAL_TEST = /[\\/:*?"<>|]/

/** Human notes describing what the sanitiser changed. */
function describeChanges(original: string, result: ReturnType<typeof cleanFilenameDetailed>, caseStyle: CaseStyle): string[] {
  const notes: string[] = []
  if (ILLEGAL_TEST.test(original)) notes.push('illegal characters replaced')
  if (/\s{2,}/.test(original)) notes.push('repeated spaces collapsed')
  if (caseStyle !== 'keep') notes.push(`case → ${CASE_STYLES.find((s) => s.id === caseStyle)?.label}`)
  if (result.truncated) notes.push('truncated to the length cap')
  if (result.extensionDropped) notes.push('extension removed')
  return notes
}

/* ------------------------------------------------------------------ */
/* 1. File Name Sanitizer                                              */
/* ------------------------------------------------------------------ */

interface SanitizedRow {
  original: string
  cleaned: string
  notes: string[]
  numbered: boolean
}

function NameSanitizer() {
  const [names, setNames] = useState('')
  const [caseStyle, setCaseStyle] = useState<CaseStyle>('kebab')
  const [separator, setSeparator] = useState<WordSeparator>('hyphen')
  const [maxLength, setMaxLength] = useState('80')
  const [replacement, setReplacement] = useState('-')
  const [extensionMode, setExtensionMode] = useState<'keep' | 'lower' | 'drop'>('keep')
  const [dedupe, setDedupe] = useState(true)
  const [duplicateStyle, setDuplicateStyle] = useState<DuplicateStyle>('paren')

  const rows = useMemo<SanitizedRow[]>(() => {
    const limit = Math.max(1, Math.min(255, Number.parseInt(maxLength, 10) || 80))
    const used = new Set<string>()
    return names
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((original) => {
        const result = cleanFilenameDetailed(original, {
          caseStyle,
          separator,
          maxLength: limit,
          replacement: replacement || '-',
          extension: extensionMode,
        })
        let cleaned = result.name
        let numbered = false
        if (dedupe) {
          const key = cleaned.toLowerCase()
          if (used.has(key)) {
            let index = 2
            let candidate = addDuplicateSuffix(cleaned, index, duplicateStyle)
            while (used.has(candidate.toLowerCase())) {
              index += 1
              candidate = addDuplicateSuffix(cleaned, index, duplicateStyle)
            }
            cleaned = candidate
            numbered = true
          }
        }
        used.add(cleaned.toLowerCase())
        return {
          original,
          cleaned,
          notes: numbered
            ? [...describeChanges(original, result, caseStyle), 'duplicate name numbered']
            : describeChanges(original, result, caseStyle),
          numbered,
        }
      })
  }, [caseStyle, dedupe, duplicateStyle, extensionMode, maxLength, names, replacement, separator])

  const changedCount = rows.filter((row) => row.cleaned !== row.original).length
  const numberedCount = rows.filter((row) => row.numbered).length

  const plainList = useMemo(
    () => rows.map((row) => (row.cleaned === row.original ? row.original : `${row.original} -> ${row.cleaned}`)).join('\n'),
    [rows],
  )

  const reset = useCallback(() => {
    setNames('')
    setCaseStyle('kebab')
    setSeparator('hyphen')
    setMaxLength('80')
    setReplacement('-')
    setExtensionMode('keep')
    setDedupe(true)
    setDuplicateStyle('paren')
  }, [])

  return (
    <ToolShell
      inputTitle="File names"
      outputTitle="Sanitised names"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <RadioCards
            label="Case style"
            group="fns-case"
            value={caseStyle}
            onChange={setCaseStyle}
            options={CASE_STYLES.map((style) => ({ id: style.id, label: style.label, hint: style.hint }))}
          />
          <RadioCards
            label="Word separator"
            group="fns-sep"
            value={separator}
            onChange={setSeparator}
            options={SEPARATORS.map((sep) => ({ id: sep.id, label: sep.label }))}
          />
          <Field label="Maximum length" htmlFor="fns-max" hint="The extension is kept on top of this cap.">
            <input
              id="fns-max"
              type="number"
              min={1}
              max={255}
              className="input"
              value={maxLength}
              onChange={(e) => setMaxLength(e.target.value)}
            />
          </Field>
          <Field label="Replacement character" htmlFor="fns-repl">
            <input
              id="fns-repl"
              type="text"
              maxLength={3}
              className="input font-mono"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
            />
          </Field>
          <RadioCards
            label="Extension"
            group="fns-ext"
            value={extensionMode}
            onChange={setExtensionMode}
            options={[
              { id: 'keep', label: 'Keep as is' },
              { id: 'lower', label: 'Lower-case' },
              { id: 'drop', label: 'Remove' },
            ]}
          />
          <div className="flex flex-col gap-2">
            <ToggleChips
              label="Duplicates"
              options={[{ id: 'on', label: 'Number duplicates' }]}
              selected={dedupe ? ['on'] : []}
              onToggle={() => setDedupe((prev) => !prev)}
            />
            <RadioCards
              label="Duplicate style"
              group="fns-dup"
              value={duplicateStyle}
              onChange={setDuplicateStyle}
              options={DUPLICATE_STYLES.map((style) => ({ id: style.id, label: style.label, hint: style.example }))}
              columns={1}
            />
          </div>
        </div>
      }
      input={
        <>
          <ToolTextArea
            id="fns-names"
            label="One file name per line"
            value={names}
            onChange={setNames}
            rows={12}
            placeholder={'Q1 report (final): v2?.pdf\nHoliday photos 2024\ndata<sheet>.csv'}
            hint="Paste as many names as you like — each is cleaned independently."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={<Wand2 className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset to defaults
            </Button>
            <Button variant="ghost" icon={<Eraser className="h-4 w-4" aria-hidden />} onClick={() => setNames('')}>
              Clear names
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Names" value={rows.length} tone="blue" />
            <StatBox label="Changed" value={changedCount} tone="yellow" />
            <StatBox label="Numbered" value={numberedCount} tone="coral" />
            <StatBox
              label="Longest"
              value={rows.length ? `${Math.max(...rows.map((row) => row.cleaned.length))} ch` : '—'}
              tone="mint"
            />
          </StatRow>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={rows.map((row) => row.cleaned).join('\n')} label="Copy new names" size="sm" />
            <DownloadButton
              value={plainList}
              filename="sanitised-names.txt"
              label="Download list"
              size="sm"
            />
          </div>

          {rows.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Enter at least one file name to see the cleaned result.
            </div>
          ) : (
            <DataTable head={['Original', 'Sanitised', 'Changes']} label="Sanitised file names">
              {rows.map((row, index) => (
                <tr key={`${row.original}-${index}`} className="border-b-2 border-ink-200 last:border-b-0">
                  <td className="max-w-[220px] break-all px-2.5 py-1.5 align-top">
                    <Mono>{row.original}</Mono>
                  </td>
                  <td className="max-w-[220px] break-all px-2.5 py-1.5 align-top">
                    <Mono>{row.cleaned}</Mono>
                  </td>
                  <td className="max-w-[220px] px-2.5 py-1.5 align-top">
                    {row.notes.length === 0 ? (
                      <span className="text-xs text-ink-400">unchanged</span>
                    ) : (
                      <ul className="space-y-0.5">
                        {row.notes.map((note) => (
                          <li key={note} className="text-xs text-ink-600">
                            • {note}
                          </li>
                        ))}
                      </ul>
                    )}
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
/* 2. Batch File Renamer                                               */
/* ------------------------------------------------------------------ */

interface RenameRow {
  original: string
  next: string
  changed: boolean
  collision: boolean
  size: number
}

const EXTENSION_CHOICES = [
  'keep',
  'txt',
  'md',
  'csv',
  'json',
  'pdf',
  'png',
  'jpg',
  'webp',
  'zip',
  'html',
]

/** Expand the `{token}` placeholders inside a rename pattern. */
export function expandPattern(
  pattern: string,
  context: {
    name: string
    ext: string
    original: string
    index: number
    counter: number
    size: number
    date: Date
  },
): string {
  const randomHex = (length: number) => {
    const bytes = new Uint8Array(length)
    globalThis.crypto.getRandomValues(bytes)
    return Array.from(bytes)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, length)
  }

  return pattern.replace(/\{([a-z_]+)(?::(\d+))?\}/gi, (_match, rawKey: string, rawArg?: string) => {
    const key = rawKey.toLowerCase()
    const arg = rawArg ? Number.parseInt(rawArg, 10) : undefined
    const pad = (value: number, width: number) => String(value).padStart(width, '0')

    switch (key) {
      case 'name':
        return context.name
      case 'ext':
        return context.ext
      case 'original':
        return context.original
      case 'index':
        return arg ? pad(context.index, arg) : String(context.index)
      case 'counter':
        return arg ? pad(context.counter, arg) : String(context.counter)
      case 'size':
        return String(context.size)
      case 'size_kb':
        return String(Math.round(context.size / 1024))
      case 'size_mb':
        return (context.size / (1024 * 1024)).toFixed(2)
      case 'date':
        return isoDate(context.date)
      case 'time':
        return clockTime(context.date)
      case 'datetime':
        return `${isoDate(context.date)}_${clockTime(context.date)}`
      case 'rand':
        return randomHex(arg ?? 6)
      default:
        return ''
    }
  })
}

function BatchRenamer() {
  const [files, setFiles] = useState<File[]>([])
  const [pattern, setPattern] = useState('{name}-{index}.{ext}')
  const [prefix, setPrefix] = useState('')
  const [suffix, setSuffix] = useState('')
  const [newExtension, setNewExtension] = useState('keep')
  const [caseStyle, setCaseStyle] = useState<CaseStyle>('keep')
  const [separator, setSeparator] = useState<WordSeparator>('hyphen')
  const [startIndex, setStartIndex] = useState('1')
  const [error, setError] = useState<string | null>(null)

  const rows = useMemo<RenameRow[]>(() => {
    const start = Math.max(0, Number.parseInt(startIndex, 10) || 1)
    const now = new Date()

    const draft = files.map((file, index) => {
      const { base, ext } = splitName(file.name)
      const styledBase = applyCaseStyle(base, caseStyle, separator)
      const expanded = expandPattern(pattern, {
        name: styledBase,
        ext,
        original: file.name,
        index: index + 1,
        counter: start + index,
        size: file.size,
        date: now,
      })
      let next = `${prefix}${expanded}${suffix}`
      if (!/\.[^.]+$/.test(next)) {
        const finalExt = newExtension === 'keep' ? ext : newExtension
        if (finalExt) next = `${next}.${finalExt}`
      } else if (newExtension !== 'keep') {
        next = next.replace(/\.[^.]+$/, `.${newExtension}`)
      }
      return {
        original: file.name,
        next,
        changed: next !== file.name,
        collision: false,
        size: file.size,
      }
    })

    const seen = new Map<string, number>()
    return draft.map((row) => {
      const key = row.next.toLowerCase()
      const count = seen.get(key) ?? 0
      seen.set(key, count + 1)
      return { ...row, collision: count > 0 }
    })
  }, [caseStyle, files, newExtension, pattern, prefix, separator, startIndex, suffix])

  const changedCount = rows.filter((row) => row.changed).length
  const collisionCount = rows.filter((row) => row.collision).length

  const manifest = useMemo(() => {
    if (rows.length === 0) return ''
    const width = Math.max(...rows.map((row) => row.original.length))
    return rows
      .map((row) => `${row.original.padEnd(width)}  ->  ${row.next}`)
      .join('\n')
  }, [rows])

  const shellScript = useMemo(() => {
    if (rows.length === 0) return ''
    return [
      '#!/bin/sh',
      '# Generated by OpenKit — review before running.',
      'set -e',
      '',
      ...rows.map((row) => `mv -- ${quote(row.original)} ${quote(row.next)}`),
      '',
    ].join('\n')
  }, [rows])

  const csv = useMemo(() => {
    if (rows.length === 0) return ''
    const escape = (value: string) => `"${value.replace(/"/g, '""')}"`
    return ['"original","new"', ...rows.map((row) => `${escape(row.original)},${escape(row.next)}`)].join('\n')
  }, [rows])

  const handleFiles = useCallback((incoming: File[]) => {
    setError(null)
    setFiles(incoming)
  }, [])

  const reset = useCallback(() => {
    setFiles([])
    setPattern('{name}-{index}.{ext}')
    setPrefix('')
    setSuffix('')
    setNewExtension('keep')
    setCaseStyle('keep')
    setSeparator('hyphen')
    setStartIndex('1')
    setError(null)
  }, [])

  return (
    <ToolShell
      inputTitle="Files to rename"
      outputTitle="Preview"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            label="Rename pattern"
            htmlFor="bfr-pattern"
            hint="Tokens: {name} {ext} {index} {index:3} {counter} {size} {size_kb} {date} {time} {datetime} {rand:6} {original}"
          >
            <input
              id="bfr-pattern"
              type="text"
              className="input font-mono"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
            />
          </Field>
          <Field label="Prefix" htmlFor="bfr-prefix">
            <input
              id="bfr-prefix"
              type="text"
              className="input font-mono"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
            />
          </Field>
          <Field label="Suffix" htmlFor="bfr-suffix">
            <input
              id="bfr-suffix"
              type="text"
              className="input font-mono"
              value={suffix}
              onChange={(e) => setSuffix(e.target.value)}
            />
          </Field>
          <Field label="Extension" htmlFor="bfr-ext" hint="Applied after the pattern is expanded.">
            <select
              id="bfr-ext"
              className="select"
              value={newExtension}
              onChange={(e) => setNewExtension(e.target.value)}
            >
              {EXTENSION_CHOICES.map((ext) => (
                <option key={ext} value={ext}>
                  {ext === 'keep' ? 'Keep original' : `.${ext}`}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Counter starts at" htmlFor="bfr-start">
            <input
              id="bfr-start"
              type="number"
              min={0}
              className="input"
              value={startIndex}
              onChange={(e) => setStartIndex(e.target.value)}
            />
          </Field>
          <RadioCards
            label="Case style"
            group="bfr-case"
            value={caseStyle}
            onChange={setCaseStyle}
            options={CASE_STYLES.map((style) => ({ id: style.id, label: style.label, hint: style.hint }))}
          />
          <RadioCards
            label="Word separator"
            group="bfr-sep"
            value={separator}
            onChange={setSeparator}
            options={SEPARATORS.map((sep) => ({ id: sep.id, label: sep.label }))}
          />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={handleFiles}
            multiple
            label="Drop the files you want to rename"
            hint="Any number of files — nothing is uploaded or renamed on disk"
          />

          {files.length > 0 && (
            <div className="border-2 border-ink bg-card px-3 py-2 text-sm">
              <p className="font-display text-xs font-bold uppercase tracking-wide">
                {files.length} file{files.length === 1 ? '' : 's'} selected
              </p>
              <p className="text-[11px] text-ink-600">
                {formatBytes(files.reduce((total, file) => total + file.size, 0))} in total
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" aria-hidden />} onClick={reset}>
              Reset
            </Button>
            <Button variant="ghost" icon={<Eraser className="h-4 w-4" aria-hidden />} onClick={() => setFiles([])}>
              Clear files
            </Button>
          </div>

          {error && <ErrorState message={error} onRetry={() => setError(null)} />}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Files" value={rows.length} tone="blue" />
            <StatBox label="Renamed" value={changedCount} tone="yellow" />
            <StatBox label="Collisions" value={collisionCount} tone="coral" />
            <StatBox
              label="Total size"
              value={formatBytes(rows.reduce((total, row) => total + row.size, 0))}
              tone="mint"
            />
          </StatRow>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={manifest} label="Copy manifest" size="sm" />
            <DownloadButton value={manifest} filename="rename-manifest.txt" label="Download manifest" size="sm" />
            <DownloadButton value={csv} filename="rename-manifest.csv" label="Download CSV" size="sm" />
            <DownloadButton value={shellScript} filename="rename.sh" label="Download shell script" size="sm" />
          </div>

          {rows.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Add files to see the old → new name preview.
            </div>
          ) : (
            <DataTable head={['#', 'Original name', 'New name', 'Status']} label="Rename preview">
              {rows.map((row, index) => (
                <tr key={`${row.original}-${index}`} className="border-b-2 border-ink-200 last:border-b-0">
                  <td className="px-2.5 py-1.5 font-mono text-[12px] text-ink-600">{index + 1}</td>
                  <td className="max-w-[220px] break-all px-2.5 py-1.5 align-top">
                    <Mono>{row.original}</Mono>
                  </td>
                  <td className="max-w-[220px] break-all px-2.5 py-1.5 align-top">
                    <Mono>{row.next}</Mono>
                  </td>
                  <td className="px-2.5 py-1.5 align-top">
                    {row.collision ? (
                      <span className="chip chip-coral">name clash</span>
                    ) : row.changed ? (
                      <span className="chip chip-mint">renamed</span>
                    ) : (
                      <span className="chip">unchanged</span>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
          )}

          <p className="hint">
            {files.length === 0
              ? 'OpenKit never touches your disk — the preview and the manifest are all you get.'
              : 'The browser cannot rename local files on disk, so download the manifest and apply it yourself.'}
          </p>
        </>
      }
    />
  )
}

/** Quote a filename for a POSIX shell script. */
function quote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

/* ------------------------------------------------------------------ */

export default function FilesNamesTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'file-name-sanitizer':
      return <NameSanitizer />
    case 'file-batch-renamer':
      return <BatchRenamer />
    default:
      return null
  }
}
